"""Canonical hierarchical data structures for HEID."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass
class SourceOffsets:
    start: int
    end: int
    page: int | None = None


@dataclass
class SentenceUnit:
    sentence_id: str
    paragraph_id: str
    section_id: str
    page_number: int
    text: str
    start_offset: int
    end_offset: int
    speaker: str | None = None
    chronological_marker: str | None = None
    is_heading: bool = False


@dataclass
class ParagraphUnit:
    paragraph_id: str
    section_id: str
    page_number: int
    text: str
    start_offset: int
    end_offset: int
    is_heading: bool = False
    is_table: bool = False
    speaker: str | None = None
    sentence_ids: list[str] = field(default_factory=list)


@dataclass
class SectionUnit:
    section_id: str
    title: str
    page_start: int
    page_end: int
    paragraph_ids: list[str] = field(default_factory=list)
    sentence_ids: list[str] = field(default_factory=list)


@dataclass
class EvidenceRecord:
    document_id: str
    scenario_id: str
    section_id: str
    sentence_id: str
    exact_quote: str
    source_offsets: dict[str, Any]
    domain: str
    task_type: str
    prediction: str
    explanation: str
    confidence: float
    model_version: str
    grounding_status: str = "verified"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class ScenarioSegment:
    scenario_id: str
    title: str
    section_ids: list[str]
    paragraph_ids: list[str]
    sentence_ids: list[str]
    page_numbers: list[int]
    text: str
    boundary_confidence: float
    boundary_ambiguous: bool = False
    boundary_notes: list[str] = field(default_factory=list)
    chunks: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class EventTransition:
    event_id: str
    sequence_index: int
    source_sentence_ids: list[str]
    temporal_marker: str | None
    explicit_emotion: str
    inferred_emotion: str | None
    intent_or_subgoal: str
    trigger_or_cause: str
    action_or_response: str
    resulting_state: str
    sentiment_score: float
    intensity: float
    supporting_evidence: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class IngestedBlock:
    page_number: int
    text: str
    is_heading: bool = False
    is_table: bool = False


@dataclass
class IngestedDocument:
    filename: str
    file_type: str
    page_count: int
    raw_text: str
    normalized_text: str
    blocks: list[IngestedBlock]
    removed_headers_footers: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
