"""Stage D & E: Context-First Scenario Analysis, Evidence Grounding, and Document Synthesis."""
from __future__ import annotations

import hashlib
import math
import re
from typing import Any

from .calibration import calibrate_confidence
from .domains import classify_domains_contextual
from .models import EventTransition, EvidenceRecord, IngestedDocument, ScenarioSegment, SentenceUnit
from .segmentation import segment_scenarios
from .structure import DocumentStructure, detect_document_structure

PIPELINE_MODEL_VERSION = "heid-hierarchical-v3.0"

NEGATION_WORDS = {
    "not", "no", "never", "neither", "nor", "without", "hardly", "barely",
    "scarcely", "lacking", "lack", "free", "stop", "stopped", "gone", "resolved",
}

CESSATION_PATTERN = re.compile(
    r"\b(?:was gone|had gone|disappeared|subsided|faded|lifted|no longer|free from|eased)\b",
    re.I,
)

INTENSIFIER_WORDS = {
    "very", "deeply", "extremely", "profound", "profoundly", "genuinely", "immensely",
    "tremendous", "severe", "severely", "intense", "intensely", "completely", "totally",
    "utterly", "repeatedly", "persistent", "persistently", "strong", "strongly",
}

CONTRAST_SPLIT_RE = re.compile(r"\b(?:however|but|yet|although|though|even though|despite|nevertheless|nonetheless|while|whereas)\b", re.I)

EMOTION_LEXICON: dict[str, tuple[str, dict[str, float]]] = {
    "Gratitude": ("positive", {"grateful": 3.4, "gratitude": 3.4, "thankful": 3.0, "appreciate": 2.6, "appreciated": 2.8, "thank you": 2.5, "thanks for": 2.4, "indebted": 2.5, "guidance": 1.6}),
    "Pride": ("positive", {"proud": 3.5, "pride": 3.5, "accomplishment": 3.0, "achievement": 2.8, "stewardship": 2.5, "shipped": 1.8, "restored": 1.8, "milestone": 1.6}),
    "Confidence": ("positive", {"confident": 3.6, "confidence": 3.6, "capable": 2.8, "self-assured": 3.2, "ready to contribute": 3.2, "assured": 2.6}),
    "Joy": ("positive", {"joy": 3.4, "joyful": 3.4, "delighted": 3.2, "delight": 3.2, "thrilled": 3.2, "wonderful": 2.4}),
    "Happiness": ("positive", {"happy": 3.2, "happiness": 3.2, "smiling": 2.8, "smiles": 2.8, "laughter": 2.6, "cheerful": 3.0, "glad": 2.4}),
    "Excitement": ("positive", {"excited": 3.3, "excitement": 3.3, "eager": 2.8, "enthusiastic": 2.8, "looking forward": 2.4}),
    "Hope": ("positive", {"hope": 3.0, "hopeful": 3.0, "aspiration": 2.6, "aspire": 2.6, "relieve": 1.8, "enable": 1.5}),
    "Optimism": ("positive", {"optimism": 3.2, "optimistic": 3.2, "promising": 2.8, "bright future": 3.0}),
    "Relief": ("positive", {"relief": 3.4, "relieved": 3.4, "eased": 2.6, "burden lifted": 3.0, "peace of mind": 2.8}),
    "Contentment": ("positive", {"contentment": 3.0, "content": 2.5, "peaceful": 2.8, "calm": 2.2, "serene": 2.8}),
    "Affection": ("positive", {"affection": 3.5, "warm": 2.6, "warmth": 2.8, "fond": 2.6, "love": 2.4, "cherish": 3.0, "loved ones": 2.8}),
    "Belonging": ("positive", {"belonging": 3.2, "togetherness": 3.0, "together": 2.0, "welcomed": 2.6, "knowing one another": 2.4}),
    "Nostalgia": ("positive", {"nostalgia": 3.5, "nostalgic": 3.5, "childhood": 2.6, "memories": 2.6, "old photographs": 3.0, "remembering": 2.4}),
    "Encouragement": ("positive", {"encouraged": 3.2, "encouragement": 3.2, "patiently": 2.4, "supported": 2.2, "inspired": 2.8}),
    "Fulfillment": ("positive", {"fulfillment": 3.4, "fulfilled": 3.4, "meaningful": 2.6, "rewarding": 2.8}),
    "Satisfaction": ("positive", {"satisfaction": 3.2, "satisfied": 3.2, "completed": 1.6, "achieved": 2.2}),
    "Empathy": ("positive", {"empathy": 3.2, "empathetic": 3.2, "compassion": 3.2, "compassionate": 3.0, "sympathy": 2.6}),
    "Trust": ("positive", {"trust": 2.8, "trusted": 2.8, "reliable": 2.2, "reliability": 2.2}),
    "Frustration": ("negative", {"frustrated": 3.5, "frustrating": 3.5, "frustration": 3.5, "unacceptable": 3.6, "repeated delay": 3.4, "nobody has responded": 3.6, "nothing has changed": 3.4, "imbalance": 2.8, "repeatedly missed": 3.0, "abruptly cancelled": 3.0, "demoralizing": 3.2, "ignored": 2.8, "ignoring": 2.8, "unresponsive": 3.0, "no response": 2.8}),
    "Anxiety": ("negative", {"anxious": 3.4, "anxiety": 3.4, "worried": 3.0, "worry": 3.0, "overwhelmed": 2.8, "nervous": 3.0, "stress": 2.5, "stressful": 2.8, "distress": 3.0, "insomnia": 2.8, "fatigue": 2.2, "strain": 2.4, "risk": 1.8}),
    "Fear": ("negative", {"fear": 3.4, "afraid": 3.2, "frightened": 3.4, "terrified": 3.6, "dread": 3.2, "alarmed": 2.8}),
    "Disappointment": ("negative", {"disappointed": 3.2, "disappointing": 3.0, "disappointment": 3.2, "let down": 3.0, "no replacement": 2.4, "unfulfilled": 2.6}),
    "Sadness": ("negative", {"sad": 3.2, "sadness": 3.2, "quiet ache": 3.0, "grief": 3.5, "lonely": 3.0, "loss": 2.2, "heartbroken": 3.6}),
    "Anger": ("negative", {"angry": 3.5, "anger": 3.5, "furious": 3.6, "outrage": 3.6, "indignation": 3.4, "hostile": 3.2, "unfair": 2.6}),
    "Concern": ("negative", {"concern": 2.3, "concerned": 2.4, "discrepancy": 2.2, "uncertain": 2.0, "issue": 1.4, "problem": 1.6, "barrier": 2.0, "hardship": 2.4}),
    "Distrust": ("negative", {"distrust": 3.4, "skeptical": 2.8, "suspicious": 2.8, "betrayed": 3.4, "misled": 3.2}),
}

POS_POLARITY_WORDS = {
    "grateful", "gratitude", "thankful", "appreciate", "appreciated", "proud", "pride",
    "confident", "confidence", "happy", "happiness", "joy", "joyful", "delighted",
    "thrilled", "excited", "hope", "hopeful", "optimistic", "relief", "relieved",
    "warm", "warmth", "laughter", "smiling", "smiles", "encouraged", "meaningful", "restored",
    "success", "successful", "smooth", "cleanly", "ahead", "resolved", "beneficial",
    "supportive", "excellent", "reliable", "improved", "fair", "compassion", "goodwill",
    "tradition", "reunion", "together", "closely", "cherish", "enjoy", "celebrate",
    "belonging", "unity", "harmony", "progress", "achieved", "accomplished", "great",
}

NEG_POLARITY_WORDS = {
    "frustrated", "frustrating", "frustration", "unacceptable", "angry", "anger", "outrage",
    "anxious", "anxiety", "worried", "worry", "overwhelmed", "disappointed", "disappointment",
    "sad", "sadness", "ache", "grief", "distress", "strain", "fatigue", "insomnia",
    "confusion", "nervous", "tense", "stress", "stressful", "pain", "struggle", "struggling",
    "failed", "failure", "broken", "cracked", "leaking", "defective", "damaged",
    "delay", "delayed", "delays", "cancelled", "missed", "outage", "downtime", "breach",
    "default", "retaliation", "hostile", "imbalance", "discrepancy", "hardship",
    "deficit", "loss", "losses", "unfair", "ignored", "ignoring", "error", "problem",
    "risk", "danger", "harm", "unaddressed", "rejected", "denied", "disagree",
}

REQUEST_ACT_RE = re.compile(
    r"\b(?:request(?:ing|s|ed)?|ask(?:ing|s|ed)?|please|seek(?:ing|s)?|petition(?:ing|s)?|recommend(?:s|ing|ed)?|urge(?:s|d)?|appeal(?:ing|s)?|claim(?:ing|s|ed)?|demand(?:ing|s|ed)?|propose(?:s|d)?|require(?:s|d)?|apply(?:ing)?\s+for|submit(?:ting)?\s+(?:my|an|this)?\s*application|decided\s+to|organized\s+(?:an?\s+)?initiative\s+to|agreed\s+to\s+establish|would\s+like\s+to\s+(?:ask|request|confirm|clarify)|could\s+you|need\s+(?:an?|to))\b",
    re.I,
)

ACTION_VERB_RE = re.compile(
    r"\b(?:walked|paired|debugged|built|shipped|cleared|planted|gathered|contacted|submitted|applied|authored|wrote|prepared|purchased|organized|collected|cataloged|completed|established|reviewed|investigated|conducted|completed|tested|resolved|reported|filed|uploaded|met|agreed|worked|maintained|tutored|visited|delivered)\b",
    re.I,
)

CAUSE_OR_OBSTACLE_RE = re.compile(
    r"\b(?:because\s+of|because|due\s+to|since|following|as\s+a\s+result\s+of|caused\s+by|triggered\s+by|thanks\s+to|despite|failed|unable|blocked|delay(?:ed|s)?|shortage|deficit|imbalance|discrepancy|hardship|symptoms?|outage|breach|cancelled|error|problem|barrier)\b",
    re.I,
)

GOAL_CLAUSE_RE = re.compile(
    r"\b(?:so\s+that|in\s+order\s+to|enabling\s+(?:me|us|them)|allow(?:ing)?\s+(?:me|us|them)\s+to|aim(?:ing|s)?\s+to|to\s+(?:relieve|ensure|restore|resolve|clarify|confirm|establish|protect|complete|capture|expand|receive|obtain|prevent))\b",
    re.I,
)


def _tokenize_with_positions(text: str) -> list[str]:
    return re.findall(r"[a-zA-Z0-9']+", text.lower())


def _is_negated(tokens: list[str], match_idx: int, sentence_text: str) -> bool:
    window = tokens[max(0, match_idx - 4):match_idx]
    if any(w in NEGATION_WORDS for w in window):
        return True
    # Also check trailing cessation like "anxiety ... was gone"
    after_slice = " ".join(tokens[match_idx:min(len(tokens), match_idx + 7)])
    if CESSATION_PATTERN.search(after_slice):
        return True
    return False


def score_sentence_affect(sentence: str, ml_bridge: Any = None) -> dict[str, Any]:
    """Score sentence sentiment polarity and explicit emotions with negation and contrast awareness."""
    tokens = _tokenize_with_positions(sentence)
    lower = sentence.lower()

    # Base sentiment polarity from negation-aware lexicon
    pos_score = 0.0
    neg_score = 0.0
    for idx, tok in enumerate(tokens):
        mult = 1.35 if (idx > 0 and tokens[idx - 1] in INTENSIFIER_WORDS) else 1.0
        negated = _is_negated(tokens, idx, lower)
        if tok in POS_POLARITY_WORDS:
            if negated:
                neg_score += 0.7 * mult
            else:
                pos_score += 1.0 * mult
        elif tok in NEG_POLARITY_WORDS:
            if negated:
                pos_score += 0.55 * mult  # e.g., "anxiety was gone", "no longer worried"
            else:
                neg_score += 1.0 * mult

    # Contrastive discourse weighting: post-contrast clause reflects speaker's culminating stance
    clauses = CONTRAST_SPLIT_RE.split(sentence)
    if len(clauses) > 1:
        last_clause_tokens = _tokenize_with_positions(clauses[-1])
        lc_pos = sum(1 for i, t in enumerate(last_clause_tokens) if t in POS_POLARITY_WORDS and not _is_negated(last_clause_tokens, i, clauses[-1].lower()))
        lc_neg = sum(1 for i, t in enumerate(last_clause_tokens) if t in NEG_POLARITY_WORDS and not _is_negated(last_clause_tokens, i, clauses[-1].lower()))
        pos_score += lc_pos * 0.65
        neg_score += lc_neg * 0.65

    # Emotion scoring per sentence
    emo_scores: dict[str, float] = {}
    for emo, (pol, terms) in EMOTION_LEXICON.items():
        s = 0.0
        for phrase, weight in terms.items():
            for m in re.finditer(rf"\b{re.escape(phrase)}\b", lower):
                prefix_tokens = _tokenize_with_positions(lower[:m.start()])
                suffix_text = lower[m.end():m.end() + 36]
                negated = any(w in NEGATION_WORDS for w in prefix_tokens[-4:]) or bool(CESSATION_PATTERN.search(suffix_text))
                if negated:
                    if pol == "negative" and CESSATION_PATTERN.search(suffix_text):
                        emo_scores["Relief"] = emo_scores.get("Relief", 0.0) + 2.4
                    continue
                boost = 1.25 if (prefix_tokens and prefix_tokens[-1] in INTENSIFIER_WORDS) else 1.0
                s += weight * boost
        if s > 0:
            emo_scores[emo] = round(s, 3)

    # Optional ML model blend if available
    if ml_bridge is not None and getattr(ml_bridge, "available", False):
        try:
            ml_res = ml_bridge.predict_sentence(sentence)
            for lbl, prob in ml_res.get("emotions", {}).items():
                if prob >= 0.25:
                    emo_scores[lbl] = round(emo_scores.get(lbl, 0.0) + prob * 4.5, 3)
            if "sentiment" in ml_res:
                ml_pol = ml_res["sentiment"]
                pos_score = 0.5 * pos_score + 0.5 * ml_pol.get("positive", 0.0) * 3.0
                neg_score = 0.5 * neg_score + 0.5 * ml_pol.get("negative", 0.0) * 3.0
        except Exception:
            pass

    raw_diff = pos_score - neg_score
    sentiment_score = round(max(-1.0, min(1.0, raw_diff / (abs(raw_diff) + 2.2))), 3)

    return {
        "pos_score": pos_score,
        "neg_score": neg_score,
        "sentiment_score": sentiment_score,
        "emotions": emo_scores,
    }


def _extract_clause_phrase(sentence: str, pattern: re.Pattern[str], max_len: int = 125) -> str:
    clean = re.sub(r"\s+", " ", sentence).strip()
    m = pattern.search(clean)
    if m:
        tail = clean[m.start():].strip()
        return tail[:max_len - 3].rstrip() + "..." if len(tail) > max_len else tail
    return clean[:max_len - 3].rstrip() + "..." if len(clean) > max_len else clean


def _syntactic_intent_phrase(
    requests: list[SentenceUnit],
    actions: list[SentenceUnit],
    outcomes: list[str],
    sentences: list[SentenceUnit],
    domain: str,
) -> tuple[str, list[str]]:
    """Synthesize open-domain primary intent and secondary intentions directly from scenario text."""
    candidates: list[str] = []

    for req_s in requests:
        txt = req_s.text.strip()
        m = re.search(
            r"\b(?:am\s+writing\s+to\s+(?:formally\s+)?(?:submit\s+(?:my|an|this)?\s*application\s+for|request|report|document|appeal)|request(?:ing)?|seeking|petitioning(?:\s+the\s+[^.;,]{1,35})?\s+to|recommends?\s+(?:approving)?|applying\s+for|claiming|proposing|asking\s+(?:for|to)|decided\s+to|organized\s+(?:an?\s+)?initiative\s+to|agreed\s+to\s+establish|please)\s+([^.;!?]{8,95})",
            txt,
            re.I,
        )
        if m:
            phrase = m.group(1).strip(" ,.")
            lead_full = m.group(0).lower()
            verb_lead = lead_full.split()[0]
            if "application for" in lead_full or verb_lead == "applying":
                label = f"Applying for {phrase}"
            elif verb_lead in {"seeking"}:
                label = f"Seeking {phrase}"
            elif verb_lead in {"claiming"}:
                label = f"Claiming {phrase}"
            elif verb_lead in {"recommends", "recommend"}:
                label = f"Recommending {phrase}"
            elif verb_lead in {"proposing"}:
                label = f"Proposing {phrase}"
            elif verb_lead in {"petitioning"}:
                label = f"Petitioning to {phrase}"
            elif verb_lead == "decided":
                label = f"Working to {phrase}"
            elif verb_lead == "organized":
                label = f"Organizing initiative to {phrase}"
            elif verb_lead == "agreed":
                label = f"Establishing {phrase}"
            elif "report" in lead_full or "document" in lead_full:
                label = f"Reporting / Documenting {phrase}"
            elif verb_lead == "please":
                if re.match(r"^(?:issue|approve|provide|send|refund|grant|review|clarify|confirm|process|cancel|update|fix|resolve)\b", phrase, re.I):
                    label = f"Requesting to {phrase[0].lower() + phrase[1:]}"
                else:
                    label = f"Requesting {phrase}"
            else:
                label = f"Requesting {phrase}"
            label = re.sub(r"\s+", " ", label).strip()
            candidates.append(label[0].upper() + label[1:])
        elif txt.endswith("?"):
            candidates.append(f"Inquiring: {txt[:90].rstrip('?')}?")

    # If no explicit request/question, infer objective from goal clauses or culminating actions
    if not candidates and outcomes:
        out_m = GOAL_CLAUSE_RE.search(outcomes[-1])
        if out_m:
            tail = outcomes[-1][out_m.start():].strip(" .")
            candidates.append(tail[0].upper() + tail[1:95])

    if not candidates and actions:
        act_txt = actions[-1].text.strip()
        m_act = re.search(r"\b(?:to)\s+([a-z]+\s+[^.;!?]{8,80})", act_txt, re.I)
        if m_act:
            c = m_act.group(1).strip(" ,.")
            candidates.append(f"Working to {c[0].lower() + c[1:]}")
        else:
            candidates.append(act_txt[:95].rstrip(" ."))

    if not candidates and sentences:
        # Reflective / informational fallback strictly grounded in first/last sentence
        first_txt = sentences[0].text.strip()
        candidates.append(f"Communicating update: {first_txt[:85].rstrip(' .')}")

    # Deduplicate while preserving order
    unique: list[str] = []
    seen_low: set[str] = set()
    for c in candidates:
        low = c.lower()
        if low not in seen_low:
            seen_low.add(low)
            unique.append(c)

    primary = unique[0] if unique else f"Communicating {domain} information"
    secondary = unique[1:4]
    return primary, secondary


def _build_evidence_record(
    document_id: str,
    scenario_id: str,
    sent: SentenceUnit,
    domain: str,
    task_type: str,
    prediction: str,
    explanation: str,
    confidence: float,
    model_version: str,
    scenario_text: str,
) -> EvidenceRecord:
    quote = sent.text.strip()
    verified = quote.lower() in scenario_text.lower() or re.sub(r"\s+", " ", quote.lower()) in re.sub(r"\s+", " ", scenario_text.lower())
    return EvidenceRecord(
        document_id=document_id,
        scenario_id=scenario_id,
        section_id=sent.section_id,
        sentence_id=sent.sentence_id,
        exact_quote=quote if verified else "No supporting evidence found",
        source_offsets={"start": sent.start_offset, "end": sent.end_offset, "page": sent.page_number},
        domain=domain,
        task_type=task_type,
        prediction=prediction,
        explanation=explanation,
        confidence=round(confidence, 1),
        model_version=model_version,
        grounding_status="verified" if verified else "unverified",
    )


def _analyze_hidden_vs_expressed(
    scenario: ScenarioSegment,
    sents: list[SentenceUnit],
    sent_affects: list[dict[str, Any]],
    dominant_emotion: str,
    explicit_emotion_names: list[str],
    domain: str,
    document_id: str,
    model_version: str,
) -> dict[str, Any]:
    """Infer hidden vs expressed emotion strictly from scenario cues with explicit uncertainty & alternatives."""
    text = scenario.text
    lower = text.lower()
    word_count = len(text.split())

    polite_matches = re.findall(
        r"\b(thank you|thanks|grateful|gratitude|appreciate|appreciated|respectfully|sincerely|kindly|courtesy|goodwill|pleased|glad)\b",
        lower,
    )
    polite_keywords = list(dict.fromkeys(m.lower() for m in polite_matches))

    # Sarcasm / irony check within individual sentences
    sarcasm_sent = next(
        (
            s
            for s in sents
            if re.search(
                r"\b(great job|thanks for nothing|wonderful experience|love how|fantastic job|brilliant service)\b.*\b(ignoring|waiting|delay|broken|failed|nothing|zero|nobody|late|locked)\b"
                r"|\bthank you for nothing\b",
                s.text,
                re.I,
            )
        ),
        None,
    )

    # Active unresolved grievance / escalation / disagreement cues
    escalation_re = re.compile(
        r"\b(termination rights|terminate\b|legal counsel|arbitration|lawsuit|unacceptable|nobody (has )?responded|nothing has changed|repeated delay|repeatedly missed|withheld|retaliation|breach|refuse|disagree|cannot agree|objection)\b",
        re.I,
    )
    escalation_sents = [s for s in sents if escalation_re.search(s.text)]

    # Check if early negative states were genuinely resolved without active unresolved hardship/requests
    has_unresolved_strain = bool(
        re.search(r"\b(would\s+relieve|barrier|hardship|pressure|risk|waiting\s+longer|no\s+diagnostic|unacceptable|refund|reimbursement|audit|expedited)\b", lower)
    )
    tail_sents = sents[max(0, len(sents) // 2):]
    tail_neg = sum(sent_affects[i]["neg_score"] for i in range(max(0, len(sents) // 2), len(sents)))
    tail_pos = sum(sent_affects[i]["pos_score"] for i in range(max(0, len(sents) // 2), len(sents)))
    resolves_positively = tail_pos > tail_neg * 1.4 and not escalation_sents and not has_unresolved_strain

    # Implicit strain / vulnerability cues (non-contradictory subtext)
    strain_sents = [
        s
        for s in sents
        if re.search(
            r"\b(worried|anxiety|anxious|distress|insomnia|fatigue|hardship|pressure|strain|health at risk|imbalance|unaddressed|delayed|missed|no replacement|apart|ache)\b",
            s.text,
            re.I,
        )
    ]

    expressed = dominant_emotion
    expressed_ev_sents: list[SentenceUnit] = []
    for s in sents:
        if any(k in s.text.lower() for k in polite_keywords) or any(e.lower() in s.text.lower() for e in explicit_emotion_names):
            expressed_ev_sents.append(s)
            break
    if not expressed_ev_sents and sents:
        expressed_ev_sents.append(sents[0])

    has_contra = False
    sufficient = False
    possible_hidden = "Uncertain — Insufficient contextual evidence to infer a distinct hidden emotion"
    contra_label = "No strong emotional contradiction detected."
    analysis = "Surface wording and contextual cues appear aligned; no clear emotional masking detected."
    intensity: str = "Low"
    hidden_ev_sents: list[SentenceUnit] = []
    cues: list[str] = []
    alternatives: list[str] = []

    if sarcasm_sent is not None:
        has_contra = True
        sufficient = True
        expressed = "Ostensible Praise (Sarcastic Phrasing)"
        possible_hidden = "Concealed Frustration & Sarcastic Resentment"
        contra_label = "Sarcasm / Irony Contrast Detected"
        analysis = "Positive surface wording is paired directly with service failure or neglect in the same statement, indicating ironic frustration."
        intensity = "High"
        hidden_ev_sents = [sarcasm_sent]
        cues = ["ironic positive phrasing paired with failure outcome"]
        alternatives = ["Literal reading is unlikely given explicit negative outcome in the same clause."]

    elif polite_keywords and escalation_sents and not resolves_positively:
        is_polite_disagreement = any(re.search(r"\b(disagree|cannot agree|respectfully\s+(?:object|disagree|concern))\b", s.text, re.I) for s in escalation_sents)
        is_legal_ultimatum = any(re.search(r"\b(termination|legal counsel|arbitration|breach|unacceptable)\b", s.text, re.I) for s in escalation_sents)
        has_contra = True
        sufficient = True
        expressed = "Formal Courtesy & Professional Restraint"
        if is_polite_disagreement and not is_legal_ultimatum:
            possible_hidden = "Firm Disagreement & Unresolved Concern Beneath Politeness"
            contra_label = "Polite Language with Genuine Disagreement"
            analysis = "Courteous phrasing co-occurs with explicit substantive disagreement, indicating composed dissent rather than agreement."
            intensity = "Moderate"
            cues = polite_keywords[:2] + ["substantive disagreement/objection"]
            alternatives = [
                "Author is maintaining constructive diplomacy while holding a firm opposing position.",
                "Politeness may reflect formal organizational norms rather than concealed hostility.",
            ]
        else:
            possible_hidden = "Simmering Frustration & Escalation Intent"
            contra_label = "Emotional Masking (Formal Courtesy vs. Escalation)"
            analysis = "Appreciative or courteous framing co-occurs with unresolved grievances or formal escalation demands."
            intensity = "Severe" if is_legal_ultimatum else "High"
            cues = polite_keywords[:2] + ["unresolved grievance / escalation demand"]
            alternatives = [
                "Author may be using formal business courtesy to preserve legal/professional standing while escalating.",
            ]
        hidden_ev_sents = escalation_sents[:2]

    elif strain_sents and not resolves_positively:
        sufficient = True
        has_contra = False
        contra_label = "No strong emotional contradiction detected (Aligned Concern)."
        # Infer underlying state from actual strain cues without domain stereotyping
        strain_blob = " ".join(s.text.lower() for s in strain_sents)
        if re.search(r"\b(hardship|tuition|financial|bills|afford)\b", strain_blob):
            possible_hidden = "Vulnerability Around Financial Strain & Drive for Stability"
            cues = ["documented financial strain", "forward-looking goal"]
            alternatives = ["Composed framing may simply reflect formal application etiquette."]
        elif re.search(r"\b(health|symptoms|diagnostic|insomnia|fatigue|worried)\b", strain_blob):
            possible_hidden = "Heightened Vulnerability & Need for Clarity / Relief"
            cues = ["persistent unresolved symptoms or strain", "request for timely clarity"]
            alternatives = ["Measured language may reflect deliberate composure rather than suppressed anger."]
        elif re.search(r"\b(imbalance|unfair|fairly|withheld|retaliat|ignored|nobody)\b", strain_blob):
            possible_hidden = "Desire for Fair Recognition & Accountability"
            cues = ["documented unfairness or unresponsiveness", "request for objective review"]
            alternatives = ["Formal tone may reflect procedural documentation rather than covert resentment."]
        else:
            possible_hidden = "Underlying Stress & Desire for Resolution"
            cues = ["repeated obstacle/strain signals"]
            alternatives = ["Author may be expressing concern directly without concealed affect."]
        intensity = "High" if len(strain_sents) >= 2 else "Moderate"
        analysis = "Measured phrasing accompanies explicit situational strain; contextual cues point toward vulnerability or urgency rather than contradiction."
        hidden_ev_sents = strain_sents[:2]

    elif resolves_positively and len(sents) >= 2 and any(sent_affects[i]["neg_score"] > 0.8 for i in range(len(sents) - 1)):
        # Mixed emotion or growth arc (not masking!)
        sufficient = True
        has_contra = False
        contra_label = "No emotional masking (Mixed / Resolved Narrative Arc)."
        if re.search(r"\b(ready to|contribute|career|full-time|skills|mentor|growth|confident)\b", lower):
            possible_hidden = "Desire for Professional Growth, Competence & Meaningful Contribution"
            cues = ["early learning challenge resolved into confidence and readiness"]
        elif re.search(r"\b(family|reunion|tradition|belonging|together|knowing one another)\b", lower):
            possible_hidden = "Desire for Belonging, Connection & Continuity"
            cues = ["mixed wistfulness and warmth culminating in shared commitment"]
        else:
            possible_hidden = "Coexisting Vulnerability or Wistfulness Alongside Positive Resolution"
            cues = ["earlier challenge/wistfulness followed by positive resolution"]
        intensity = "Moderate"
        analysis = "Positive emotions and earlier difficulty or wistfulness coexist naturally without deceptive masking."
        mixed_s = next((s for i, s in enumerate(sents) if sent_affects[i]["neg_score"] > 0.5), sents[-1])
        hidden_ev_sents = [mixed_s]
        alternatives = ["Earlier negative cue may reflect completed past difficulty rather than present hidden distress."]

    else:
        alternatives = [
            "Text may be purely informational or straightforwardly expressed with no distinct hidden emotion.",
            "Insufficient behavioral or contrastive cues to support subtext inference reliably.",
        ]

    ev_sentences = list(dict.fromkeys([s.text for s in (expressed_ev_sents + hidden_ev_sents)]))[:3]
    cal = calibrate_confidence(
        raw_score=80.0 if (sufficient and has_contra) else 71.0 if sufficient else 38.0,
        margin=10.0 if has_contra else 5.0 if sufficient else 1.0,
        evidence_count=len(hidden_ev_sents),
        word_count=word_count,
        ambiguous=not sufficient,
        grounding_verified=len(ev_sentences) > 0,
        task_type="hidden",
    )

    conf_level = "High" if (sufficient and cal["calibrated_probability"] >= 72) else "Medium" if sufficient else "Low"

    return {
        "scenario_id": scenario.scenario_id,
        "expressedEmotion": expressed,
        "expressedKeywords": polite_keywords[:4] if polite_keywords else ["direct narrative expression"],
        "expressedEvidence": [s.text for s in expressed_ev_sents],
        "possibleHiddenEmotion": possible_hidden,
        "hiddenEvidence": [s.text for s in hidden_ev_sents],
        "exactSupportingSentences": [
            {"sentence_id": s.sentence_id, "quote": s.text, "page": s.page_number}
            for s in hidden_ev_sents
        ],
        "contextualCues": cues,
        "hiddenEvidenceSufficient": sufficient,
        "emotionalIntensity": intensity,
        "confidenceLevel": conf_level,
        "uncertaintyLevel": cal["uncertainty_level"],
        "calibratedConfidence": cal["calibrated_probability"],
        "hasContradiction": has_contra,
        "contradictionLabel": contra_label,
        "contradictionAnalysis": analysis,
        "alternativeInterpretations": alternatives,
        "evidenceSentences": ev_sentences,
        "interpretationNote": "Hidden emotions are probabilistic interpretations of contextual and behavioral cues, not objectively verified psychological facts.",
        "_evidence_sents": hidden_ev_sents,
        "_model_version": model_version,
    }


def _build_event_transitions(
    scenario: ScenarioSegment,
    sents: list[SentenceUnit],
    sent_affects: list[dict[str, Any]],
) -> list[EventTransition]:
    """Construct dynamic chronological event & emotion transition sequence (no forced 4-phase count)."""
    if not sents:
        return []

    # Group sentences into chronological event segments where temporal markers or sentiment shifts occur
    groups: list[list[int]] = [[0]]
    for idx in range(1, len(sents)):
        prev_pol = sent_affects[idx - 1]["sentiment_score"]
        curr_pol = sent_affects[idx]["sentiment_score"]
        prev_top_emo = max(sent_affects[idx - 1]["emotions"].items(), key=lambda x: x[1])[0] if sent_affects[idx - 1]["emotions"] else "Neutral"
        curr_top_emo = max(sent_affects[idx]["emotions"].items(), key=lambda x: x[1])[0] if sent_affects[idx]["emotions"] else "Neutral"
        has_new_time = bool(sents[idx].chronological_marker)
        pol_shift = abs(curr_pol - prev_pol) >= 0.35
        emo_shift = prev_top_emo != curr_top_emo and curr_top_emo != "Neutral"

        # Keep single-sentence or tightly unified short segments together unless shift or <=4 sentences
        if len(sents) <= 4:
            groups.append([idx])
        elif has_new_time or pol_shift or len(groups[-1]) >= math.ceil(len(sents) / 4):
            groups.append([idx])
        else:
            groups[-1].append(idx)

    # Cap overly fragmented events for very long documents by merging smallest adjacent neutral groups
    while len(groups) > 6:
        # Merge the pair with smallest combined length and smallest sentiment delta
        best_merge = 0
        best_cost = float("inf")
        for g_i in range(len(groups) - 1):
            p1 = sum(sent_affects[k]["sentiment_score"] for k in groups[g_i]) / len(groups[g_i])
            p2 = sum(sent_affects[k]["sentiment_score"] for k in groups[g_i + 1]) / len(groups[g_i + 1])
            cost = abs(p1 - p2) + 0.2 * (len(groups[g_i]) + len(groups[g_i + 1]))
            if cost < best_cost:
                best_cost = cost
                best_merge = g_i
        groups[best_merge].extend(groups[best_merge + 1])
        groups.pop(best_merge + 1)

    events: list[EventTransition] = []
    for e_idx, sent_indices in enumerate(groups, start=1):
        grp_sents = [sents[k] for k in sent_indices]
        grp_aff = [sent_affects[k] for k in sent_indices]

        agg_emos: dict[str, float] = {}
        for a in grp_aff:
            for e_name, val in a["emotions"].items():
                agg_emos[e_name] = agg_emos.get(e_name, 0.0) + val

        if agg_emos:
            sorted_e = sorted(agg_emos.items(), key=lambda x: x[1], reverse=True)
            exp_emo = sorted_e[0][0]
            if len(sorted_e) > 1 and sorted_e[1][1] >= sorted_e[0][1] * 0.75:
                exp_emo = f"{sorted_e[0][0]} & {sorted_e[1][0]}"
        else:
            exp_emo = "Neutral / Descriptive"

        avg_sent = round(sum(a["sentiment_score"] for a in grp_aff) / len(grp_aff), 3)
        raw_aff_mass = sum(a["pos_score"] + a["neg_score"] for a in grp_aff)
        intensity = round(min(95.0, max(25.0, 32.0 + raw_aff_mass * 12.0)), 1)

        grp_text = " ".join(s.text for s in grp_sents)
        temp_marker = next((s.chronological_marker for s in grp_sents if s.chronological_marker), None)
        trigger = next((s.text for s in grp_sents if CAUSE_OR_OBSTACLE_RE.search(s.text)), "Contextual progression")
        action = next((s.text for s in grp_sents if ACTION_VERB_RE.search(s.text)), "Narrative description / reflection")
        subgoal = next((s.text for s in grp_sents if REQUEST_ACT_RE.search(s.text) or GOAL_CLAUSE_RE.search(s.text)), grp_sents[0].text)

        if avg_sent >= 0.2:
            resulting_state = f"Positive / constructive stance ({exp_emo})"
        elif avg_sent <= -0.2:
            resulting_state = f"Strained / problem-focused stance ({exp_emo})"
        else:
            resulting_state = f"Measured / informational stance ({exp_emo})"

        inferred = None
        if exp_emo == "Neutral / Descriptive" and CAUSE_OR_OBSTACLE_RE.search(grp_text) and avg_sent < 0:
            inferred = "Implicit Concern"

        events.append(
            EventTransition(
                event_id=f"{scenario.scenario_id}_evt_{e_idx:02d}",
                sequence_index=e_idx,
                source_sentence_ids=[s.sentence_id for s in grp_sents],
                temporal_marker=temp_marker,
                explicit_emotion=exp_emo,
                inferred_emotion=inferred,
                intent_or_subgoal=subgoal[:140],
                trigger_or_cause=trigger[:140],
                action_or_response=action[:140],
                resulting_state=resulting_state,
                sentiment_score=avg_sent,
                intensity=intensity,
                supporting_evidence=[
                    {"sentence_id": s.sentence_id, "quote": s.text, "page": s.page_number}
                    for s in grp_sents[:2]
                ],
            )
        )
    return events


def _analyze_single_scenario(
    document_id: str,
    scenario: ScenarioSegment,
    sent_by_id: dict[str, SentenceUnit],
    ml_bridge: Any = None,
    embed_fn: Any = None,
) -> dict[str, Any]:
    """Stage D: Independent, context-first analysis for one scenario with zero cross-scenario leakage."""
    sents = [sent_by_id[sid] for sid in scenario.sentence_ids if sid in sent_by_id]
    text = scenario.text.strip()
    word_count = len(text.split())

    # 1. Domain Classification (contextual metadata ONLY)
    dom_info = classify_domains_contextual(text, embed_fn=embed_fn)
    primary_domain = dom_info["primary_domain"]
    legacy_domain = dom_info["legacy_domain"]

    # 2. Per-sentence affect & separate sentiment polarity
    sent_affects = [score_sentence_affect(s.text, ml_bridge=ml_bridge) for s in sents]

    # Aggregate explicit emotions across scenario sentences (deduplicated by sentence_id even across overlapping chunks)
    emo_totals: dict[str, float] = {}
    emo_sent_map: dict[str, list[SentenceUnit]] = {}
    pos_mass = 0.0
    neg_mass = 0.0

    for idx, (s, aff) in enumerate(zip(sents, sent_affects)):
        pos_mass += aff["pos_score"]
        neg_mass += aff["neg_score"]
        # Mild recency emphasis without erasing earlier emotions
        w_pos = 0.9 + 0.35 * (idx / max(1, len(sents) - 1))
        for emo_name, val in aff["emotions"].items():
            emo_totals[emo_name] = emo_totals.get(emo_name, 0.0) + val * w_pos
            emo_sent_map.setdefault(emo_name, []).append(s)

    sorted_emos = sorted(emo_totals.items(), key=lambda x: x[1], reverse=True)
    explicit_emotions: list[dict[str, Any]] = []
    for e_name, e_val in sorted_emos:
        if e_val >= 1.5:
            ev_s = emo_sent_map.get(e_name, [])
            explicit_emotions.append(
                {
                    "emotion": e_name,
                    "polarity": EMOTION_LEXICON.get(e_name, ("neutral", {}))[0],
                    "score": round(e_val, 2),
                    "sentence_ids": [x.sentence_id for x in ev_s[:3]],
                    "quotes": [x.text for x in ev_s[:2]],
                }
            )

    pos_emos = [e for e in sorted_emos if EMOTION_LEXICON.get(e[0], ("neutral", {}))[0] == "positive"]
    neg_emos = [e for e in sorted_emos if EMOTION_LEXICON.get(e[0], ("neutral", {}))[0] == "negative"]

    mixed_emotions: list[str] = []
    if pos_emos and neg_emos and pos_emos[0][1] >= 2.0 and neg_emos[0][1] >= 2.0:
        mixed_emotions.append(f"{pos_emos[0][0]} combined with {neg_emos[0][0]}")

    if sorted_emos:
        top1 = sorted_emos[0]
        top2 = sorted_emos[1] if len(sorted_emos) > 1 else None
        if top2 and top2[1] >= top1[1] * 0.68 and EMOTION_LEXICON[top1[0]][0] == EMOTION_LEXICON[top2[0]][0]:
            dominant_emotion = f"{top1[0]} & {top2[0]}"
            secondary_emotions = [e[0] for e in sorted_emos[2:4]]
        elif mixed_emotions and neg_emos[0][1] >= pos_emos[0][1] * 0.55 and pos_emos[0][1] >= neg_emos[0][1] * 0.55:
            dominant_emotion = f"{pos_emos[0][0]} & {neg_emos[0][0]}"
            secondary_emotions = [e[0] for e in sorted_emos[2:4]]
        else:
            dominant_emotion = top1[0]
            secondary_emotions = [e[0] for e in sorted_emos[1:3]]
        raw_emo_score = min(94.0, 48.0 + top1[1] * 5.0)
        emo_margin = top1[1] - (top2[1] if top2 else 0.0)
        emo_ev_count = sum(len(emo_sent_map.get(e[0], [])) for e in sorted_emos[:2])
        emo_ambig = bool(mixed_emotions and emo_margin < 2.0)
    else:
        dominant_emotion = "Neutral & Informational"
        secondary_emotions = []
        raw_emo_score = 56.0 if word_count >= 12 else 42.0
        emo_margin = 3.0 if word_count >= 12 else 1.0
        emo_ev_count = 1 if word_count >= 12 else 0
        emo_ambig = word_count < 12

    emo_cal = calibrate_confidence(
        raw_score=raw_emo_score,
        margin=emo_margin,
        evidence_count=emo_ev_count if emo_ev_count > 0 else (1 if dominant_emotion.startswith("Neutral") and word_count >= 12 else 0),
        word_count=word_count,
        ambiguous=emo_ambig,
        grounding_verified=True,
        task_type="emotion",
    )

    # Sentiment split strictly from sentence affect polarity
    total_aff = pos_mass + neg_mass
    if total_aff > 0:
        neu_pct = max(12, min(68, round(52 - min(38, total_aff * 2.5))))
        rem = 100 - neu_pct
        pos_pct = round((pos_mass / total_aff) * rem)
        sentiment_split = {"positive": pos_pct, "neutral": neu_pct, "negative": rem - pos_pct}
    else:
        sentiment_split = {"positive": 10, "neutral": 80, "negative": 10}

    # Overall tone derived purely from affect + explicit emotions (never domain!)
    if pos_mass > neg_mass * 1.6 and pos_mass >= 1.5:
        overall_tone = "Positive & Constructive"
    elif neg_mass > pos_mass * 1.6 and neg_mass >= 1.5:
        overall_tone = "Concerned, Critical or Strained"
    elif total_aff >= 2.0:
        overall_tone = "Mixed & Reflective"
    else:
        overall_tone = "Neutral & Informational"

    # 3. Context-First Intent & Event Extraction
    req_sents = [s for s in sents if REQUEST_ACT_RE.search(s.text) or s.text.strip().endswith("?")]
    act_sents = [s for s in sents if ACTION_VERB_RE.search(s.text)]
    obs_sents = [s for s in sents if CAUSE_OR_OBSTACLE_RE.search(s.text)]
    goal_sents = [s for s in sents if GOAL_CLAUSE_RE.search(s.text)]

    outcomes = [s.text for s in goal_sents] + [s.text for s in req_sents[-1:]]
    primary_intent, secondary_intentions = _syntactic_intent_phrase(req_sents, act_sents, outcomes, sents, primary_domain)

    intent_ev_sents = req_sents[:2] or act_sents[:2] or sents[:1]
    intent_raw = 82.0 if req_sents else (70.0 if act_sents else 52.0)
    intent_cal = calibrate_confidence(
        raw_score=intent_raw,
        margin=8.0 if req_sents else 3.5,
        evidence_count=len(intent_ev_sents),
        word_count=word_count,
        ambiguous=not bool(req_sents or act_sents),
        grounding_verified=len(intent_ev_sents) > 0,
        task_type="intent",
    )

    # 4. Chronological Event & Transition Flow
    transitions = _build_event_transitions(scenario, sents, sent_affects)

    # 5. Hidden vs Expressed & Uncertainty
    model_ver = getattr(ml_bridge, "version", PIPELINE_MODEL_VERSION) if ml_bridge else PIPELINE_MODEL_VERSION
    hve = _analyze_hidden_vs_expressed(
        scenario=scenario,
        sents=sents,
        sent_affects=sent_affects,
        dominant_emotion=dominant_emotion,
        explicit_emotion_names=[e["emotion"] for e in explicit_emotions],
        domain=primary_domain,
        document_id=document_id,
        model_version=model_ver,
    )

    # 6. Causal Analysis strictly grounded in this scenario
    if dominant_emotion.startswith("Neutral") and not obs_sents and not explicit_emotions:
        cause_phrase = "No specific emotional cause identified in this scenario"
        trigger_phrase = "Informational or procedural content without affective trigger"
        cause_sent = sents[0] if sents else None
        cause_intensity = "Low"
    else:
        # Score sentences in THIS scenario only
        scored_c = []
        for s, aff in zip(sents, sent_affects):
            sc = (aff["pos_score"] + aff["neg_score"]) * 2.0 + (2.5 if CAUSE_OR_OBSTACLE_RE.search(s.text) else 0.0) + (1.5 if ACTION_VERB_RE.search(s.text) else 0.0)
            scored_c.append((sc, s, aff))
        scored_c.sort(key=lambda x: x[0], reverse=True)
        cause_sent = scored_c[0][1] if scored_c else (sents[0] if sents else None)
        cause_phrase = _extract_clause_phrase(cause_sent.text, CAUSE_OR_OBSTACLE_RE) if cause_sent else "Insufficient evidence"
        trig_sent = obs_sents[0] if obs_sents else cause_sent
        trigger_phrase = _extract_clause_phrase(trig_sent.text, CAUSE_OR_OBSTACLE_RE) if trig_sent else "Insufficient evidence"
        max_aff = max((a["pos_score"] + a["neg_score"] for a in sent_affects), default=0.0)
        cause_intensity = "Critical" if hve["emotionalIntensity"] == "Severe" else ("High" if max_aff >= 3.0 or hve["emotionalIntensity"] == "High" else "Moderate")

    # 7. Supporting evidence quotes strictly from THIS scenario
    scored_ev: list[tuple[float, SentenceUnit]] = []
    for idx, (s, aff) in enumerate(zip(sents, sent_affects)):
        sc = (aff["pos_score"] + aff["neg_score"]) * 2.0 + (2.2 if REQUEST_ACT_RE.search(s.text) else 0.0) + (1.4 if CAUSE_OR_OBSTACLE_RE.search(s.text) else 0.0)
        if idx == 0 or idx == len(sents) - 1:
            sc += 0.4
        scored_ev.append((sc, s))
    scored_ev.sort(key=lambda x: x[0], reverse=True)
    top_ev_sents = sorted([s for _, s in scored_ev[:3]], key=lambda x: x.start_offset)

    # 8. Structured Evidence Records (all required fields)
    evidence_records: list[dict[str, Any]] = []
    for s in top_ev_sents:
        evidence_records.append(
            _build_evidence_record(
                document_id, scenario.scenario_id, s, primary_domain,
                "supporting_evidence", dominant_emotion,
                "Grounded scenario sentence supporting emotion/intent extraction.",
                emo_cal["calibrated_probability"], model_ver, text,
            ).to_dict()
        )
    for s in intent_ev_sents[:2]:
        evidence_records.append(
            _build_evidence_record(
                document_id, scenario.scenario_id, s, primary_domain,
                "intent", primary_intent,
                "Sentence containing primary request, goal, or action supporting inferred intent.",
                intent_cal["calibrated_probability"], model_ver, text,
            ).to_dict()
        )
    if cause_sent:
        evidence_records.append(
            _build_evidence_record(
                document_id, scenario.scenario_id, cause_sent, primary_domain,
                "emotion_cause", cause_phrase,
                "Sentence containing causal / trigger expression for detected emotion.",
                emo_cal["calibrated_probability"], model_ver, text,
            ).to_dict()
        )
    for hs in hve.get("_evidence_sents", [])[:2]:
        evidence_records.append(
            _build_evidence_record(
                document_id, scenario.scenario_id, hs, primary_domain,
                "hidden_emotion", hve["possibleHiddenEmotion"],
                hve["contradictionAnalysis"],
                hve["calibratedConfidence"], model_ver, text,
            ).to_dict()
        )

    # Verify all evidence records belong to this scenario
    scenario_sid_set = set(scenario.sentence_ids)
    verified_records = [
        rec for rec in evidence_records
        if rec["scenario_id"] == scenario.scenario_id
        and rec["sentence_id"] in scenario_sid_set
        and rec["grounding_status"] == "verified"
    ]
    grounding_score = round(100.0 * len(verified_records) / max(1, len(evidence_records)), 1) if evidence_records else 0.0

    # Warnings for ambiguity / abstention
    warnings: list[str] = []
    if scenario.boundary_ambiguous:
        warnings.extend(scenario.boundary_notes or ["Scenario boundary was ambiguous; adjacent paragraphs were kept together."])
    if dom_info["is_unknown"]:
        warnings.append("Domain evidence is limited; classified as Other / Unknown.")
    if emo_cal["abstain"]:
        warnings.append("Affective evidence is weak or ambiguous; emotion confidence reflects high uncertainty.")
    if not hve["hiddenEvidenceSufficient"]:
        warnings.append("Insufficient behavioral/contrastive evidence to infer a distinct hidden emotion.")

    # Clean internal helper key from hve
    hve_clean = {k: v for k, v in hve.items() if not k.startswith("_")}

    inferred_emotions_list = (
        [
            {
                "emotion": hve_clean["possibleHiddenEmotion"],
                "cues": hve_clean["contextualCues"],
                "sentence_ids": [x["sentence_id"] for x in hve_clean["exactSupportingSentences"]],
                "quotes": hve_clean["hiddenEvidence"],
                "uncertainty": hve_clean["uncertaintyLevel"],
                "alternatives": hve_clean["alternativeInterpretations"],
            }
        ]
        if hve_clean["hiddenEvidenceSufficient"]
        else []
    )

    return {
        "scenario_id": scenario.scenario_id,
        "title": scenario.title,
        "section_ids": scenario.section_ids,
        "sentence_ids": scenario.sentence_ids,
        "page_numbers": scenario.page_numbers,
        "word_count": word_count,
        "text": text,
        "boundary_confidence": scenario.boundary_confidence,
        "boundary_ambiguous": scenario.boundary_ambiguous,
        "domain": primary_domain,
        "legacy_domain": legacy_domain,
        "domains": dom_info["domains"],
        "domain_confidence": dom_info["confidence"],
        "main_events": [s.text for s in (act_sents[:3] or sents[:2])],
        "primary_intent": primary_intent,
        "secondary_intentions": secondary_intentions,
        "immediate_requests": [s.text for s in req_sents[:3]] or ["No explicit request stated"],
        "intermediate_objectives": [s.text for s in act_sents[1:3]] or [s.text for s in act_sents[:1]],
        "actions_taken": [s.text for s in act_sents[:4]],
        "obstacles_and_causes": [s.text for s in obs_sents[:3]],
        "final_desired_outcome": outcomes[-1] if outcomes else (sents[-1].text if sents else primary_intent),
        "explicit_emotions": explicit_emotions,
        "inferred_emotions": inferred_emotions_list,
        "dominant_emotion": dominant_emotion,
        "secondary_emotions": secondary_emotions,
        "mixed_emotions": mixed_emotions,
        "emotional_intensity": cause_intensity,
        "overall_tone": overall_tone,
        "sentiment_split": sentiment_split,
        "emotion_confidence": emo_cal["calibrated_probability"],
        "emotion_calibration": emo_cal,
        "intent_confidence": intent_cal["calibrated_probability"],
        "intent_calibration": intent_cal,
        "emotion_transitions": [t.to_dict() for t in transitions],
        "hidden_vs_expressed": hve_clean,
        "emotion_cause": {
            "detectedEmotion": dominant_emotion,
            "cause": cause_phrase,
            "trigger": trigger_phrase,
            "evidence": f'"{cause_sent.text}"' if cause_sent else "No supporting evidence found",
            "sentence_id": cause_sent.sentence_id if cause_sent else None,
            "intensity": cause_intensity,
            "detailedReasoning": f"{dominant_emotion} in {scenario.scenario_id} is grounded in: {cause_phrase}.",
            "isTraceableToDocument": bool(cause_sent),
            "sentenceBreakdown": [
                {
                    "sentence": s.text,
                    "sentence_id": s.sentence_id,
                    "detectedSignal": (
                        "Emotional expression tied to trigger"
                        if (aff["emotions"] and CAUSE_OR_OBSTACLE_RE.search(s.text))
                        else "Direct emotional expression"
                        if aff["emotions"]
                        else "Causal / obstacle context"
                        if CAUSE_OR_OBSTACLE_RE.search(s.text)
                        else "Contextual narrative statement"
                    ),
                    "emotionLabel": max(aff["emotions"].items(), key=lambda x: x[1])[0] if aff["emotions"] else "Neutral",
                    "isCause": bool(CAUSE_OR_OBSTACLE_RE.search(s.text) or aff["emotions"]),
                    "isTrigger": bool(CAUSE_OR_OBSTACLE_RE.search(s.text)),
                }
                for s, aff in zip(sents[:8], sent_affects[:8])
            ],
        },
        "supporting_sentences": [
            {"sentence_id": s.sentence_id, "section_id": s.section_id, "page": s.page_number, "quote": s.text}
            for s in top_ev_sents
        ],
        "evidence_records": verified_records,
        "grounding_score": grounding_score,
        "warnings": warnings,
    }


def _synthesize_document(
    scenarios_out: list[dict[str, Any]],
    ingested: IngestedDocument,
    structure: DocumentStructure,
) -> dict[str, Any]:
    """Stage E: Synthesize document-level findings across scenarios without erasing scenario diversity."""
    all_domains: list[dict[str, Any]] = []
    seen_dom: set[str] = set()
    for sc in scenarios_out:
        for d in sc["domains"]:
            if d["domain"] not in seen_dom:
                seen_dom.add(d["domain"])
                all_domains.append(d)

    scenario_count = len(scenarios_out)
    if scenario_count == 1:
        sc = scenarios_out[0]
        summary = (
            f"Single-scenario document ({sc['domain']}): {sc['main_events'][0] if sc['main_events'] else sc['title']}. "
            f"Primary intent is {sc['primary_intent']}; dominant expressed emotion is {sc['dominant_emotion']} "
            f"({sc['emotion_confidence']}% calibrated confidence)."
        )
        shared_themes = [sc["domain"], sc["dominant_emotion"]]
        important_diffs = ["Single continuous narrative scenario detected across the document."]
        overall_purpose = sc["primary_intent"]
    else:
        clause_parts = []
        for idx, sc in enumerate(scenarios_out, start=1):
            clause_parts.append(
                f"Scenario {idx} ({sc['domain']}): {sc['primary_intent']} [Emotion: {sc['dominant_emotion']}]"
            )
        summary = f"Multi-scenario document containing {scenario_count} distinct scenarios across {', '.join(d['domain'] for d in all_domains)}. " + "; ".join(clause_parts) + "."
        shared_themes = [
            d["domain"] for d in all_domains
        ]
        important_diffs = [
            f"{sc['scenario_id']} ({sc['title']}): {sc['domain']} — {sc['dominant_emotion']} | Intent: {sc['primary_intent']}"
            for sc in scenarios_out
        ]
        overall_purpose = f"Composite document spanning {scenario_count} scenarios: " + " | ".join(
            sc["primary_intent"] for sc in scenarios_out[:4]
        )

    doc_warnings = list(ingested.warnings)
    if ingested.removed_headers_footers:
        doc_warnings.append(f"Filtered {len(ingested.removed_headers_footers)} repeated header/footer line(s).")
    for sc in scenarios_out:
        for w in sc["warnings"]:
            tagged = f"[{sc['scenario_id']}] {w}"
            if tagged not in doc_warnings:
                doc_warnings.append(tagged)

    return {
        "detected_domains": [d["domain"] for d in all_domains] or ["Other / Unknown"],
        "domain_details": all_domains,
        "scenario_count": scenario_count,
        "whole_document_summary": summary,
        "shared_themes": shared_themes,
        "important_differences": important_diffs,
        "overall_document_purpose": overall_purpose,
        "warnings": doc_warnings,
    }


def _build_response_recommendations(primary_sc: dict[str, Any], scenario_count: int) -> dict[str, Any]:
    emotion = primary_sc["dominant_emotion"]
    intent = primary_sc["primary_intent"]
    cause = primary_sc["emotion_cause"]["cause"]
    intensity = primary_sc["emotional_intensity"]
    is_pos = primary_sc["sentiment_split"]["positive"] > primary_sc["sentiment_split"]["negative"] * 1.4 and not primary_sc["hidden_vs_expressed"]["hasContradiction"]

    if is_pos:
        recs = [
            {"category": "Professional", "title": "Constructive Recognition & Follow-Through", "responseScript": f"Thank you for sharing this update regarding {intent.lower()}. We appreciate the documented progress around {cause.lower()}.", "rationale": "Reinforces positive progress accurately.", "suggestedAction": "Document milestones and confirm next steps.", "tonePill": "Affirming & Forward-Looking"},
            {"category": "Empathetic", "title": "Warm Appreciative Response", "responseScript": f"It is encouraging to see the {emotion.lower()} reflected here, especially regarding {cause.lower()}.", "rationale": "Acknowledges genuine positive sentiment.", "suggestedAction": "Share appreciation with contributors.", "tonePill": "Warm & Supportive"},
            {"category": "Conflict Resolution", "title": "Alignment & Continuity Plan", "responseScript": "Let us maintain the practices that contributed to this outcome and clarify any open follow-up items.", "rationale": "Supports constructive continuity.", "suggestedAction": "Confirm next review milestone.", "tonePill": "Collaborative"},
            {"category": "Escalation", "title": "Stakeholder Visibility", "responseScript": "Share key outcomes with relevant stakeholders for recognition or resource continuity.", "rationale": "Elevates successful outcomes appropriately.", "suggestedAction": "Forward summary to stakeholders.", "tonePill": "Recognition"},
            {"category": "Clarification", "title": "Next-Step Inquiry", "responseScript": "Which follow-up deliverable or support item should we prioritize next?", "rationale": "Invites specific scoping.", "suggestedAction": "Confirm priorities.", "tonePill": "Focused Inquiry"},
        ]
    else:
        recs = [
            {"category": "Professional", "title": "Structured Professional Response", "responseScript": f"We acknowledge receipt of your communication regarding {intent.lower()}. We have logged the details concerning {cause.lower()} for priority review.", "rationale": "Establishes clear accountability.", "suggestedAction": "Assign owner and follow-up timeline.", "tonePill": "Objective & Procedural"},
            {"category": "Empathetic", "title": "Validating Empathetic Response", "responseScript": f"We understand the {emotion.lower()} surrounding {cause.lower()} and take the documented concerns seriously.", "rationale": "Validates emotion without generic boilerplate.", "suggestedAction": "Acknowledge specific impact before procedural steps.", "tonePill": "Empathetic & Reassuring"},
            {"category": "Conflict Resolution", "title": "Evidence-Based Remedy", "responseScript": "We propose reviewing the documented records directly to implement a concrete, verifiable resolution without delay.", "rationale": "Centers on concrete remedy.", "suggestedAction": "Audit records and propose remedy.", "tonePill": "Solution-Oriented"},
            {"category": "Escalation", "title": "Targeted Escalation", "responseScript": f"Given the {intensity.lower()} emotional intensity{' across ' + str(scenario_count) + ' scenarios' if scenario_count > 1 else ''}, route each unresolved item to an appropriate owner.", "rationale": "Ensures appropriate oversight.", "suggestedAction": "Route to designated reviewer.", "tonePill": "Priority Oversight"},
            {"category": "Clarification", "title": "Targeted Clarification", "responseScript": "Please confirm any additional dates, reference IDs, or supporting records needed to finalize resolution.", "rationale": "Gathers missing details cleanly.", "suggestedAction": "Collect targeted verification.", "tonePill": "Targeted Inquiry"},
        ]

    return {
        "situationSummary": {
            "emotion": emotion,
            "intent": intent,
            "emotionalIntensity": intensity,
            "mainCause": cause,
        },
        "recommendations": recs,
    }


def run_hierarchical_analysis(
    ingested: IngestedDocument,
    document_id: str,
    title: str | None = None,
    ml_bridge: Any = None,
    embed_fn: Any = None,
) -> dict[str, Any]:
    """Execute Stages B -> C -> D -> E on an IngestedDocument and return the canonical validated object."""
    structure = detect_document_structure(ingested, document_id=document_id)
    scenarios = segment_scenarios(structure, embed_fn=embed_fn)
    sent_by_id = {s.sentence_id: s for s in structure.sentences}

    scenarios_out = [
        _analyze_single_scenario(
            document_id=document_id,
            scenario=sc,
            sent_by_id=sent_by_id,
            ml_bridge=ml_bridge,
            embed_fn=embed_fn,
        )
        for sc in scenarios
    ]

    synthesis = _synthesize_document(scenarios_out, ingested=ingested, structure=structure)
    primary_sc = scenarios_out[0]
    word_count = len(structure.normalized_text.split())
    doc_hash = f"sha256_{hashlib.sha256(structure.normalized_text.encode('utf-8')).hexdigest()[:16]}"

    # Aggregate document-level trajectory from scenarios (without fabricating fake phases)
    trajectory = []
    for sc in scenarios_out:
        for evt in sc["emotion_transitions"]:
            trajectory.append(
                {
                    "phase": evt["temporal_marker"] or f"{sc['scenario_id']} Step {evt['sequence_index']}",
                    "label": f"{sc['scenario_id']}: {evt['explicit_emotion']}",
                    "scenario_id": sc["scenario_id"],
                    "sentimentScore": evt["sentiment_score"],
                    "dominantEmotion": evt["explicit_emotion"],
                    "inferredEmotion": evt["inferred_emotion"],
                    "intensity": evt["intensity"],
                    "excerpt": evt["supporting_evidence"][0]["quote"][:140] if evt["supporting_evidence"] else "",
                    "supportingSentence": evt["supporting_evidence"][0]["quote"] if evt["supporting_evidence"] else "",
                    "sentenceIds": evt["source_sentence_ids"],
                    "isExplicit": evt["explicit_emotion"] != "Neutral / Descriptive",
                    "causeOrShiftReason": evt["trigger_or_cause"],
                }
            )

    # Aggregate sentiment split weighted by scenario word count
    total_w = max(1, sum(sc["word_count"] for sc in scenarios_out))
    agg_pos = round(sum(sc["sentiment_split"]["positive"] * sc["word_count"] for sc in scenarios_out) / total_w)
    agg_neu = round(sum(sc["sentiment_split"]["neutral"] * sc["word_count"] for sc in scenarios_out) / total_w)
    agg_neg = max(0, 100 - agg_pos - agg_neu)

    all_evidence_records = [rec for sc in scenarios_out for rec in sc["evidence_records"]]
    all_supporting_quotes = [q["quote"] for sc in scenarios_out for q in sc["supporting_sentences"]][:6]
    all_supporting_refs = [q for sc in scenarios_out for q in sc["supporting_sentences"]][:8]

    avg_emo_conf = round(sum(sc["emotion_confidence"] for sc in scenarios_out) / len(scenarios_out), 1)
    avg_int_conf = round(sum(sc["intent_confidence"] for sc in scenarios_out) / len(scenarios_out), 1)
    avg_grounding = round(sum(sc["grounding_score"] for sc in scenarios_out) / len(scenarios_out), 1)

    # Preserve scenario-level differences in top-level emotion/intent labels for multi-scenario docs
    if len(scenarios_out) == 1:
        top_domain = primary_sc["domain"]
        top_emotion = primary_sc["dominant_emotion"]
        top_hidden = primary_sc["hidden_vs_expressed"]["possibleHiddenEmotion"]
        top_intent = primary_sc["primary_intent"]
    else:
        top_domain = "Mixed Domains (" + ", ".join(synthesis["detected_domains"][:3]) + ")"
        top_emotion = " | ".join(f"{sc['scenario_id']}: {sc['dominant_emotion']}" for sc in scenarios_out[:3])
        top_hidden = " | ".join(f"{sc['scenario_id']}: {sc['hidden_vs_expressed']['possibleHiddenEmotion']}" for sc in scenarios_out[:2])
        top_intent = " | ".join(f"{sc['scenario_id']}: {sc['primary_intent']}" for sc in scenarios_out[:2])

    keywords = [
        w
        for w, _ in sorted(
            {
                tok: structure.normalized_text.lower().count(tok)
                for tok in set(re.findall(r"[a-zA-Z]{4,}", structure.normalized_text.lower()))
                if tok not in {"this", "that", "with", "from", "have", "were", "their", "they", "into", "about", "would", "there", "which", "will"}
            }.items(),
            key=lambda x: (-x[1], x[0]),
        )[:20]
    ]

    model_ver = getattr(ml_bridge, "version", PIPELINE_MODEL_VERSION) if ml_bridge else PIPELINE_MODEL_VERSION
    rr = _build_response_recommendations(primary_sc, len(scenarios_out))

    return {
        "id": document_id,
        "document_id": document_id,
        "analysis_id": f"analysis_{document_id}",
        "document_hash": doc_hash,
        "title": title or ingested.filename or structure.normalized_text[:60],
        "fileName": ingested.filename,
        "fileType": ingested.file_type,
        "pageCount": ingested.page_count,
        "wordCount": word_count,
        "originalText": structure.normalized_text,
        "modelVersion": model_ver,
        # Hierarchical structure
        "sections": [
            {
                "section_id": s.section_id,
                "title": s.title,
                "page_start": s.page_start,
                "page_end": s.page_end,
                "sentence_count": len(s.sentence_ids),
            }
            for s in structure.sections
        ],
        "scenarios": scenarios_out,
        "synthesis": synthesis,
        # Document-level summary & backward-compatible UI fields
        "domain": top_domain,
        "detected_domain": top_domain,
        "detected_domains": synthesis["detected_domains"],
        "scenario_count": synthesis["scenario_count"],
        "detectedEmotion": top_emotion,
        "dominant_emotion": top_emotion,
        "explicit_emotions": [e for sc in scenarios_out for e in sc["explicit_emotions"]],
        "inferred_emotions": [e for sc in scenarios_out for e in sc["inferred_emotions"]],
        "secondary_emotions": primary_sc["secondary_emotions"],
        "mixedEmotions": primary_sc["mixed_emotions"],
        "mixed_emotions": primary_sc["mixed_emotions"],
        "emotionConfidence": avg_emo_conf,
        "emotion_confidence": avg_emo_conf,
        "hiddenEmotion": top_hidden,
        "hidden_emotion": top_hidden,
        "hiddenEmotionReasoning": primary_sc["hidden_vs_expressed"]["contradictionAnalysis"],
        "overallTone": primary_sc["overall_tone"],
        "overall_tone": primary_sc["overall_tone"],
        "overallToneDesc": f"Analyzed {synthesis['scenario_count']} scenario(s) across {', '.join(synthesis['detected_domains'])}.",
        "sentimentSplit": {"positive": agg_pos, "neutral": agg_neu, "negative": agg_neg},
        "detectedIntent": top_intent,
        "global_intent": top_intent,
        "intentConfidence": avg_int_conf,
        "intent_confidence": avg_int_conf,
        "intentDecomposition": {
            "globalIntent": primary_sc["primary_intent"],
            "secondaryIntentions": primary_sc["secondary_intentions"],
            "intermediateObjectives": primary_sc["intermediate_objectives"] or ["Scenario progression milestones"],
            "immediateRequests": primary_sc["immediate_requests"],
            "supportingActions": primary_sc["actions_taken"] or ["Narrative statement"],
            "finalDesiredOutcome": primary_sc["final_desired_outcome"],
        },
        "contextualFlowAnalysis": synthesis["whole_document_summary"],
        "shortSummary": synthesis["whole_document_summary"],
        "keySupportingSentences": all_supporting_quotes,
        "supportingEvidenceRefs": all_supporting_refs,
        "evidenceRecords": all_evidence_records,
        "trajectory": trajectory,
        "emotion_trajectory": trajectory,
        "hiddenVsExpressed": primary_sc["hidden_vs_expressed"],
        "emotionCause": primary_sc["emotion_cause"],
        "responseRecommendations": rr,
        "confidenceCalibration": {
            "emotionRawScore": primary_sc["emotion_calibration"]["raw_score"],
            "emotionCalibratedProb": avg_emo_conf,
            "intentRawScore": primary_sc["intent_calibration"]["raw_score"],
            "intentCalibratedProb": avg_int_conf,
            "uncertaintyLevel": primary_sc["emotion_calibration"]["uncertainty_level"],
            "calibrationNotes": synthesis["warnings"] or ["Calibrated probability grounded in scenario evidence."],
        },
        "warnings": synthesis["warnings"],
        "keywords": keywords,
        "chunks": sum(len(sc_obj.chunks) for sc_obj in scenarios),
        "grounding_score": avg_grounding,
        "validation_status": "passed" if avg_grounding >= 70 else "repaired",
        "validation_notes": synthesis["warnings"],
        "analysisMethod": f"Hierarchical scenario-aware pipeline ({model_ver})",
    }
