"""Stage A: Robust Document Ingestion for PDF, DOCX, TXT, and Markdown."""
from __future__ import annotations

import io
import re
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path

from .models import IngestedBlock, IngestedDocument


class DocumentIngestionError(Exception):
    """Raised when a document is empty, malformed, encrypted, or unsupported."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".doc", ".txt", ".md"}

LIGATURE_MAP = {
    "\ufb00": "ff",
    "\ufb01": "fi",
    "\ufb02": "fl",
    "\ufb03": "ffi",
    "\ufb04": "ffl",
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u00a0": " ",
}


def clean_ocr_and_unicode(text: str) -> str:
    """Normalize unicode, ligatures, hyphenated line breaks, and control chars."""
    if not text:
        return ""
    for src, dst in LIGATURE_MAP.items():
        text = text.replace(src, dst)
    text = unicodedata.normalize("NFKC", text)
    # Remove non-printable control characters except newline and tab
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)
    # Join words split by end-of-line hyphenation (e.g., "diag-\nnostic" -> "diagnostic")
    text = re.sub(r"([A-Za-z]{2,})-\s*\r?\n\s*([a-z]{2,})", r"\1\2", text)
    # Collapse excessive spaces/tabs on a line while preserving line breaks
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    # Collapse >2 consecutive blank lines
    collapsed: list[str] = []
    blank_run = 0
    for ln in lines:
        if not ln:
            blank_run += 1
            if blank_run <= 1:
                collapsed.append("")
        else:
            blank_run = 0
            collapsed.append(ln)
    return "\n".join(collapsed).strip()


def _detect_repeated_headers_footers(pages_lines: list[list[str]]) -> set[str]:
    """Identify repeated header/footer lines across multiple pages."""
    if len(pages_lines) < 3:
        return set()
    edge_counts: Counter[str] = Counter()
    for lines in pages_lines:
        non_empty = [ln.strip() for ln in lines if ln.strip()]
        if not non_empty:
            continue
        candidates = set()
        for ln in non_empty[:2] + non_empty[-2:]:
            # Ignore pure page numbers only after matching, or match normalized digit-masked form
            if len(ln) <= 90:
                candidates.add(ln)
        for c in candidates:
            edge_counts[c] += 1
    threshold = max(3, int(len(pages_lines) * 0.6))
    repeated = {line for line, count in edge_counts.items() if count >= threshold}
    return repeated


def _is_page_number_line(line: str) -> bool:
    return bool(re.match(r"^(page\s+\d+(\s+of\s+\d+)?|\d+\s*/\s*\d+|\-\s*\d+\s*\-)$", line.strip(), re.I))


def _deduplicate_blocks(blocks: list[IngestedBlock]) -> tuple[list[IngestedBlock], list[str]]:
    """Remove accidental consecutive duplicate blocks (e.g. repeated PDF stream artifacts)."""
    deduped: list[IngestedBlock] = []
    warnings: list[str] = []
    prev_norm = ""
    dup_count = 0
    for blk in blocks:
        norm = re.sub(r"\s+", " ", blk.text).strip().lower()
        if not norm:
            continue
        if norm == prev_norm and len(norm) > 25:
            dup_count += 1
            continue
        deduped.append(blk)
        prev_norm = norm
    if dup_count > 0:
        warnings.append(f"Removed {dup_count} duplicated text block(s) during normalization.")
    return deduped, warnings


def ingest_bytes(content: bytes, filename: str, max_bytes: int = 10 * 1024 * 1024) -> IngestedDocument:
    """Ingest uploaded PDF, DOCX, DOC, TXT, or Markdown bytes into structured blocks."""
    if not content or len(content) == 0:
        raise DocumentIngestionError(422, "Uploaded file is empty.")
    if len(content) > max_bytes:
        raise DocumentIngestionError(413, "Maximum upload size is 10 MB.")

    suffix = Path(filename or "document.txt").suffix.lower()
    if suffix not in SUPPORTED_EXTENSIONS:
        raise DocumentIngestionError(415, "Unsupported file format. Upload a PDF, DOCX, DOC, TXT, or Markdown file.")

    blocks: list[IngestedBlock] = []
    warnings: list[str] = []
    removed_hf: list[str] = []
    page_count = 1
    raw_pages: list[str] = []

    if suffix == ".pdf":
        from pypdf import PdfReader

        try:
            reader = PdfReader(io.BytesIO(content))
        except Exception as exc:
            raise DocumentIngestionError(422, f"Malformed or unreadable PDF file: {exc}") from exc

        if getattr(reader, "is_encrypted", False):
            try:
                decrypted = reader.decrypt("")
                if decrypted == 0:
                    raise DocumentIngestionError(422, "PDF is password-protected or encrypted and cannot be analyzed.")
            except DocumentIngestionError:
                raise
            except Exception as exc:
                raise DocumentIngestionError(422, "PDF is encrypted and could not be unlocked.") from exc

        page_count = len(reader.pages)
        if page_count == 0:
            raise DocumentIngestionError(422, "PDF contains zero pages.")

        pages_lines: list[list[str]] = []
        for idx, page in enumerate(reader.pages, start=1):
            try:
                txt = page.extract_text() or ""
            except Exception:
                txt = ""
            cleaned = clean_ocr_and_unicode(txt)
            raw_pages.append(cleaned)
            pages_lines.append(cleaned.splitlines())

        repeated = _detect_repeated_headers_footers(pages_lines)
        removed_hf = sorted(repeated)

        for page_idx, lines in enumerate(pages_lines, start=1):
            kept: list[str] = []
            for ln in lines:
                stripped = ln.strip()
                if stripped in repeated or _is_page_number_line(stripped):
                    continue
                kept.append(ln)
            page_text = "\n".join(kept).strip()
            if not page_text:
                continue
            for para in re.split(r"\n\s*\n", page_text):
                para_clean = para.strip()
                if para_clean:
                    blocks.append(IngestedBlock(page_number=page_idx, text=para_clean))

        if not blocks:
            raise DocumentIngestionError(
                422,
                "No extractable text found in PDF. If this is a scanned image PDF without OCR text, run OCR first."
            )

    elif suffix in {".docx", ".doc"}:
        if suffix == ".doc" and not content.startswith(b"PK"):
            # Legacy binary .doc fallback check: allow plain text if misnamed, otherwise reject clearly
            decoded = content.decode("utf-8", errors="ignore")
            printable_ratio = sum(ch.isprintable() or ch.isspace() for ch in decoded) / max(1, len(decoded))
            if printable_ratio < 0.85:
                raise DocumentIngestionError(
                    415,
                    "Legacy binary .doc files are not supported natively. Please save as .docx or .pdf."
                )
            text_clean = clean_ocr_and_unicode(decoded)
            raw_pages.append(text_clean)
            for para in re.split(r"\n\s*\n", text_clean):
                if para.strip():
                    blocks.append(IngestedBlock(page_number=1, text=para.strip()))
        else:
            from docx import Document
            from docx.document import Document as DocxDocument
            from docx.oxml.table import CT_Tbl
            from docx.oxml.text.paragraph import CT_P
            from docx.table import Table
            from docx.text.paragraph import Paragraph

            try:
                doc: DocxDocument = Document(io.BytesIO(content))
            except zipfile.BadZipFile as exc:
                raise DocumentIngestionError(422, "Malformed DOCX file: invalid document archive.") from exc
            except Exception as exc:
                raise DocumentIngestionError(422, f"Unable to parse DOCX file: {exc}") from exc

            # Iterate paragraphs and tables in exact document body order
            body = doc.element.body
            raw_parts: list[str] = []
            for child in body.iterchildren():
                if isinstance(child, CT_P):
                    p = Paragraph(child, doc)
                    txt = clean_ocr_and_unicode(p.text)
                    if not txt:
                        continue
                    style_name = (p.style.name or "").lower() if p.style else ""
                    is_heading = style_name.startswith("heading") or style_name in {"title", "subtitle"}
                    blocks.append(IngestedBlock(page_number=1, text=txt, is_heading=is_heading))
                    raw_parts.append(txt)
                elif isinstance(child, CT_Tbl):
                    tbl = Table(child, doc)
                    row_strings: list[str] = []
                    for row in tbl.rows:
                        cells = [clean_ocr_and_unicode(cell.text).replace("\n", " ") for cell in row.cells]
                        cells = [c for c in cells if c]
                        if cells:
                            row_strings.append(" | ".join(cells))
                    if row_strings:
                        table_text = "\n".join(row_strings)
                        blocks.append(IngestedBlock(page_number=1, text=table_text, is_table=True))
                        raw_parts.append(table_text)

            raw_pages.append("\n\n".join(raw_parts))
            if not blocks:
                raise DocumentIngestionError(422, "DOCX document contains no readable text or tables.")

    else:  # .txt / .md
        # Reject binary payloads pretending to be .txt
        if b"\x00" in content[:4096]:
            raise DocumentIngestionError(422, "File appears to contain binary data rather than readable text.")
        decoded = content.decode("utf-8", errors="replace")
        text_clean = clean_ocr_and_unicode(decoded)
        if not text_clean:
            raise DocumentIngestionError(422, "Text file is empty.")
        raw_pages.append(text_clean)
        for para in re.split(r"\n\s*\n", text_clean):
            if para.strip():
                blocks.append(IngestedBlock(page_number=1, text=para.strip()))

    blocks, dup_warnings = _deduplicate_blocks(blocks)
    warnings.extend(dup_warnings)

    normalized_text = "\n\n".join(blk.text for blk in blocks).strip()
    if len(normalized_text.split()) < 4:
        raise DocumentIngestionError(422, "Document contains fewer than four words of readable text.")

    return IngestedDocument(
        filename=filename,
        file_type=suffix.lstrip("."),
        page_count=page_count,
        raw_text="\n\n".join(p for p in raw_pages if p).strip() or normalized_text,
        normalized_text=normalized_text,
        blocks=blocks,
        removed_headers_footers=removed_hf,
        warnings=warnings,
    )


def ingest_plain_text(text: str, title: str | None = None) -> IngestedDocument:
    """Ingest pasted or manually entered text into the same canonical representation."""
    cleaned = clean_ocr_and_unicode(text)
    if len(cleaned.split()) < 4:
        raise DocumentIngestionError(422, "Enter at least four words for analysis.")

    blocks: list[IngestedBlock] = []
    for para in re.split(r"\n\s*\n", cleaned):
        p = para.strip()
        if p:
            blocks.append(IngestedBlock(page_number=1, text=p))

    blocks, warnings = _deduplicate_blocks(blocks)
    normalized_text = "\n\n".join(b.text for b in blocks).strip()

    return IngestedDocument(
        filename=title or "manual_entry.txt",
        file_type="text",
        page_count=1,
        raw_text=text,
        normalized_text=normalized_text,
        blocks=blocks,
        removed_headers_footers=[],
        warnings=warnings,
    )
