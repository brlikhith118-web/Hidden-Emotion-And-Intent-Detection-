"""Stage C: Scenario Segmentation & Overlapping Long-Context Chunking."""
from __future__ import annotations

import re
from typing import Callable

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from .models import ParagraphUnit, ScenarioSegment, SentenceUnit
from .structure import DocumentStructure, EXPLICIT_SCENARIO_HEADER_RE, HEADER_META_RE

DISCOURSE_CONTINUATION_RE = re.compile(
    r"^(?:however|furthermore|moreover|in addition|additionally|meanwhile|subsequently|consequently|therefore|nevertheless|nonetheless|following\s+that|following\s+this|despite\s+(?:this|that|multiple|several)|after\s+(?:this|that|several)|later|by\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|then)|in\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)|during\s+(?:this|that|january|february|march|april|may|june|july|august|september|october|november|december)|while\s+(?:maintaining|working|your|the)|before\s+leaving|looking\s+back|over\s+time|seeing\s+(?:families|dozens|children)|awarding\s+this|this\s+(?:repeated|pattern|unilateral|communication|project|issue)|these\s+(?:symptoms|changes|measures)|our\s+(?:biggest|teams|volunteers|facilities)|according\s+to\s+my)\b",
    re.I,
)

NEW_CASE_HEADER_RE = re.compile(
    r"^(?:scenario|case|incident|story|narrative|vignette|entry|ticket|complaint|dispute|exhibit|part|patient|claim|memo|memorandum|application)\s*(?:#?\d+|[A-Z]\b|[IVX]+\b)?\s*[:\-\u2014]?",
    re.I,
)

STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "have", "has", "had",
    "was", "were", "are", "is", "be", "been", "being", "their", "they", "them",
    "into", "about", "would", "could", "should", "there", "which", "will",
    "when", "where", "while", "what", "who", "whom", "than", "then", "also",
    "very", "just", "over", "after", "before", "during", "through", "our", "your",
}


def _content_tokens(text: str) -> set[str]:
    return {
        tok
        for tok in re.findall(r"[a-zA-Z]{3,}", text.lower())
        if tok not in STOPWORDS
    }


def _compute_paragraph_embeddings(texts: list[str], embed_fn: Callable[[list[str]], np.ndarray] | None = None) -> np.ndarray:
    if embed_fn is not None:
        try:
            vecs = embed_fn(texts)
            if vecs is not None and len(vecs) == len(texts):
                return vecs
        except Exception:
            pass
    # Fallback: TF-IDF combining word unigrams/bigrams and char_wb 3-5 grams for domain-independent lexical+morphological similarity
    word_vec = TfidfVectorizer(ngram_range=(1, 2), min_df=1, stop_words="english")
    char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=1)
    try:
        w = word_vec.fit_transform(texts).toarray()
    except ValueError:
        w = np.zeros((len(texts), 1), dtype=float)
    try:
        c = char_vec.fit_transform(texts).toarray()
    except ValueError:
        c = np.zeros((len(texts), 1), dtype=float)
    combined = np.hstack([w * 0.7, c * 0.3])
    norms = np.linalg.norm(combined, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return combined / norms


def chunk_scenario_sentences(
    sentences: list[SentenceUnit],
    max_words: int = 220,
    overlap_sentences: int = 2,
) -> list[dict]:
    """Create overlapping sentence-aligned chunks without duplicating sentence IDs across evidence."""
    if not sentences:
        return []
    total_words = sum(len(s.text.split()) for s in sentences)
    if total_words <= max_words:
        return [
            {
                "chunk_index": 0,
                "sentence_ids": [s.sentence_id for s in sentences],
                "primary_sentence_ids": [s.sentence_id for s in sentences],
                "text": " ".join(s.text for s in sentences),
                "word_count": total_words,
            }
        ]

    chunks: list[dict] = []
    start = 0
    chunk_idx = 0
    seen_primary: set[str] = set()

    while start < len(sentences):
        word_acc = 0
        end = start
        while end < len(sentences):
            w = len(sentences[end].text.split())
            if end > start and word_acc + w > max_words:
                break
            word_acc += w
            end += 1

        window = sentences[start:end]
        primary_ids = [s.sentence_id for s in window if s.sentence_id not in seen_primary]
        seen_primary.update(primary_ids)
        chunks.append(
            {
                "chunk_index": chunk_idx,
                "sentence_ids": [s.sentence_id for s in window],
                "primary_sentence_ids": primary_ids,
                "text": " ".join(s.text for s in window),
                "word_count": word_acc,
            }
        )
        chunk_idx += 1
        if end >= len(sentences):
            break
        start = max(start + 1, end - overlap_sentences)

    return chunks


def segment_scenarios(
    structure: DocumentStructure,
    embed_fn: Callable[[list[str]], np.ndarray] | None = None,
) -> list[ScenarioSegment]:
    """Segment document into independent scenarios using structural, discourse, and semantic cues."""
    # Group non-heading paragraphs alongside any immediately preceding section heading / metadata block
    sent_by_id = {s.sentence_id: s for s in structure.sentences}
    sec_by_id = {s.section_id: s for s in structure.sections}

    # Build unit blocks: merge metadata lines ("To:", "From:", "Date:", "Applicant:", "Record Ref:") with the narrative paragraph they introduce
    units: list[dict] = []
    pending_meta: list[ParagraphUnit] = []
    pending_heading: str | None = None
    last_section_id: str | None = None

    for para in structure.paragraphs:
        if para.section_id != last_section_id:
            sec = sec_by_id.get(para.section_id)
            if sec and sec.title not in {"Document Opening", "Document"} and not sec.title.startswith("Section "):
                pending_heading = sec.title
            elif para.section_id != "sec_001":
                # Explicit divider created a new section
                pending_heading = sec.title if sec else pending_heading
            last_section_id = para.section_id

        if para.is_heading:
            pending_heading = para.text.lstrip("#").strip()
            continue

        if HEADER_META_RE.match(para.text):
            pending_meta.append(para)
            continue

        # Salutation like "Dear Scholarship Selection Committee," stays attached as intro to the following paragraph
        if re.match(r"^(dear|hello|hi|to whom it may concern)\b", para.text, re.I) and len(para.text.split()) <= 10:
            pending_meta.append(para)
            continue

        combined_paras = pending_meta + [para]
        combined_sent_ids: list[str] = []
        for cp in combined_paras:
            combined_sent_ids.extend(cp.sentence_ids)

        units.append(
            {
                "section_id": para.section_id,
                "heading": pending_heading,
                "has_explicit_header": bool(
                    pending_heading
                    and (
                        NEW_CASE_HEADER_RE.match(pending_heading)
                        or EXPLICIT_SCENARIO_HEADER_RE.match(pending_heading)
                        or pending_heading.startswith("Section ")
                    )
                ) or len(pending_meta) >= 2,
                "has_meta_block": len(pending_meta) >= 1,
                "paragraphs": combined_paras,
                "sentence_ids": combined_sent_ids,
                "text": " ".join(cp.text for cp in combined_paras),
                "raw_body_text": para.text,
                "page_numbers": sorted({cp.page_number for cp in combined_paras}),
            }
        )
        pending_meta = []
        pending_heading = None

    if pending_meta and units:
        units[-1]["paragraphs"].extend(pending_meta)
        for cp in pending_meta:
            units[-1]["sentence_ids"].extend(cp.sentence_ids)
        units[-1]["text"] += " " + " ".join(cp.text for cp in pending_meta)

    if not units:
        # Degenerate ultra-short document
        all_sids = [s.sentence_id for s in structure.sentences]
        return [
            ScenarioSegment(
                scenario_id="scen_001",
                title=structure.sections[0].title if structure.sections else "Scenario 1",
                section_ids=[s.section_id for s in structure.sections],
                paragraph_ids=[p.paragraph_id for p in structure.paragraphs],
                sentence_ids=all_sids,
                page_numbers=sorted({s.page_number for s in structure.sentences}) or [1],
                text=structure.normalized_text,
                boundary_confidence=1.0,
                boundary_ambiguous=False,
                chunks=chunk_scenario_sentences(structure.sentences),
            )
        ]

    if len(units) == 1:
        u = units[0]
        scen_sents = [sent_by_id[sid] for sid in u["sentence_ids"] if sid in sent_by_id]
        return [
            ScenarioSegment(
                scenario_id="scen_001",
                title=u["heading"] or "Scenario 1",
                section_ids=[u["section_id"]],
                paragraph_ids=[p.paragraph_id for p in u["paragraphs"]],
                sentence_ids=u["sentence_ids"],
                page_numbers=u["page_numbers"],
                text=u["text"],
                boundary_confidence=0.98,
                boundary_ambiguous=False,
                chunks=chunk_scenario_sentences(scen_sents),
            )
        ]

    # Compute embeddings across all units to measure adjacent semantic continuity
    embeddings = _compute_paragraph_embeddings([u["raw_body_text"] for u in units], embed_fn=embed_fn)

    grouped_indices: list[list[int]] = [[0]]
    boundary_meta: list[dict] = []

    for i in range(1, len(units)):
        prev_u = units[i - 1]
        curr_u = units[i]
        sim = float(np.dot(embeddings[i - 1], embeddings[i]))

        prev_tokens = _content_tokens(prev_u["raw_body_text"])
        curr_tokens = _content_tokens(curr_u["raw_body_text"])
        jaccard = len(prev_tokens & curr_tokens) / max(1, len(prev_tokens | curr_tokens))

        # Check discourse continuation & same-narrative continuity signals
        starts_with_discourse = bool(DISCOURSE_CONTINUATION_RE.match(curr_u["raw_body_text"].strip()))
        # Also check if current unit starts with an explicit new heading or memo metadata block
        explicit_split = curr_u["has_explicit_header"] or (curr_u["has_meta_block"] and curr_u["section_id"] != prev_u["section_id"])
        # Or if a new title heading sits between two paragraphs with very low semantic continuity
        heading_shift = bool(curr_u["heading"]) and sim < 0.16 and not starts_with_discourse

        # Check first-person/collective POV continuity across paragraphs (same narrator)
        prev_pov = bool(re.search(r"\b(i|my|me|we|our|us)\b", prev_u["raw_body_text"], re.I))
        curr_pov = bool(re.search(r"\b(i|my|me|we|our|us)\b", curr_u["raw_body_text"], re.I))
        same_pov = prev_pov and curr_pov

        # Combined semantic continuity score
        continuity = 0.72 * sim + 0.28 * jaccard + (0.18 if starts_with_discourse else 0.0)

        should_split = False
        ambiguous = False
        note = ""
        conf = 0.9

        if explicit_split:
            should_split = True
            conf = 0.95
            note = f"Explicit structural boundary detected ('{curr_u['heading'] or 'new metadata header'}')."
        elif heading_shift:
            should_split = True
            conf = 0.88
            note = f"Section heading shift ('{curr_u['heading']}') with low topical overlap (sim={sim:.2f})."
        elif starts_with_discourse:
            should_split = False
            conf = 0.92
        elif continuity < 0.035 and not same_pov and len(prev_tokens) >= 8 and len(curr_tokens) >= 8:
            # Sharp topic & entity discontinuity across different narrators/subjects
            should_split = True
            conf = 0.80
            note = f"Sharp semantic and lexical topic shift detected between adjacent blocks (continuity={continuity:.2f})."
        elif continuity < 0.02 and len(prev_tokens) >= 12 and len(curr_tokens) >= 12:
            # Zero lexical/semantic overlap across substantial paragraphs
            should_split = True
            conf = 0.74
            note = f"Zero topical overlap between substantial paragraphs (continuity={continuity:.2f})."
        elif 0.035 <= continuity < 0.085 and not same_pov and len(prev_tokens) >= 8 and len(curr_tokens) >= 8 and not curr_u["heading"]:
            # Ambiguous boundary: keep together by default to avoid fragmenting single narratives, but expose uncertainty
            should_split = False
            ambiguous = True
            conf = 0.56
            note = f"Moderate semantic shift between paragraphs (continuity={continuity:.2f}); kept merged with boundary uncertainty flagged."
        else:
            should_split = False
            conf = min(0.96, 0.70 + continuity)

        if should_split:
            grouped_indices.append([i])
            boundary_meta.append({"ambiguous": ambiguous, "confidence": conf, "note": note})
        else:
            grouped_indices[-1].append(i)
            if ambiguous:
                boundary_meta.append({"ambiguous": True, "confidence": conf, "note": note})

    scenarios: list[ScenarioSegment] = []
    for s_idx, idx_list in enumerate(grouped_indices, start=1):
        scen_id = f"scen_{s_idx:03d}"
        sec_ids = list(dict.fromkeys(units[k]["section_id"] for k in idx_list))
        para_ids = [p.paragraph_id for k in idx_list for p in units[k]["paragraphs"]]
        sent_ids = [sid for k in idx_list for sid in units[k]["sentence_ids"]]
        page_nums = sorted({pg for k in idx_list for pg in units[k]["page_numbers"]})
        text_joined = "\n\n".join(units[k]["text"] for k in idx_list)
        first_heading = next((units[k]["heading"] for k in idx_list if units[k]["heading"]), None)
        title = first_heading or f"Scenario {s_idx}"

        scen_sents = [sent_by_id[sid] for sid in sent_ids if sid in sent_by_id]
        notes = [m["note"] for m in boundary_meta if m.get("note")] if s_idx == 1 else []
        # Attach relevant boundary uncertainty note if this scenario spans an ambiguous merge
        ambig_flag = any(
            m["ambiguous"] for m in boundary_meta
        ) if len(grouped_indices) == 1 else False
        b_conf = 0.94 if not ambig_flag else 0.58

        scenarios.append(
            ScenarioSegment(
                scenario_id=scen_id,
                title=title,
                section_ids=sec_ids,
                paragraph_ids=para_ids,
                sentence_ids=sent_ids,
                page_numbers=page_nums,
                text=text_joined,
                boundary_confidence=round(b_conf, 2),
                boundary_ambiguous=ambig_flag,
                boundary_notes=[m["note"] for m in boundary_meta if m.get("note") and m.get("ambiguous")] if ambig_flag else [],
                chunks=chunk_scenario_sentences(scen_sents),
            )
        )

    return scenarios
