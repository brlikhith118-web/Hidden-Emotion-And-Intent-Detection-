from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Any

import bcrypt
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel, EmailStr, Field
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from .ml_engine import ml_bridge
from .pipeline.analyzer import run_hierarchical_analysis
from .pipeline.ingestion import DocumentIngestionError, IngestedDocument, ingest_bytes, ingest_plain_text

APP_DIR = Path(__file__).resolve().parent
DATA_PATH = APP_DIR / "data.json"
SECRET_KEY = os.getenv("SECRET_KEY", "change-this-development-secret")
ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "480"))
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    pwd_bytes = password.encode("utf-8")[:72]
    return bcrypt.hashpw(pwd_bytes, bcrypt.gensalt(10)).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not plain_password or not hashed_password:
        return False
    try:
        pwd_bytes = plain_password.encode("utf-8")[:72]
        if hashed_password.startswith(("$2a$", "$2b$", "$2y$")):
            return bcrypt.checkpw(pwd_bytes, hashed_password.encode("utf-8"))
        sha = hashlib.sha256(plain_password.encode("utf-8")).hexdigest()
        return secrets.compare_digest(sha, hashed_password) or secrets.compare_digest(plain_password, hashed_password)
    except Exception:
        return False


DEFAULT_USERS = [
    {
        "id": "usr_admin",
        "name": "System Administrator",
        "username": "admin",
        "email": "admin@sentimentai.com",
        "role": "admin",
        "passwordHash": hash_password("admin123"),
        "createdAt": "2026-01-01T00:00:00Z",
    },
    {
        "id": "usr_analyst",
        "name": "Senior NLP Analyst",
        "username": "analyst",
        "email": "analyst@sentimentai.com",
        "role": "analyst",
        "passwordHash": hash_password("analyst123"),
        "createdAt": "2026-01-15T00:00:00Z",
    },
    {
        "id": "usr_demo",
        "name": "Demo User",
        "username": "demo",
        "email": "demo@sentimentai.com",
        "role": "user",
        "passwordHash": hash_password("demo1234"),
        "createdAt": "2026-02-01T00:00:00Z",
    },
]

app = FastAPI(title="Hidden Emotion & Intent Detection API", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
    ).split(","),
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    identity: str = Field(min_length=2, max_length=254)
    password: str = Field(min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    username: str = Field(min_length=2, max_length=40, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="user", pattern=r"^(user|analyst|admin)$")


class TextAnalysisRequest(BaseModel):
    text: str = Field(min_length=4, max_length=1_000_000)
    title: str | None = Field(default=None, max_length=200)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def load_store() -> dict[str, Any]:
    store = None
    mongo_url = os.getenv("MONGODB_URL")
    if mongo_url:
        try:
            from pymongo import MongoClient

            client = MongoClient(mongo_url, serverSelectionTimeoutMS=1500)
            document = client[os.getenv("DATABASE_NAME", "hidden_emotion_db")].state.find_one({"_id": "application"})
            client.close()
            if document:
                store = {"users": document.get("users", []), "analyses": document.get("analyses", [])}
        except Exception:
            pass
    if store is None:
        if not DATA_PATH.exists():
            store = {"users": [dict(u) for u in DEFAULT_USERS], "analyses": []}
            save_store(store)
            return store
        try:
            store = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        except Exception:
            store = {"users": [dict(u) for u in DEFAULT_USERS], "analyses": []}

    if not store.get("users"):
        store["users"] = [dict(u) for u in DEFAULT_USERS]
        save_store(store)
    return store


def save_store(store: dict[str, Any]) -> None:
    mongo_url = os.getenv("MONGODB_URL")
    if mongo_url:
        try:
            from pymongo import MongoClient

            client = MongoClient(mongo_url, serverSelectionTimeoutMS=1500)
            client[os.getenv("DATABASE_NAME", "hidden_emotion_db")].state.replace_one(
                {"_id": "application"}, {"_id": "application", **store}, upsert=True
            )
            client.close()
            return
        except Exception:
            pass
    DATA_PATH.write_text(json.dumps(store, indent=2), encoding="utf-8")


def create_token(user_id: str) -> str:
    expiry = utcnow() + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    return jwt.encode({"sub": user_id, "exp": expiry}, SECRET_KEY, algorithm=ALGORITHM)


def current_user(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> dict[str, Any]:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        user_id = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM]).get("sub")
    except JWTError as error:
        raise HTTPException(status_code=401, detail="Invalid authentication token") from error
    user = next((item for item in load_store()["users"] if item["id"] == user_id), None)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def public_user(user: dict[str, Any]) -> dict[str, Any]:
    return {key: user[key] for key in ("id", "name", "username", "email", "role", "createdAt")}


def _run_and_persist(ingested: IngestedDocument, title: str | None, user_id: str) -> dict[str, Any]:
    document_id = f"doc_{secrets.token_hex(8)}"
    embed_fn = ml_bridge.embed_texts if os.getenv("NLP_MODE", "auto").lower() != "rules" else None
    result = run_hierarchical_analysis(
        ingested=ingested,
        document_id=document_id,
        title=title,
        ml_bridge=ml_bridge if os.getenv("NLP_MODE", "auto").lower() != "rules" else None,
        embed_fn=embed_fn,
    )
    result["analyzedAt"] = utcnow().isoformat()
    result["userId"] = user_id

    store = load_store()
    store["analyses"].append(result)
    save_store(store)
    return result


def analyze_text(text: str, title: str | None, user_id: str) -> dict[str, Any]:
    try:
        ingested = ingest_plain_text(text, title=title)
    except DocumentIngestionError as err:
        raise HTTPException(status_code=err.status_code, detail=err.detail) from err
    return _run_and_persist(ingested, title, user_id)


async def parse_upload(file: UploadFile) -> IngestedDocument:
    content = await file.read()
    try:
        return ingest_bytes(content, file.filename or "document.txt", max_bytes=MAX_UPLOAD_BYTES)
    except DocumentIngestionError as err:
        raise HTTPException(status_code=err.status_code, detail=err.detail) from err


@app.get("/api/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "storage": "mongodb" if os.getenv("MONGODB_URL") else "local-json",
        "modelVersion": ml_bridge.version,
    }


@app.post("/api/auth/register", status_code=201)
def register(credentials: RegisterRequest) -> dict[str, Any]:
    store = load_store()
    normalized_username = credentials.username.strip().lower()
    normalized_email = credentials.email.strip().lower()
    if any(user["email"].lower() == normalized_email for user in store["users"]):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    if any(user.get("username", "").lower() == normalized_username for user in store["users"]):
        raise HTTPException(status_code=409, detail="This username is already in use")
    user = {
        "id": f"usr_{secrets.token_hex(8)}",
        "name": credentials.name.strip(),
        "username": normalized_username,
        "email": normalized_email,
        "role": credentials.role,
        "passwordHash": hash_password(credentials.password),
        "createdAt": utcnow().isoformat(),
    }
    store["users"].append(user)
    save_store(store)
    return {"access_token": create_token(user["id"]), "token_type": "bearer", "user": public_user(user)}


@app.post("/api/auth/login")
def login(credentials: LoginRequest) -> dict[str, Any]:
    identity = credentials.identity.strip().lower()
    user = next(
        (
            item
            for item in load_store()["users"]
            if item["email"].lower() == identity or item.get("username", "").lower() == identity
        ),
        None,
    )
    if user is None or not verify_password(credentials.password, user.get("passwordHash", "")):
        raise HTTPException(status_code=401, detail="Invalid username/email or password")
    return {"access_token": create_token(user["id"]), "token_type": "bearer", "user": public_user(user)}


@app.get("/api/auth/me")
def get_me(user: Annotated[dict[str, Any], Depends(current_user)]) -> dict[str, Any]:
    return {"user": public_user(user)}


@app.get("/api/users")
def list_users() -> list[dict[str, Any]]:
    return [public_user(u) for u in load_store()["users"]]


@app.post("/api/analyses/text")
def analyze_manual(request: TextAnalysisRequest, user: Annotated[dict[str, Any], Depends(current_user)]) -> dict[str, Any]:
    return analyze_text(request.text, request.title, user["id"])


@app.post("/api/analyses/upload")
async def analyze_upload(
    file: Annotated[UploadFile, File(...)],
    user: Annotated[dict[str, Any], Depends(current_user)],
    title: Annotated[str | None, Form()] = None,
) -> dict[str, Any]:
    ingested = await parse_upload(file)
    return _run_and_persist(ingested, title or Path(file.filename or "Document").stem, user["id"])


@app.get("/api/analyses")
def history(user: Annotated[dict[str, Any], Depends(current_user)]) -> list[dict[str, Any]]:
    return [item for item in reversed(load_store()["analyses"]) if item["userId"] == user["id"]]


def _wrap_lines(text: str, width: int = 88) -> list[str]:
    words = (text or "").split()
    if not words:
        return [""]
    lines: list[str] = []
    cur = ""
    for w in words:
        if len(cur) + len(w) + 1 > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    if cur:
        lines.append(cur)
    return lines


@app.get("/api/analyses/{analysis_id}/export/{format}")
def export_analysis(analysis_id: str, format: str, user: Annotated[dict[str, Any], Depends(current_user)]):
    """Export JSON, CSV, or PDF strictly from the same validated canonical analysis object."""
    analysis = next(
        (item for item in load_store()["analyses"] if item["id"] == analysis_id and item["userId"] == user["id"]),
        None,
    )
    if analysis is None:
        raise HTTPException(status_code=404, detail="Analysis not found")

    if format == "json":
        return StreamingResponse(
            io.BytesIO(json.dumps(analysis, indent=2).encode("utf-8")),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename={analysis_id}.json"},
        )

    if format == "csv":
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow([
            "document_id", "title", "scenario_id", "scenario_title", "domain",
            "explicit_emotion", "emotion_confidence", "inferred_hidden_emotion",
            "hidden_uncertainty", "primary_intent", "intent_confidence",
            "emotion_cause", "grounding_score", "supporting_evidence", "summary",
        ])
        scenarios = analysis.get("scenarios") or []
        if scenarios:
            for sc in scenarios:
                ev_quotes = " | ".join(q.get("quote", "") for q in sc.get("supporting_sentences", []))
                hve = sc.get("hidden_vs_expressed", {})
                writer.writerow([
                    analysis.get("document_id", analysis["id"]),
                    analysis.get("title", ""),
                    sc.get("scenario_id", ""),
                    sc.get("title", ""),
                    sc.get("domain", ""),
                    sc.get("dominant_emotion", ""),
                    sc.get("emotion_confidence", ""),
                    hve.get("possibleHiddenEmotion", ""),
                    hve.get("uncertaintyLevel", ""),
                    sc.get("primary_intent", ""),
                    sc.get("intent_confidence", ""),
                    sc.get("emotion_cause", {}).get("cause", ""),
                    sc.get("grounding_score", ""),
                    ev_quotes,
                    analysis.get("shortSummary", ""),
                ])
        else:
            writer.writerow([
                analysis.get("document_id", analysis["id"]),
                analysis.get("title", ""),
                "scen_001",
                analysis.get("title", ""),
                analysis.get("domain", ""),
                analysis.get("detectedEmotion", ""),
                analysis.get("emotionConfidence", ""),
                analysis.get("hiddenEmotion", ""),
                "",
                analysis.get("detectedIntent", ""),
                analysis.get("intentConfidence", ""),
                analysis.get("emotionCause", {}).get("cause", ""),
                analysis.get("grounding_score", ""),
                " | ".join(analysis.get("keySupportingSentences", [])),
                analysis.get("shortSummary", ""),
            ])
        return StreamingResponse(
            iter([buffer.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={analysis_id}.csv"},
        )

    if format == "pdf":
        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        pdf.setTitle("HEID Emotion and Intent Analysis Report")
        y = 805

        def emit(text_line: str, bold: bool = False) -> None:
            nonlocal y
            pdf.setFont("Helvetica-Bold" if bold else "Helvetica", 10 if bold else 9)
            for wrapped in _wrap_lines(text_line, 88):
                if y < 50:
                    pdf.showPage()
                    y = 805
                    pdf.setFont("Helvetica-Bold" if bold else "Helvetica", 10 if bold else 9)
                pdf.drawString(42, y, wrapped)
                y -= 14

        emit("HEID — Hierarchical Emotion & Intent Analysis Report", bold=True)
        emit(f"Document ID: {analysis.get('document_id', analysis['id'])} | Title: {analysis.get('title', '')}")
        emit(f"Detected Domains: {', '.join(analysis.get('detected_domains', [analysis.get('domain', '')]))}")
        emit(f"Scenarios Detected: {analysis.get('scenario_count', 1)} | Grounding Score: {analysis.get('grounding_score', 0)}%")
        y -= 6
        emit("Whole-Document Summary:", bold=True)
        emit(analysis.get("shortSummary", ""))

        if analysis.get("warnings"):
            y -= 4
            emit("Warnings & Ambiguity Notices:", bold=True)
            for w in analysis["warnings"]:
                emit(f"- {w}")

        for sc in analysis.get("scenarios", []):
            y -= 8
            emit(f"--- {sc['scenario_id'].upper()}: {sc['title']} ({sc['domain']}) ---", bold=True)
            emit(f"Explicit Emotion: {sc['dominant_emotion']} ({sc['emotion_confidence']}% calibrated)")
            emit(f"Primary Intent: {sc['primary_intent']} ({sc['intent_confidence']}% calibrated)")
            if sc.get("secondary_intentions"):
                emit(f"Secondary Intentions: {'; '.join(sc['secondary_intentions'])}")
            hve = sc.get("hidden_vs_expressed", {})
            emit(f"Hidden Emotion: {hve.get('possibleHiddenEmotion', '')} [Uncertainty: {hve.get('uncertaintyLevel', 'N/A')}]")
            emit(f"Cause: {sc.get('emotion_cause', {}).get('cause', '')}")
            emit("Chronological Transitions:", bold=True)
            for evt in sc.get("emotion_transitions", []):
                emit(f"  * {evt.get('temporal_marker') or evt['event_id']}: {evt['explicit_emotion']} (sent={evt['sentiment_score']}) -> {evt['resulting_state']}")
            emit("Supporting Evidence:", bold=True)
            for q in sc.get("supporting_sentences", []):
                emit(f"  [{q['sentence_id']} p.{q['page']}] \"{q['quote']}\"")

        pdf.save()
        buffer.seek(0)
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={analysis_id}.pdf"},
        )

    raise HTTPException(status_code=404, detail="Supported formats are pdf, csv, and json")
