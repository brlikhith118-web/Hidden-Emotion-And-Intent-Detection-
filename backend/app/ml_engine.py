"""Multi-model NLP bridge supporting pretrained Transformers, SentenceTransformers, and deterministic hybrid fallback."""
from __future__ import annotations

import os
from typing import Any

import numpy as np


# Evaluated model selections (CPU-compatible, Apache/MIT licensed):
# - Embeddings / segmentation / evidence matching: sentence-transformers/all-MiniLM-L6-v2
# - Multi-label emotion classification: SamLowe/roberta-base-go_emotions (or j-hartmann/emotion-english-distilroberta-base)
# - Separate sentiment polarity: cardiffnlp/twitter-roberta-base-sentiment-latest
# - Zero-shot NLI / contradiction detection: MoritzLaurer/deberta-v3-small-zeroshot-v2.0


class MultiModelBridge:
    """Loads pretrained models lazily when available and NLP_MODE != 'rules'."""

    def __init__(self) -> None:
        self.version = "hybrid-tfidf-statistical-v3.0"
        self.available = False
        self._loaded = False
        self._embedder = None
        self._emotion_pipe = None
        self._sentiment_pipe = None
        self._nli_pipe = None

    def _try_load(self) -> None:
        if self._loaded:
            return
        self._loaded = True
        mode = os.getenv("NLP_MODE", "auto").lower()
        if mode == "rules":
            return

        try:
            from sentence_transformers import SentenceTransformer
            from transformers import pipeline

            device = 0 if os.getenv("USE_CUDA", "false").lower() == "true" else -1
            local_only = os.getenv("HF_LOCAL_ONLY", "true").lower() == "true"

            emb_name = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
            emo_name = os.getenv("EMOTION_MODEL", "SamLowe/roberta-base-go_emotions")
            sent_name = os.getenv("SENTIMENT_MODEL", "cardiffnlp/twitter-roberta-base-sentiment-latest")

            self._embedder = SentenceTransformer(emb_name, local_files_only=local_only)
            self._emotion_pipe = pipeline(
                "text-classification",
                model=emo_name,
                top_k=None,
                truncation=True,
                max_length=512,
                device=device,
                model_kwargs={"local_files_only": local_only},
            )
            try:
                self._sentiment_pipe = pipeline(
                    "sentiment-analysis",
                    model=sent_name,
                    top_k=None,
                    truncation=True,
                    max_length=512,
                    device=device,
                    model_kwargs={"local_files_only": local_only},
                )
            except Exception:
                self._sentiment_pipe = None

            self.available = True
            self.version = f"transformer-multi-model({emo_name}+{emb_name})"
        except Exception:
            # Clean fallback to domain-independent statistical + TF-IDF hybrid engine
            self.available = False
            self.version = "hybrid-tfidf-statistical-v3.0"

    def embed_texts(self, texts: list[str]) -> np.ndarray | None:
        self._try_load()
        if not self._embedder or not texts:
            return None
        try:
            vecs = self._embedder.encode(texts, normalize_embeddings=True)
            return np.asarray(vecs, dtype=float)
        except Exception:
            return None

    def predict_sentence(self, sentence: str) -> dict[str, Any]:
        self._try_load()
        if not self.available or not self._emotion_pipe:
            return {}
        out: dict[str, Any] = {"emotions": {}, "sentiment": {}}
        try:
            emo_raw = self._emotion_pipe(sentence[:1200])[0]
            for item in emo_raw:
                lbl = item["label"].replace("_", " ").title()
                out["emotions"][lbl] = float(item["score"])
        except Exception:
            pass
        if self._sentiment_pipe:
            try:
                sent_raw = self._sentiment_pipe(sentence[:1200])[0]
                for item in sent_raw:
                    lbl = item["label"].lower()
                    if "pos" in lbl or lbl == "label_2":
                        out["sentiment"]["positive"] = float(item["score"])
                    elif "neg" in lbl or lbl == "label_0":
                        out["sentiment"]["negative"] = float(item["score"])
                    else:
                        out["sentiment"]["neutral"] = float(item["score"])
            except Exception:
                pass
        return out


ml_bridge = MultiModelBridge()
engine = ml_bridge  # preserve compatibility symbol
