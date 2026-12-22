"""Stage B: Document Structure Detection and Safe Sentence Indexing."""
from __future__ import annotations

import re
from dataclasses import dataclass

from .models import IngestedDocument, ParagraphUnit, SectionUnit, SentenceUnit

ABBREV_PATTERN = re.compile(
    r"\b(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr|Rev|Hon|Pres|Gov|Gen|Col|Lt|Sgt|Capt|St|vs|etc|eg|ie|e\.g|i\.e|Fig|Sec|No|Inc|Ltd|Corp|Co|Dept|Est|Approx|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|U\.S|U\.K)\.$",
    re.I,
)

HEADER_META_RE = re.compile(
    r"^(date|record ref|subject|to|from|cc|applicant|intended degree|institution|gpa|prepared by|memorandum to|payload ref|via|case id|ticket #?|patient id|order #?)\s*:",
    re.I,
)

EXPLICIT_SCENARIO_HEADER_RE = re.compile(
    r"^(?:#{1,4}\s*)?(?:scenario|case|incident|story|narrative|vignette|section|part|entry|patient|ticket|complaint|dispute|document|exhibit)\s*(?:#?\d+|[A-Z]\b|[IVX]+\b)?\s*[:\-\u2014]?",
    re.I,
)

DIVIDER_RE = re.compile(r"^[\-\=\*_]{3,}\s*$")

SPEAKER_RE = re.compile(
    r"^([A-Z][A-Za-z0-9 .'\-]{1,35}):\s+(.+)$"
)

CHRONO_RE = re.compile(
    r"\b("
    r"(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?"
    r"|(?:in|by|during|since|from|until)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|\d{4})"
    r"|(?:on|last)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+(?:morning|afternoon|evening))?"
    r"|(?:over\s+the\s+(?:past|last|next)|for\s+(?:nearly|the\s+past)|within|after|before)\s+(?:\w+\s+){0,3}(?:days?|weeks?|months?|years?|hours?|minutes?|weekends?|saturdays?|quarters?)"
    r"|(?:\d+\s+(?:days?|weeks?|months?|years?|hours?)\s+(?:ago|later|earlier))"
    r"|(?:phase\s+\d+|day\s+\d+|week\s+\d+|step\s+\d+|first|initially|subsequently|meanwhile|eventually|finally|looking\s+back|before\s+leaving|on\s+my\s+first\s+day|over\s+time)"
    r")\b",
    re.I,
)


@dataclass
class DocumentStructure:
    document_id: str
    normalized_text: str
    sections: list[SectionUnit]
    paragraphs: list[ParagraphUnit]
    sentences: list[SentenceUnit]


def is_likely_heading(line: str, explicitly_marked: bool = False) -> bool:
    stripped = line.strip()
    if not stripped:
        return False
    if explicitly_marked:
        return True
    if DIVIDER_RE.match(stripped):
        return True
    if stripped.startswith("#"):
        return True
    if HEADER_META_RE.match(stripped):
        return False
    words = stripped.split()
    if len(words) > 14 or len(stripped) > 110:
        return False
    if re.search(r'[.!?]["\']?$', stripped):
        return False
    if EXPLICIT_SCENARIO_HEADER_RE.match(stripped) and len(words) <= 12:
        return True
    # All-caps short title or Title-Case standalone line
    alpha_chars = [c for c in stripped if c.isalpha()]
    if alpha_chars and sum(c.isupper() for c in alpha_chars) / len(alpha_chars) > 0.75 and len(words) <= 10:
        return True
    if len(words) <= 10 and not stripped.endswith((",", ";")):
        title_words = sum(1 for w in words if w[:1].isupper() or w.lower() in {"of", "the", "and", "in", "for", "to", "a", "an", "by", "on", "with", "vs", "&", "-"})
        if title_words >= max(2, int(len(words) * 0.7)):
            return True
    return False


def split_sentences_safe(text: str) -> list[str]:
    """Split text into sentences without variable-width lookbehind regexes."""
    if not text or not text.strip():
        return []
    collapsed = re.sub(r"\s+", " ", text).strip()
    tokens = collapsed.split(" ")
    sentences: list[str] = []
    current: list[str] = []

    for idx, tok in enumerate(tokens):
        current.append(tok)
        # Check sentence-ending punctuation optionally followed by closing quote/bracket
        if not re.search(r'[.!?]["\'\)\]]*$', tok):
            continue
        # Strip trailing quotes/parens for abbreviation check
        core = tok.rstrip('"\')]')
        if ABBREV_PATTERN.search(core):
            continue
        # Single-letter initial like "J." or "B.S."
        if re.match(r"^(?:[A-Za-z]\.){1,4}$", core):
            continue
        # Decimal or numbered list token like "3." at start of item
        if re.match(r"^\d+\.$", core) and len(current) == 1:
            continue
        # Next token should generally start uppercase, digit, or quote
        if idx + 1 < len(tokens):
            nxt = tokens[idx + 1].lstrip('"\'([')
            if nxt and not (nxt[0].isupper() or nxt[0].isdigit()):
                continue
        sent = " ".join(current).strip()
        if sent:
            sentences.append(sent)
        current = []

    if current:
        rem = " ".join(current).strip()
        if rem:
            sentences.append(rem)
    return sentences


def _find_offset(haystack: str, needle: str, cursor: int) -> tuple[int, int]:
    idx = haystack.find(needle, cursor)
    if idx != -1:
        return idx, idx + len(needle)
    # Fallback whitespace-flexible search from cursor
    escaped = r"\s+".join(re.escape(part) for part in needle.split())
    if escaped:
        m = re.search(escaped, haystack[cursor:])
        if m:
            return cursor + m.start(), cursor + m.end()
        m_any = re.search(escaped, haystack)
        if m_any:
            return m_any.start(), m_any.end()
    return cursor, min(len(haystack), cursor + len(needle))


def detect_document_structure(doc: IngestedDocument, document_id: str) -> DocumentStructure:
    """Detect headings, sections, speakers, chronological cues, and stable IDs/offsets."""
    # Expand blocks into logical paragraphs while separating single-line title/meta headers
    logical_blocks: list[tuple[int, str, bool, bool]] = []  # (page, text, is_heading, is_table)
    for blk in doc.blocks:
        if blk.is_table or blk.is_heading:
            logical_blocks.append((blk.page_number, blk.text, blk.is_heading, blk.is_table))
            continue
        lines = [ln.strip() for ln in blk.text.splitlines() if ln.strip()]
        if len(lines) <= 1:
            if lines:
                logical_blocks.append((blk.page_number, lines[0], is_likely_heading(lines[0]), False))
            continue

        body_acc: list[str] = []
        for ln_idx, ln in enumerate(lines):
            if DIVIDER_RE.match(ln):
                if body_acc:
                    logical_blocks.append((blk.page_number, " ".join(body_acc), False, False))
                    body_acc = []
                logical_blocks.append((blk.page_number, ln, True, False))
                continue
            if HEADER_META_RE.match(ln):
                if body_acc:
                    logical_blocks.append((blk.page_number, " ".join(body_acc), False, False))
                    body_acc = []
                logical_blocks.append((blk.page_number, ln, False, False))
                continue
            if is_likely_heading(ln):
                if body_acc:
                    logical_blocks.append((blk.page_number, " ".join(body_acc), False, False))
                    body_acc = []
                logical_blocks.append((blk.page_number, ln, True, False))
                continue
            # Check if line starts with speaker label ("Patient: ...", "Dr. Lee: ...")
            if ln_idx > 0 and SPEAKER_RE.match(ln) and not HEADER_META_RE.match(ln):
                if body_acc:
                    logical_blocks.append((blk.page_number, " ".join(body_acc), False, False))
                    body_acc = []
            body_acc.append(ln)
        if body_acc:
            logical_blocks.append((blk.page_number, " ".join(body_acc), False, False))

    canonical_text = "\n\n".join(text for _, text, _, _ in logical_blocks if not DIVIDER_RE.match(text))
    sections: list[SectionUnit] = []
    paragraphs: list[ParagraphUnit] = []
    sentences: list[SentenceUnit] = []

    current_section = SectionUnit(
        section_id="sec_001",
        title="Document Opening",
        page_start=logical_blocks[0][0] if logical_blocks else 1,
        page_end=logical_blocks[0][0] if logical_blocks else 1,
    )
    sections.append(current_section)

    cursor = 0
    para_counter = 0
    sent_counter = 0

    for page_num, block_text, is_heading, is_table in logical_blocks:
        if DIVIDER_RE.match(block_text):
            sec_num = len(sections) + 1
            current_section = SectionUnit(
                section_id=f"sec_{sec_num:03d}",
                title=f"Section {sec_num}",
                page_start=page_num,
                page_end=page_num,
            )
            sections.append(current_section)
            continue

        if is_heading and (current_section.paragraph_ids or current_section.title != "Document Opening"):
            sec_num = len(sections) + 1
            current_section = SectionUnit(
                section_id=f"sec_{sec_num:03d}",
                title=block_text.lstrip("#").strip()[:120],
                page_start=page_num,
                page_end=page_num,
            )
            sections.append(current_section)
        elif is_heading:
            current_section.title = block_text.lstrip("#").strip()[:120]

        current_section.page_end = max(current_section.page_end, page_num)
        para_counter += 1
        para_id = f"para_{para_counter:04d}"
        p_start, p_end = _find_offset(canonical_text, block_text, cursor)
        cursor = max(cursor, p_end)

        speaker: str | None = None
        if not is_heading and not is_table and not HEADER_META_RE.match(block_text):
            sp_match = SPEAKER_RE.match(block_text)
            if sp_match and len(sp_match.group(1).split()) <= 4:
                speaker = sp_match.group(1).strip()

        para_unit = ParagraphUnit(
            paragraph_id=para_id,
            section_id=current_section.section_id,
            page_number=page_num,
            text=block_text,
            start_offset=p_start,
            end_offset=p_end,
            is_heading=is_heading,
            is_table=is_table,
            speaker=speaker,
        )
        paragraphs.append(para_unit)
        current_section.paragraph_ids.append(para_id)

        # Skip indexing standalone metadata lines or pure dividers as narrative sentences unless document has very few sentences
        if is_heading:
            continue

        if is_table:
            sent_texts = [ln.strip() for ln in block_text.splitlines() if len(ln.strip()) > 3]
        else:
            sent_texts = split_sentences_safe(block_text)

        sent_cursor = p_start
        for s_txt in sent_texts:
            if len(s_txt.strip()) <= 3:
                continue
            sent_counter += 1
            sent_id = f"sent_{sent_counter:05d}"
            s_start, s_end = _find_offset(canonical_text, s_txt, sent_cursor)
            sent_cursor = max(sent_cursor, s_end)
            chrono_match = CHRONO_RE.search(s_txt)
            sent_unit = SentenceUnit(
                sentence_id=sent_id,
                paragraph_id=para_id,
                section_id=current_section.section_id,
                page_number=page_num,
                text=s_txt,
                start_offset=s_start,
                end_offset=s_end,
                speaker=speaker,
                chronological_marker=chrono_match.group(1) if chrono_match else None,
                is_heading=False,
            )
            sentences.append(sent_unit)
            para_unit.sentence_ids.append(sent_id)
            current_section.sentence_ids.append(sent_id)

    # Remove empty leading placeholder section if another section immediately followed
    sections = [s for s in sections if s.paragraph_ids]
    if not sections:
        sections = [SectionUnit(section_id="sec_001", title="Document", page_start=1, page_end=1)]

    # Fallback if all lines were classified as headings/metadata (very short text)
    if not sentences and canonical_text.strip():
        sent_counter += 1
        s_txt = canonical_text.strip()
        sentences.append(
            SentenceUnit(
                sentence_id=f"sent_{sent_counter:05d}",
                paragraph_id=paragraphs[0].paragraph_id if paragraphs else "para_0001",
                section_id=sections[0].section_id,
                page_number=1,
                text=s_txt,
                start_offset=0,
                end_offset=len(s_txt),
            )
        )
        if paragraphs:
            paragraphs[0].sentence_ids.append(f"sent_{sent_counter:05d}")
        sections[0].sentence_ids.append(f"sent_{sent_counter:05d}")

    return DocumentStructure(
        document_id=document_id,
        normalized_text=canonical_text,
        sections=sections,
        paragraphs=paragraphs,
        sentences=sentences,
    )
