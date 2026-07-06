"""
The Advisory Board — a multi-agent decision engine.

Four specialist agents deliberate on a real decision:
  1. Researcher   -> gathers LIVE evidence via Google Search grounding
  2. Skeptic      -> the bear case (why it fails)
  3. Advocate     -> the bull case (why it wins)
  4. Strategist   -> weighs everything -> structured GO / PIVOT / NO-GO verdict

Each agent is a separate Gemini call with its own system instruction, so you can
literally watch specialists disagree and a decider reconcile them — something a
single prompt cannot do.
"""

import os
import json
from google import genai
from google.genai import types
from pydantic import BaseModel

# gemini-3.5-flash is GA and tuned for agentic workflows. Swap the env var to
# gemini-3.1-flash-lite for cheaper/faster runs while testing.
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")


def get_client() -> genai.Client:
    """Build a Gemini client. Reads GEMINI_API_KEY from the environment."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Locally: put it in a .env file. "
            "On Cloud Run: set it as an environment variable / secret."
        )
    return genai.Client(api_key=api_key)


# --------------------------------------------------------------------------- #
# Structured verdict schema (used by the Strategist for clean, non-mushy output)
# --------------------------------------------------------------------------- #
class Verdict(BaseModel):
    verdict: str          # exactly one of: GO | PIVOT | NO-GO
    confidence: int       # 0-100
    headline: str         # one punchy line
    reasoning: str        # 2-3 sentences justifying the call
    key_risks: list[str]  # the risks that actually matter
    next_steps: list[str] # concrete actions the person should take next


# --------------------------------------------------------------------------- #
# Agent 1 — Researcher (grounded with live Google Search)
# --------------------------------------------------------------------------- #
def run_researcher(client: genai.Client, decision: str) -> dict:
    system = (
        "You are a neutral research analyst on a decision board. Use web search to "
        "gather CURRENT, factual evidence about the decision below. Report: market "
        "size / demand signals, real named competitors, recent trends, adoption or "
        "traction signals, and hard constraints (regulatory, technical, cost). "
        "Be concrete and cite specifics (numbers, company names, dates). "
        "Do NOT give a recommendation — you only supply evidence for the board. "
        "Keep it under ~250 words, tightly organised."
    )
    resp = client.models.generate_content(
        model=MODEL,
        contents=f"Decision to evaluate:\n\n{decision}\n\nResearch it now.",
        config=types.GenerateContentConfig(
            system_instruction=system,
            tools=[types.Tool(google_search=types.GoogleSearch())],
            temperature=0.3,
        ),
    )

    sources, queries = [], []
    try:
        gm = resp.candidates[0].grounding_metadata
        if gm:
            queries = list(gm.web_search_queries or [])
            for ch in (gm.grounding_chunks or []):
                if ch.web and ch.web.uri:
                    sources.append(
                        {
                            "title": ch.web.title or ch.web.domain or ch.web.uri,
                            "uri": ch.web.uri,
                            "domain": ch.web.domain or "",
                        }
                    )
    except (IndexError, AttributeError):
        pass

    # de-duplicate sources by uri, keep order
    seen, deduped = set(), []
    for s in sources:
        if s["uri"] not in seen:
            seen.add(s["uri"])
            deduped.append(s)

    return {"text": (resp.text or "").strip(), "sources": deduped, "queries": queries}


# --------------------------------------------------------------------------- #
# Agent 2 — Skeptic (the bear case)
# --------------------------------------------------------------------------- #
def run_skeptic(client: genai.Client, decision: str, research: str) -> str:
    system = (
        "You are the Skeptic on a decision board — a ruthless devil's advocate. "
        "Assume the decision below will FAIL and explain, specifically, why. "
        "Attack the weakest points: unit economics, competition, execution risk, "
        "false demand, timing, defensibility. Ground your attack in the research "
        "provided. Be sharp and unsentimental — no hedging, no 'on the other hand'. "
        "This is the BEAR CASE only. 4-6 tight bullet points."
    )
    resp = client.models.generate_content(
        model=MODEL,
        contents=(
            f"DECISION:\n{decision}\n\nRESEARCH FROM THE BOARD:\n{research}\n\n"
            "Now make the strongest possible case AGAINST this decision."
        ),
        config=types.GenerateContentConfig(
            system_instruction=system, temperature=0.7
        ),
    )
    return (resp.text or "").strip()


# --------------------------------------------------------------------------- #
# Agent 3 — Advocate (the bull case)
# --------------------------------------------------------------------------- #
def run_advocate(client: genai.Client, decision: str, research: str) -> str:
    system = (
        "You are the Advocate on a decision board — the champion of the idea. "
        "Argue FOR the decision below from real customer need and opportunity. "
        "Make the strongest case it succeeds: the underserved pain, the wedge, the "
        "path to traction, why now, and the upside if it works. Ground it in the "
        "research provided — no empty hype. This is the BULL CASE only. "
        "4-6 tight bullet points."
    )
    resp = client.models.generate_content(
        model=MODEL,
        contents=(
            f"DECISION:\n{decision}\n\nRESEARCH FROM THE BOARD:\n{research}\n\n"
            "Now make the strongest possible case FOR this decision."
        ),
        config=types.GenerateContentConfig(
            system_instruction=system, temperature=0.7
        ),
    )
    return (resp.text or "").strip()


# --------------------------------------------------------------------------- #
# Agent 4 — Strategist (the decider, structured output)
# --------------------------------------------------------------------------- #
def run_strategist(
    client: genai.Client,
    decision: str,
    research: str,
    skeptic: str,
    advocate: str,
) -> Verdict:
    system = (
        "You are the Chair of the decision board. You have heard the research, the "
        "bear case, and the bull case. Weigh them honestly and make a decisive call. "
        "'verdict' must be exactly one of: GO, PIVOT, NO-GO. "
        "GO = pursue as-is; PIVOT = the core has merit but the approach must change; "
        "NO-GO = do not pursue. Set 'confidence' 0-100 based on evidence strength. "
        "Do NOT fence-sit. 'next_steps' must be concrete and specific to this decision."
    )
    contents = (
        f"DECISION:\n{decision}\n\n"
        f"=== RESEARCHER (evidence) ===\n{research}\n\n"
        f"=== SKEPTIC (bear case) ===\n{skeptic}\n\n"
        f"=== ADVOCATE (bull case) ===\n{advocate}\n\n"
        "Deliver the board's final verdict."
    )
    resp = client.models.generate_content(
        model=MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system,
            response_mime_type="application/json",
            response_schema=Verdict,
            temperature=0.2,
        ),
    )

    # Prefer the SDK-parsed object; fall back to manual JSON parse.
    verdict = getattr(resp, "parsed", None)
    if isinstance(verdict, Verdict):
        parsed = verdict
    else:
        try:
            parsed = Verdict(**json.loads(resp.text))
        except Exception:
            parsed = Verdict(
                verdict="PIVOT",
                confidence=50,
                headline="The board could not reach a clean verdict.",
                reasoning="The model returned an unparseable response. Try rerunning.",
                key_risks=["Response parsing failed."],
                next_steps=["Rerun the board.", "Rephrase the decision more concretely."],
            )

    # Normalise the verdict label defensively.
    v = (parsed.verdict or "").upper().replace("_", "-").strip()
    if "NO" in v:
        v = "NO-GO"
    elif "PIVOT" in v:
        v = "PIVOT"
    elif "GO" in v:
        v = "GO"
    else:
        v = "PIVOT"
    parsed.verdict = v
    parsed.confidence = max(0, min(100, int(parsed.confidence)))
    return parsed
