"""Domain-independent multi-label domain classification (context only, never dictates emotion)."""
from __future__ import annotations

import re
from typing import Any, Callable

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

DOMAIN_SPECS: dict[str, dict[str, Any]] = {
    "Medical & Healthcare": {
        "prototype": "Clinical symptoms, patient diagnosis, doctor or specialist consultation, medical treatment, hospital care, ECG, blood panel, oncology, cardiology, prescription, or health prognosis.",
        "cues": [
            r"\b(?:symptoms?|diagnosis|diagnostic|physician|doctor|clinic|clinical|hospital|medical|healthcare|oncology|cardiology|chemotherapy|ecg|blood panel|prognosis|prescription|specialist referral|chest tightness|upper quadrant|weight loss|fatigue|therapeutic)\b",
            r"\b(?:the|a|as a|outpatient|inpatient|patient's)\s+patient|\bpatient\s+(?:chart|records|care|history)\b",
        ],
        "negative": [],
    },
    "Education": {
        "prototype": "Student academic progress, university degree, scholarship application, tuition fees, financial aid, GPA, curriculum, classroom, exam scores, faculty review, or academic disputes.",
        "cues": [
            r"\b(?:scholarship|tuition|financial aid|student|university|college|curriculum|syllabus|classroom|gpa|transcript|academic|professor|faculty|fellowship|degree|exam|grading|homework|honors)\b",
        ],
        "negative": [r"\b(?:commit-history|server outage|master services agreement)\b"],
    },
    "Workplace & HR": {
        "prototype": "Employment, HR grievance, workplace conflict, manager or supervisor evaluation, performance review, salary, compensation, bonus, retaliation, whistleblower, internship mentorship, or team contribution imbalance.",
        "cues": [
            r"\b(?:employee|manager|supervisor|workplace|human resources|people operations|performance review|retaliation|whistleblower|severance|bonus|stock vesting|internship|intern|mentor|mentorship|onboarding|codebase|pull request|sprint|contribution imbalance|commit-history|workload|teammates)\b",
        ],
        "negative": [],
    },
    "Family & Personal Relationships": {
        "prototype": "Family reunion, relatives, grandparents, parents, siblings, cousins, caregiving, marriage, personal relationships, shared family traditions, or household memories.",
        "cues": [
            r"\b(?:family|reunion|relatives|grandparents|grandmother|grandfather|siblings|cousins|aunts|uncles|parents|children|caregiving|caregiver|loved ones|family tradition|childhood summers)\b",
        ],
        "negative": [r"\b(?:tuition|scholarship|medical bills)\b"],
    },
    "Travel & Transportation": {
        "prototype": "Flights, airlines, trains, rail transit, missed connections, airport delays, lost baggage, passenger reimbursement, hotel itinerary, or transport cancellations.",
        "cues": [
            r"\b(?:flight|airline|airport|baggage|luggage|boarding pass|layover|itinerary|train|rail|railway|station|passenger|missed connection|replacement ticket|signaling failure|departure)\b",
        ],
        "negative": [],
    },
    "Finance, Banking & Insurance": {
        "prototype": "Bank accounts, unauthorized transactions, wire transfers, chargebacks, credit card fraud, insurance claims, policy coverage, payroll ledger discrepancies, pay stubs, taxes, or payment disputes.",
        "cues": [
            r"\b(?:bank|banking|unauthorized transaction|wire transfer|chargeback|fraud|overdraft|ledger|pay stub|direct deposit|payroll|overtime|insurance|claim|deductible|premium|invoice|reimbursement|billing)\b",
        ],
        "negative": [],
    },
    "Community Development": {
        "prototype": "Neighborhood volunteering, civic initiatives, community garden, public library, park cleanup, riverfront restoration, local council petitions, charity drives, or social projects.",
        "cues": [
            r"\b(?:community|volunteer|volunteers|volunteering|neighborhood|neighbors|civic|library|reading room|book donations|park|riverfront|riverside|cleanup|restoration|community garden|orchard|raised beds|pollinator|vacant lots|city council)\b",
        ],
        "negative": [],
    },
    "Legal & Grievances": {
        "prototype": "Contracts, breach of covenant, notice of default, cure periods, arbitration, legal counsel, litigation, escrow, compliance violations, or formal administrative grievances.",
        "cues": [
            r"\b(?:contract|breach|default notice|notice of default|cure period|arbitration|legal counsel|litigation|escrow|covenant|master services agreement|liquidated damages|termination rights|jurisdiction|grievance|ombudsman|statute)\b",
        ],
        "negative": [],
    },
    "Business & Customer Support": {
        "prototype": "Customer support tickets, online orders, purchased products, defective or damaged items, cracked or broken merchandise, full refund requests, return labels, shipping, warranty, enterprise SaaS outages, SLA compliance, project management deliverables, or vendor communications.",
        "cues": [
            r"\b(?:customer support|support|helpdesk|ticket|refund|defective|damaged|cracked|broken|leaking|return label|order #?\d+|purchased|appliance|product|warranty|merchant|seller|outage|sla|service level agreement|downtime|latency|checkout timeouts|cluster|deliverables|project milestone)\b",
        ],
        "negative": [r"\b(?:train|rail|flight|airline|station)\b"],
    },
    "Personal Reflections & Achievements": {
        "prototype": "Personal journal, achievement, celebration, graduation, career milestone, overcoming challenges, personal growth, memoir, or reflective gratitude.",
        "cues": [
            r"\b(?:memoir|reflection|personal journey|milestone|accomplishment|celebration|celebrate|achievement|looking back|grateful for|proud of|gratitude journal)\b",
        ],
        "negative": [],
    },
    "Housing & Real Estate": {
        "prototype": "Tenant and landlord relations, apartment lease, rent, security deposit, eviction notice, property maintenance requests, or housing repairs.",
        "cues": [
            r"\b(?:tenant|landlord|lease|rent|rental|apartment|eviction|security deposit|property management|maintenance request|habitable|premises)\b",
        ],
        "negative": [],
    },
    "Science & Technology": {
        "prototype": "Scientific research, aerospace, engineering telemetry, laboratory experiments, physics, software architecture, data systems, or technical feasibility proposals.",
        "cues": [
            r"\b(?:telemetry|propellant|solar arrays|orbiter|spacecraft|magnetospheric|orbital|research|experiment|laboratory|hypothesis|algorithm|architecture|feasibility study|spectroscopy|sensor)\b",
        ],
        "negative": [],
    },
}

# Compatible legacy alias map for UI filters / backward compatibility
LEGACY_DOMAIN_ALIASES: dict[str, str] = {
    "Medical & Healthcare": "Medical & Health",
    "Workplace & HR": "HR & Workplace",
    "Family & Personal Relationships": "Personal Relationships",
    "Finance, Banking & Insurance": "Banking & Finance",
    "Legal & Grievances": "Legal & Contract",
    "Business & Customer Support": "Customer Support",
    "Personal Reflections & Achievements": "Personal Experiences",
}


def classify_domains_contextual(
    text: str,
    embed_fn: Callable[[list[str]], np.ndarray] | None = None,
    top_k: int = 3,
) -> dict[str, Any]:
    """Classify scenario/document domains from body content (supports multi-domain & Other/Unknown).

    Note: Domain is strictly contextual metadata and NEVER forces an emotion or intent.
    """
    clean = re.sub(r"\s+", " ", text or "").strip()
    if not clean or len(clean.split()) < 4:
        return {
            "primary_domain": "Other / Unknown",
            "legacy_domain": "General Communication",
            "confidence": 35.0,
            "domains": [{"domain": "Other / Unknown", "confidence": 35.0, "evidence": []}],
            "is_unknown": True,
        }

    domain_names = list(DOMAIN_SPECS.keys())
    prototypes = [DOMAIN_SPECS[d]["prototype"] for d in domain_names]

    # Semantic similarity against domain descriptions
    if embed_fn is not None:
        try:
            vecs = embed_fn([clean[:4000]] + prototypes)
            doc_vec = vecs[0]
            proto_vecs = vecs[1:]
            sem_sims = (proto_vecs @ doc_vec).tolist()
        except Exception:
            sem_sims = _tfidf_similarities(clean, prototypes)
    else:
        sem_sims = _tfidf_similarities(clean, prototypes)

    lower = clean.lower()
    scored: list[dict[str, Any]] = []

    for idx, dname in enumerate(domain_names):
        spec = DOMAIN_SPECS[dname]
        cue_hits: list[str] = []
        cue_score = 0.0
        for pat in spec["cues"]:
            matches = re.findall(pat, lower, re.I)
            if matches:
                unique_m = list(dict.fromkeys(m.strip().lower() for m in matches if isinstance(m, str) and m.strip()))
                cue_hits.extend(unique_m[:5])
                cue_score += min(0.65, len(matches) * 0.16)

        neg_penalty = 1.0
        for neg_pat in spec.get("negative", []):
            if re.search(neg_pat, lower, re.I):
                neg_penalty *= 0.55

        sem_val = max(0.0, float(sem_sims[idx]))
        # Combined contextual score: semantic prototype similarity + disambiguated lexical cues
        combined = (sem_val * 0.55 + cue_score * 0.65) * neg_penalty
        scored.append(
            {
                "domain": dname,
                "raw_score": combined,
                "semantic_similarity": round(sem_val, 3),
                "cue_score": round(cue_score, 3),
                "evidence": list(dict.fromkeys(cue_hits))[:6],
            }
        )

    scored.sort(key=lambda x: x["raw_score"], reverse=True)
    best = scored[0]

    # If neither semantic similarity nor domain cues provide clear support, return Other / Unknown
    if best["raw_score"] < 0.14 and best["semantic_similarity"] < 0.12:
        return {
            "primary_domain": "Other / Unknown",
            "legacy_domain": "General Communication",
            "confidence": 42.0,
            "domains": [{"domain": "Other / Unknown", "confidence": 42.0, "evidence": []}],
            "is_unknown": True,
        }

    # Include multiple domains if secondary domains are meaningfully active
    active_domains: list[dict[str, Any]] = []
    for item in scored[:top_k]:
        if item["raw_score"] >= max(0.16, best["raw_score"] * 0.48):
            conf = min(94.0, max(45.0, round(42.0 + item["raw_score"] * 68.0, 1)))
            active_domains.append(
                {
                    "domain": item["domain"],
                    "confidence": conf,
                    "evidence": item["evidence"],
                    "semantic_similarity": item["semantic_similarity"],
                }
            )

    if not active_domains:
        conf = min(88.0, max(45.0, round(42.0 + best["raw_score"] * 65.0, 1)))
        active_domains.append(
            {
                "domain": best["domain"],
                "confidence": conf,
                "evidence": best["evidence"],
                "semantic_similarity": best["semantic_similarity"],
            }
        )

    primary = active_domains[0]["domain"]
    return {
        "primary_domain": primary,
        "legacy_domain": LEGACY_DOMAIN_ALIASES.get(primary, primary),
        "confidence": active_domains[0]["confidence"],
        "domains": active_domains,
        "is_unknown": False,
    }


def _tfidf_similarities(text: str, prototypes: list[str]) -> list[float]:
    corpus = [text] + prototypes
    vec = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
    try:
        mat = vec.fit_transform(corpus).toarray()
    except ValueError:
        return [0.0] * len(prototypes)
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    mat = mat / norms
    doc_v = mat[0]
    return [float(np.dot(mat[i + 1], doc_v)) for i in range(len(prototypes))]
