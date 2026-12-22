<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Hidden Emotion & Intent Detection

This project analyzes PDF, DOCX, TXT, and pasted text for document domain, emotion, sentiment, intent, summary, keywords, and an emotion timeline.

## Architecture

- React, TypeScript, Vite, and Tailwind CSS frontend
- FastAPI REST API with JWT authentication and report exports
- Local JSON persistence by default, with Docker Compose prepared for MongoDB
- Transformer-model dependencies for production NLP, with a deterministic fallback for offline development

## Long-document model pipeline

With `NLP_MODE=auto`, the API splits documents into 250-word chunks with 50-word overlap. It uses `j-hartmann/emotion-english-distilroberta-base` to obtain emotion probabilities for each chunk, aggregates those probabilities at document level, and uses `all-MiniLM-L6-v2` embeddings plus cosine similarity to rank the project intent definitions. The first request downloads the model files, so it requires an internet connection and several GB of free disk space. Set `NLP_MODE=rules` to run without model downloads.

## Run locally

Requirements: Node.js 20+ and Python 3.11+.

1. Start the API in one terminal:
   ```cmd
   cd backend
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   python -m uvicorn app.main:app --reload --port 8000
   ```
2. Start the frontend in a second terminal:
   ```cmd
   npm install
   npm run dev
   ```
3. Open `http://localhost:3000`.

### Short commands

- Frontend and offline rule-based analysis: `npm run dev`
- FastAPI backend after installing Python packages: `python run_backend.py` or `npm run backend`

If a managed Windows device blocks `pip.exe`, install packages through the Python launcher instead: `py -3.11 -m pip install -r backend\requirements.txt`.

For containers, run `docker compose up --build`.

## Training classifiers

The reproducible public-dataset training workflow is documented in `training/README.md`. It downloads GoEmotions for multi-label emotion classification and CLINC150 for intent classification, then saves the trained models locally. These are baseline classifiers; train and evaluate on reviewed long documents before claiming that hidden-emotion inference has been trained.
