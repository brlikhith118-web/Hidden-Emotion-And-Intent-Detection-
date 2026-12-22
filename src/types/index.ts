export type DocumentDomain =
  | 'Medical & Healthcare'
  | 'Education'
  | 'Workplace & HR'
  | 'Family & Personal Relationships'
  | 'Travel & Transportation'
  | 'Finance, Banking & Insurance'
  | 'Community Development'
  | 'Legal & Grievances'
  | 'Business & Customer Support'
  | 'Personal Reflections & Achievements'
  | 'Housing & Real Estate'
  | 'Science & Technology'
  | 'Other / Unknown'
  // Backward-compatible domain aliases
  | 'Professional Development'
  | 'Personal Relationships'
  | 'Medical & Health'
  | 'Customer Support'
  | 'HR & Workplace'
  | 'Legal & Contract'
  | 'Banking & Finance'
  | 'Personal Experiences'
  | 'General Communication'
  | (string & {});

export interface SentimentSplit {
  positive: number;
  neutral: number;
  negative: number;
}

export interface TrajectoryPhase {
  phase: string;
  label: string;
  scenario_id?: string;
  sentimentScore: number; // -1.0 to 1.0
  dominantEmotion: string;
  inferredEmotion?: string | null;
  intensity: number; // 0 - 100
  excerpt: string;
  supportingSentence?: string;
  sentenceIds?: string[];
  isExplicit?: boolean;
  causeOrShiftReason?: string;
  objectiveShifted?: boolean;
}

export interface SemanticChunk {
  chunk_id: string;
  position: number;
  text: string;
  main_event: string;
  entities: string[];
  problem_or_need: string;
  action_taken: string;
  reason_for_action: string;
  desired_outcome: string;
  result: string;
  emotional_evidence: string[];
  local_intent: string;
}

export interface SupportingEvidenceRef {
  sentence_id: string;
  section_id?: string;
  page?: number;
  quote: string;
}

export interface EvidenceRecordItem {
  document_id: string;
  scenario_id: string;
  section_id: string;
  sentence_id: string;
  exact_quote: string;
  source_offsets: { start: number; end: number; page?: number };
  domain: string;
  task_type: string;
  prediction: string;
  explanation: string;
  confidence: number;
  model_version: string;
  grounding_status: string;
}

export interface ExplicitEmotionItem {
  emotion: string;
  polarity: string;
  score: number;
  sentence_ids: string[];
  quotes: string[];
}

export interface InferredEmotionItem {
  emotion: string;
  cues: string[];
  sentence_ids: string[];
  quotes: string[];
  uncertainty: string;
  alternatives: string[];
}

export interface EventTransitionItem {
  event_id: string;
  sequence_index: number;
  source_sentence_ids: string[];
  temporal_marker: string | null;
  explicit_emotion: string;
  inferred_emotion: string | null;
  intent_or_subgoal: string;
  trigger_or_cause: string;
  action_or_response: string;
  resulting_state: string;
  sentiment_score: number;
  intensity: number;
  supporting_evidence: SupportingEvidenceRef[];
}

export interface HiddenVsExpressedEmotion {
  scenario_id?: string;
  expressedEmotion: string;
  expressedKeywords: string[];
  expressedEvidence: string[];
  possibleHiddenEmotion: string;
  hiddenEvidence: string[];
  exactSupportingSentences?: SupportingEvidenceRef[];
  contextualCues?: string[];
  hiddenEvidenceSufficient: boolean;
  emotionalIntensity: 'Low' | 'Moderate' | 'High' | 'Severe';
  confidenceLevel: 'Low' | 'Medium' | 'High';
  uncertaintyLevel?: 'Low' | 'Moderate' | 'High';
  calibratedConfidence: number;
  hasContradiction: boolean;
  contradictionLabel: string;
  contradictionAnalysis: string;
  alternativeInterpretations?: string[];
  evidenceSentences: string[];
  interpretationNote: string;
}

export interface EmotionCauseAnalysis {
  detectedEmotion: string;
  cause: string;
  trigger: string;
  evidence: string;
  sentence_id?: string | null;
  intensity: 'Low' | 'Moderate' | 'High' | 'Critical';
  detailedReasoning: string;
  isTraceableToDocument: boolean;
  sentenceBreakdown: {
    sentence: string;
    sentence_id?: string;
    detectedSignal: string;
    emotionLabel: string;
    isCause: boolean;
    isTrigger: boolean;
  }[];
}

export interface IntentDecomposition {
  globalIntent: string;
  secondaryIntentions?: string[];
  intermediateObjectives: string[];
  immediateRequests: string[];
  supportingActions: string[];
  finalDesiredOutcome: string;
}

export interface ExecutiveSummaryBreakdown {
  whatHappened: string;
  whyItHappened: string;
  whatAuthorWants: string;
  actionsTaken: string;
  outcomeAchieved: string;
  narrativeSummary: string;
}

export interface ConfidenceCalibrationReport {
  emotionRawScore: number;
  emotionCalibratedProb: number;
  intentRawScore: number;
  intentCalibratedProb: number;
  uncertaintyLevel: 'Low' | 'Moderate' | 'High';
  calibrationNotes: string[];
}

export interface ResponseRecommendationItem {
  category: 'Professional' | 'Empathetic' | 'Conflict Resolution' | 'Escalation' | 'Clarification';
  title: string;
  responseScript: string;
  rationale: string;
  suggestedAction: string;
  tonePill: string;
}

export interface ContextualResponseRecommendations {
  situationSummary: {
    emotion: string;
    intent: string;
    emotionalIntensity: 'Low' | 'Moderate' | 'High' | 'Severe' | 'Critical';
    mainCause: string;
  };
  recommendations: ResponseRecommendationItem[];
}

export interface ScenarioAnalysis {
  scenario_id: string;
  title: string;
  section_ids: string[];
  sentence_ids: string[];
  page_numbers: number[];
  word_count: number;
  text: string;
  boundary_confidence: number;
  boundary_ambiguous: boolean;
  domain: DocumentDomain;
  legacy_domain?: string;
  domains: { domain: string; confidence: number; evidence: string[]; semantic_similarity?: number }[];
  domain_confidence: number;
  main_events: string[];
  primary_intent: string;
  secondary_intentions: string[];
  immediate_requests: string[];
  intermediate_objectives: string[];
  actions_taken: string[];
  obstacles_and_causes: string[];
  final_desired_outcome: string;
  explicit_emotions: ExplicitEmotionItem[];
  inferred_emotions: InferredEmotionItem[];
  dominant_emotion: string;
  secondary_emotions: string[];
  mixed_emotions: string[];
  emotional_intensity: 'Low' | 'Moderate' | 'High' | 'Critical';
  overall_tone: string;
  sentiment_split: SentimentSplit;
  emotion_confidence: number;
  emotion_calibration: {
    raw_score: number;
    calibrated_probability: number;
    uncertainty_level: 'Low' | 'Moderate' | 'High';
    abstain: boolean;
    grounding_status: string;
  };
  intent_confidence: number;
  intent_calibration: {
    raw_score: number;
    calibrated_probability: number;
    uncertainty_level: 'Low' | 'Moderate' | 'High';
    abstain: boolean;
    grounding_status: string;
  };
  emotion_transitions: EventTransitionItem[];
  hidden_vs_expressed: HiddenVsExpressedEmotion;
  emotion_cause: EmotionCauseAnalysis;
  supporting_sentences: SupportingEvidenceRef[];
  evidence_records: EvidenceRecordItem[];
  grounding_score: number;
  warnings: string[];
}

export interface DocumentSynthesis {
  detected_domains: string[];
  domain_details: { domain: string; confidence: number; evidence: string[] }[];
  scenario_count: number;
  whole_document_summary: string;
  shared_themes: string[];
  important_differences: string[];
  overall_document_purpose: string;
  warnings: string[];
}

export interface CanonicalAnalysisResult {
  document_id: string;
  analysis_id: string;
  document_hash: string;
  detected_domain: DocumentDomain;
  detected_domains?: string[];
  scenario_count?: number;
  scenarios?: ScenarioAnalysis[];
  synthesis?: DocumentSynthesis;
  sections?: { section_id: string; title: string; page_start: number; page_end: number; sentence_count: number }[];

  semantic_chunks: SemanticChunk[];
  event_timeline: {
    stage: string;
    description: string;
    impact: string;
  }[];
  entities: {
    persons: string[];
    organizations: string[];
    locations: string[];
    concepts: string[];
  };
  problems_or_needs: string[];
  actions: string[];
  desired_outcomes: string[];
  local_intents: string[];
  global_intent: string;
  intent_decomposition?: IntentDecomposition;

  explicit_emotions: (string | ExplicitEmotionItem)[];
  inferred_emotions: (string | InferredEmotionItem)[];
  mixed_emotions?: string[];
  emotion_trajectory: TrajectoryPhase[];
  dominant_emotion: string;
  secondary_emotions: string[];
  overall_tone: string;
  hidden_emotion: string;
  hidden_emotion_reasoning: string;

  hiddenVsExpressed?: HiddenVsExpressedEmotion;
  emotionCause?: EmotionCauseAnalysis;
  responseRecommendations?: ContextualResponseRecommendations;
  executiveSummaryBreakdown?: ExecutiveSummaryBreakdown;
  confidenceCalibration?: ConfidenceCalibrationReport;

  shortSummary: string;
  supporting_evidence: string[];
  supportingEvidenceRefs?: SupportingEvidenceRef[];
  evidenceRecords?: EvidenceRecordItem[];
  warnings?: string[];
  resolution: string;
  intent_confidence: number;
  emotion_confidence: number;
  grounding_score: number;
  validation_status: 'passed' | 'repaired' | 'failed';
  validation_notes: string[];
}

export interface AnalysisResult extends Partial<CanonicalAnalysisResult> {
  id: string;
  title: string;
  fileName?: string;
  fileType?: string;
  pageCount?: number;
  modelVersion?: string;
  analysisMethod?: string;
  domain: DocumentDomain;
  wordCount: number;
  analyzedAt: string;
  processingTimeMs: number;
  originalText: string;

  shortSummary: string;
  detectedEmotion: string;
  emotionConfidence: number;
  hiddenEmotion: string;
  overallTone: string;
  overallToneDesc: string;
  sentimentSplit: SentimentSplit;

  detectedIntent: string;
  intentConfidence: number;
  contextualFlowAnalysis: string;
  keySupportingSentences: string[];

  hiddenVsExpressed?: HiddenVsExpressedEmotion;
  emotionCause?: EmotionCauseAnalysis;
  responseRecommendations?: ContextualResponseRecommendations;
  intentDecomposition?: IntentDecomposition;
  executiveSummaryBreakdown?: ExecutiveSummaryBreakdown;
  confidenceCalibration?: ConfidenceCalibrationReport;
  mixedEmotions?: string[];

  empatheticResponse: {
    empathetic: string;
    diplomatic: string;
    executive: string;
    recommendedNextStep: string;
  };

  trajectory: TrajectoryPhase[];
}

export interface MetricTrendPoint {
  date: string;
  documentsAnalyzed: number;
  hiddenEmotionsDetected: number;
  timeSavedMinutes: number;
}
