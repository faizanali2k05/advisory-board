"""
The Advisory Board — Streamlit front end.

Bring a real decision. A board of specialist AI agents researches it with live
data, argues both sides, and hands you a verdict with the reasoning trail visible.
"""

import html as _htmllib

import streamlit as st
from dotenv import load_dotenv

import agents

load_dotenv()  # loads .env locally; harmless no-op on Cloud Run


def _html(text: str) -> str:
    """Turn an agent's plain/markdown bullet text into safe HTML for a card."""
    out = []
    for line in (text or "").splitlines():
        line = line.strip()
        if not line:
            continue
        esc = _htmllib.escape(line)
        if esc.startswith(("- ", "* ", "\u2022 ")):
            esc = "\u2022 " + esc[2:]
        # bold **...** -> <strong>
        while "**" in esc:
            esc = esc.replace("**", "<strong>", 1).replace("**", "</strong>", 1)
        out.append(esc)
    return "<br>".join(out)

st.set_page_config(
    page_title="The Advisory Board",
    page_icon="\u2696\ufe0f",
    layout="wide",
)

# --------------------------------------------------------------------------- #
# Styling — dark "boardroom" theme with a gold accent (Fraunces + Inter)
# --------------------------------------------------------------------------- #
st.markdown(
    """
    <style>
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap');

    html, body, [class*="css"], .stMarkdown, .stTextArea textarea { font-family: 'Inter', sans-serif; }
    h1, h2, h3, .brand-title { font-family: 'Fraunces', serif !important; letter-spacing: -0.01em; }

    .brand-title { font-size: 2.6rem; font-weight: 600; color: #F4F6FB; margin-bottom: 0; }
    .brand-sub   { color: #9AA6BD; font-size: 1.02rem; margin-top: .2rem; }
    .brand-rule  { height: 2px; background: linear-gradient(90deg,#D4A24E, rgba(212,162,78,0)); margin: .9rem 0 1.4rem; }

    /* Verdict banner */
    .verdict { border-radius: 14px; padding: 1.4rem 1.6rem; margin: .4rem 0 1.4rem;
               border: 1px solid rgba(255,255,255,.08); }
    .verdict .label   { font-family:'Fraunces',serif; font-size: 2.3rem; font-weight: 600; line-height: 1; }
    .verdict .head    { color:#E6EAF2; font-size: 1.12rem; margin-top:.5rem; font-weight: 500; }
    .verdict .reason  { color:#C3CBDB; font-size: .98rem; margin-top:.5rem; }
    .conf-track { height: 9px; background: rgba(255,255,255,.12); border-radius: 6px; margin-top:.9rem; overflow:hidden; }
    .conf-fill  { height: 100%; border-radius: 6px; }
    .conf-num   { color:#AEB8CC; font-size:.82rem; margin-top:.35rem; text-transform:uppercase; letter-spacing:.06em; }

    /* Debate cards */
    .card { background:#161E2C; border:1px solid rgba(255,255,255,.07); border-radius:12px;
            padding:1.1rem 1.25rem; height:100%; }
    .card.bear { border-top: 3px solid #F0736B; }
    .card.bull { border-top: 3px solid #4ADE9B; }
    .card h4 { margin:0 0 .6rem; font-family:'Fraunces',serif; font-size:1.2rem; }
    .card.bear h4 { color:#F0736B; }
    .card.bull h4 { color:#4ADE9B; }
    .card .body { color:#CBD3E1; font-size:.95rem; line-height:1.55; }

    .section-eyebrow { color:#D4A24E; text-transform:uppercase; letter-spacing:.14em;
                       font-size:.76rem; font-weight:600; margin: 1.4rem 0 .5rem; }
    .chip { display:inline-block; background:#1E2736; color:#B9C2D4; border:1px solid rgba(255,255,255,.08);
            border-radius:20px; padding:.22rem .7rem; font-size:.8rem; margin:.2rem .3rem .2rem 0; }
    .stButton>button { background:#D4A24E; color:#141a24; font-weight:600; border:none;
                       border-radius:10px; padding:.55rem 1.4rem; }
    .stButton>button:hover { background:#e0b160; color:#141a24; }
    </style>
    """,
    unsafe_allow_html=True,
)

st.markdown('<div class="brand-title">The Advisory Board</div>', unsafe_allow_html=True)
st.markdown(
    '<div class="brand-sub">A council of AI specialists that researches your decision '
    "with live data, argues both sides, and returns a verdict.</div>",
    unsafe_allow_html=True,
)
st.markdown('<div class="brand-rule"></div>', unsafe_allow_html=True)

# --------------------------------------------------------------------------- #
# Input
# --------------------------------------------------------------------------- #
EXAMPLES = {
    "Startup idea": "Should I build an AI tutor for competitive programming aimed at university students in South Asia?",
    "Market entry": "Should a mid-size US coffee chain enter the Indian ready-to-drink cold brew market in 2026?",
    "Product bet": "Should our SaaS invoicing tool add an embedded lending feature for small businesses?",
}

col_in, col_ex = st.columns([3, 1])
with col_ex:
    st.caption("Try an example")
    for name, text in EXAMPLES.items():
        if st.button(name, use_container_width=True, key=f"ex_{name}"):
            st.session_state["decision_text"] = text

with col_in:
    decision = st.text_area(
        "The decision to put before the board",
        value=st.session_state.get("decision_text", ""),
        height=120,
        placeholder="e.g. Should we launch a freemium tier for our B2B analytics product?",
    )

run = st.button("\u2696\ufe0f  Convene the Board", type="primary")

# --------------------------------------------------------------------------- #
# Run the board
# --------------------------------------------------------------------------- #
if run and decision.strip():
    try:
        client = agents.get_client()
    except Exception as e:
        st.error(str(e))
        st.stop()

    with st.status("Convening the board\u2026", expanded=True) as status:
        try:
            st.write("\U0001F50D  **Researcher** gathering live evidence\u2026")
            research = agents.run_researcher(client, decision)
            st.write(
                f"\u2003\u21B3 ran {len(research['queries'])} search(es), "
                f"found {len(research['sources'])} source(s)"
            )

            st.write("\u2694\uFE0F  **Skeptic** building the bear case\u2026")
            skeptic = agents.run_skeptic(client, decision, research["text"])

            st.write("\U0001F4C8  **Advocate** building the bull case\u2026")
            advocate = agents.run_advocate(client, decision, research["text"])

            st.write("\u2696\uFE0F  **Strategist** deliberating\u2026")
            verdict = agents.run_strategist(
                client, decision, research["text"], skeptic, advocate
            )
            status.update(label="Verdict reached", state="complete", expanded=False)
        except Exception as e:
            status.update(label="The board hit an error", state="error")
            st.error(f"Something went wrong: {e}")
            st.stop()

    st.session_state["result"] = {
        "decision": decision,
        "research": research,
        "skeptic": skeptic,
        "advocate": advocate,
        "verdict": verdict,
    }

# --------------------------------------------------------------------------- #
# Render results
# --------------------------------------------------------------------------- #
result = st.session_state.get("result")
if result:
    v = result["verdict"]
    colors = {
        "GO":    ("#123527", "#4ADE9B"),
        "PIVOT": ("#332812", "#E7B54A"),
        "NO-GO": ("#331A18", "#F0736B"),
    }
    bg, accent = colors.get(v.verdict, colors["PIVOT"])

    st.markdown(
        f"""
        <div class="verdict" style="background:{bg};">
          <div class="label" style="color:{accent};">{v.verdict}</div>
          <div class="head">{v.headline}</div>
          <div class="reason">{v.reasoning}</div>
          <div class="conf-track"><div class="conf-fill"
               style="width:{v.confidence}%; background:{accent};"></div></div>
          <div class="conf-num">Confidence &nbsp;{v.confidence}%</div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    # The debate — the signature element
    st.markdown('<div class="section-eyebrow">The Debate</div>', unsafe_allow_html=True)
    c_bear, c_bull = st.columns(2)
    with c_bear:
        st.markdown(
            f'<div class="card bear"><h4>\u2694\ufe0f Skeptic \u00b7 Bear case</h4>'
            f'<div class="body">{_html(result["skeptic"])}</div></div>',
            unsafe_allow_html=True,
        )
    with c_bull:
        st.markdown(
            f'<div class="card bull"><h4>\U0001F4C8 Advocate \u00b7 Bull case</h4>'
            f'<div class="body">{_html(result["advocate"])}</div></div>',
            unsafe_allow_html=True,
        )

    # Strategist detail
    st.markdown('<div class="section-eyebrow">Key risks</div>', unsafe_allow_html=True)
    for r in v.key_risks:
        st.markdown(f"- {r}")

    st.markdown('<div class="section-eyebrow">Recommended next steps</div>', unsafe_allow_html=True)
    for s in v.next_steps:
        st.markdown(f"- {s}")

    # Evidence + live sources
    research = result["research"]
    with st.expander("\U0001F50D  Researcher's evidence & live sources", expanded=False):
        st.markdown(research["text"] or "_No evidence returned._")
        if research["queries"]:
            st.markdown("**Searches run:**", unsafe_allow_html=True)
            st.markdown(
                " ".join(f'<span class="chip">{q}</span>' for q in research["queries"]),
                unsafe_allow_html=True,
            )
        if research["sources"]:
            st.markdown("**Sources:**")
            for s in research["sources"]:
                label = s["domain"] or s["title"]
                st.markdown(f"- [{s['title']}]({s['uri']})  \u2014 {label}")

elif not run:
    st.info("Enter a decision above and convene the board. Tip: the more concrete the decision, the sharper the verdict.")
