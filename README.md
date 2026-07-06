# The Advisory Board

A multi-agent decision engine. Bring a real decision — a startup idea, a market entry, a product bet — and a board of four specialist AI agents deliberates on it:

1. **Researcher** — gathers *live* evidence using Gemini's Google Search grounding
2. **Skeptic** — the bear case (why it fails)
3. **Advocate** — the bull case (why it wins)
4. **Strategist** — weighs everything into a structured **GO / PIVOT / NO-GO** verdict

The point: you watch specialists *disagree* and a decider reconcile them — something a single prompt can't do. Built on **Gemini 3.5 Flash** + **Streamlit**, deploys to **Cloud Run**.

---

## 1. Run it locally

```bash
# clone / unzip, then from the project folder:
python3 -m venv venv && source venv/bin/activate      # optional but recommended
pip install -r requirements.txt

cp .env.example .env          # then edit .env and paste your key
streamlit run app.py
```

Get a free API key from **Google AI Studio → https://aistudio.google.com/apikey** and put it in `.env`:

```
GEMINI_API_KEY=AIza...your_key...
```

Open http://localhost:8501, enter a decision, hit **Convene the Board**.

---

## 2. Deploy to Cloud Run

You already have GCP billing — this is a one-command deploy.

### One-time setup

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID          # pick the project on the billing account you want

# enable the APIs this needs
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
```

Make sure the **Generative Language API** is enabled for the same project your API key belongs to (Console → APIs & Services → Enable APIs → search "Generative Language API"). A key from a different project is the #1 cause of 403s.

### Deploy

```bash
gcloud run deploy advisory-board \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 512Mi \
  --timeout 600 \
  --set-env-vars GEMINI_API_KEY=YOUR_KEY_HERE
```

That's it. `gcloud` builds the Dockerfile with Cloud Build and deploys. When it finishes it prints a public URL like `https://advisory-board-xxxx-uc.a.run.app` — **that's your Deployment Link for the submission.**

> **Better practice for the key** (optional, if you have a minute): store it in Secret Manager instead of plaintext:
> ```bash
> echo -n "YOUR_KEY_HERE" | gcloud secrets create gemini-key --data-file=-
> gcloud run deploy advisory-board --source . --region us-central1 \
>   --allow-unauthenticated --memory 512Mi --timeout 600 \
>   --set-secrets GEMINI_API_KEY=gemini-key:latest
> ```

---

## 3. Troubleshooting (first deploy usually needs one of these)

| Symptom | Fix |
|---|---|
| Build/deploy fails: "failed to listen on PORT" | The container must bind `0.0.0.0:$PORT`. The included `Dockerfile` already does this — don't hardcode the port. |
| Page loads but spins on "Please wait…" forever | Streamlit's XSRF/CORS behind Cloud Run's proxy. Already disabled in `.streamlit/config.toml`. Redeploy if you edited it. |
| `403 PERMISSION_DENIED` / `API key not valid` | Enable **Generative Language API** for the key's project, and confirm the key matches the project. |
| Request times out (~5 min) | Four sequential grounded calls can be slow on a cold run — `--timeout 600` (above) covers it. |
| `MemoryError` / container killed | Bump `--memory 1Gi`. |
| Slow first load in the demo | Cloud Run scales to zero → first request is a cold start. **Open the URL once to warm it before recording your demo video.** |

---

## 4. Cost

- **Cloud Run** scales to zero and has a generous free tier — a demo is effectively free.
- **Gemini 3.5 Flash** is ~$1.50 / $9 per 1M input/output tokens. One board run is a few thousand tokens → fractions of a cent. Google Search grounding adds a small per-request cost, still negligible for a demo.

Set `GEMINI_MODEL=gemini-3.1-flash-lite` (env var) to run even cheaper/faster while testing.

---

## Files

```
advisory-board/
├── app.py              # Streamlit UI + orchestration
├── agents.py           # the four agents (grounding + structured output)
├── requirements.txt
├── Dockerfile          # Cloud Run container
├── .streamlit/config.toml   # theme + Cloud Run server settings
├── .env.example
└── README.md
```
