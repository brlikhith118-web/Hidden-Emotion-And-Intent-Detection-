/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AnalysisResult,
  CanonicalAnalysisResult,
  DocumentDomain,
  EvidenceRecordItem,
  ScenarioAnalysis
} from '../types';
import {
  computeDocumentHash,
  extractCleanSentences,
  generateUniqueId,
  PIPELINE_VERSION,
  validateSentenceBelonging,
  documentCache
} from './nlp/documentIsolation';
import { classifyDocumentDomain } from './nlp/domainClassifier';
import { segmentDocumentIntoScenarios, SegmentedScenario } from './nlp/scenarioSegmenter';
import { extractStructuredNarrative } from './nlp/semanticExtractor';
import { inferGlobalIntent } from './nlp/intentEngine';
import { analyzeEmotionsAndTone } from './nlp/emotionEngine';
import { validateAndGateAnalysis } from './nlp/validationGate';
import { generateExecutiveSummary } from './nlp/summaryGenerator';
import {
  detectHiddenVsExpressedEmotion,
  detectEmotionCause,
  generateContextualResponseRecommendations
} from './nlp/advancedEmotionEngine';
import { buildCalibrationReport } from './nlp/confidenceCalibration';

/**
 * Extracts representative sentences strictly belonging to the supplied scenario/text.
 */
export function extractSupportingSentences(text: string, count = 3): string[] {
  const rawSentences = extractCleanSentences(text).filter(s => s.length > 8 && s.length < 380);
  if (rawSentences.length <= count) {
    return rawSentences.length > 0 ? rawSentences : [text.trim().slice(0, 140)];
  }

  const cuePattern = /\b(grateful|proud|confident|worried|frustrated|unacceptable|disappointed|request|seeking|because|due to|however|despite|nobody|recommend|propose|agreed|disagree|pain|fatigue|refund|reimbursement)\b/i;
  const scored = rawSentences.map((s, idx) => {
    const matches = s.match(new RegExp(cuePattern.source, 'gi')) || [];
    const positionBonus = idx === 0 || idx === rawSentences.length - 1 ? 0.5 : 0;
    return { sentence: s, idx, score: matches.length + positionBonus };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, count).sort((a, b) => a.idx - b.idx).map(s => s.sentence);
}

function analyzeSingleScenario(
  documentId: string,
  sc: SegmentedScenario
): {
  scenarioAnalysis: ScenarioAnalysis;
  narrative: ReturnType<typeof extractStructuredNarrative>;
  intentResult: ReturnType<typeof inferGlobalIntent>;
  emotionResult: ReturnType<typeof analyzeEmotionsAndTone>;
  hiddenVsExpressed: ReturnType<typeof detectHiddenVsExpressedEmotion>;
  emotionCause: ReturnType<typeof detectEmotionCause>;
  confidenceCalibration: ReturnType<typeof buildCalibrationReport>;
  supportingSentences: string[];
} {
  const scText = sc.text;
  const scWordCount = scText.trim().split(/\s+/).filter(Boolean).length;

  const domResult = classifyDocumentDomain(scText);
  const scDomain: DocumentDomain = domResult.domain;
  const narrative = extractStructuredNarrative(scText, scDomain);
  const intentResult = inferGlobalIntent(scText, scDomain, narrative, sc.sentences);
  const emotionResult = analyzeEmotionsAndTone(scText, scDomain, scWordCount, sc.sentences, sc.scenario_id);

  const candidateSents = extractSupportingSentences(scText, 3);
  const verifiedSents = candidateSents.filter(s => validateSentenceBelonging(s, scText));
  const supportingSentences = verifiedSents.length > 0 ? verifiedSents : sc.sentences.slice(0, 2).map(s => s.text);

  const hiddenVsExpressed = detectHiddenVsExpressedEmotion(
    scText,
    scDomain,
    emotionResult.dominantEmotion,
    emotionResult.mixedEmotions,
    sc.scenario_id
  );

  const emotionCause = detectEmotionCause(scText, scDomain, emotionResult.dominantEmotion);
  const confidenceCalibration = buildCalibrationReport(
    {
      rawScore: emotionResult.rawEmotionScore,
      marginToRunnerUp: emotionResult.emotionMargin,
      evidenceCount: emotionResult.emotionEvidenceCount,
      wordCount: scWordCount,
      isAmbiguous: (emotionResult.dominantEmotion.includes('Neutral') && scWordCount < 12) || (emotionResult.mixedEmotions.length > 0 && emotionResult.emotionMargin < 2.0)
    },
    {
      rawScore: intentResult.rawIntentScore,
      marginToRunnerUp: intentResult.intentMargin,
      evidenceCount: intentResult.intentEvidenceCount,
      wordCount: scWordCount,
      isAmbiguous: intentResult.intentMargin < 5
    }
  );

  const supportingRefs = supportingSentences.map(q => {
    const matched = sc.sentences.find(s => s.text === q || s.text.includes(q.slice(0, 30)));
    return {
      sentence_id: matched?.sentence_id || sc.sentence_ids[0] || 'sent_00001',
      section_id: matched?.section_id || sc.section_ids[0] || 'sec_001',
      page: 1,
      quote: q
    };
  });

  const evidenceRecords: EvidenceRecordItem[] = supportingRefs.map(ref => ({
    document_id: documentId,
    scenario_id: sc.scenario_id,
    section_id: ref.section_id || 'sec_001',
    sentence_id: ref.sentence_id,
    exact_quote: validateSentenceBelonging(ref.quote, scText) ? ref.quote : 'No supporting evidence found',
    source_offsets: { start: 0, end: ref.quote.length, page: 1 },
    domain: scDomain,
    task_type: 'supporting_evidence',
    prediction: emotionResult.dominantEmotion,
    explanation: 'Scenario-scoped grounded evidence sentence.',
    confidence: confidenceCalibration.emotionCalibratedProb,
    model_version: PIPELINE_VERSION,
    grounding_status: validateSentenceBelonging(ref.quote, scText) ? 'verified' : 'unverified'
  }));

  const warnings: string[] = [];
  if (sc.boundary_ambiguous) warnings.push(...sc.boundary_notes);
  if (domResult.isUnknown) warnings.push('Domain evidence is limited; classified as General / Other.');
  if (!hiddenVsExpressed.hiddenEvidenceSufficient) {
    warnings.push('Insufficient behavioral/contrastive cues to infer a distinct hidden emotion.');
  }

  const scenarioAnalysis: ScenarioAnalysis = {
    scenario_id: sc.scenario_id,
    title: sc.title,
    section_ids: sc.section_ids,
    sentence_ids: sc.sentence_ids,
    page_numbers: [1],
    word_count: scWordCount,
    text: scText,
    boundary_confidence: sc.boundary_confidence,
    boundary_ambiguous: sc.boundary_ambiguous,
    domain: scDomain,
    domains: domResult.detectedDomains.map(d => ({ domain: String(d.domain), confidence: d.confidence, evidence: d.evidence })),
    domain_confidence: domResult.confidence,
    main_events: sc.sentences.slice(0, 3).map(s => s.text),
    primary_intent: intentResult.globalIntent,
    secondary_intentions: intentResult.secondaryIntentions,
    immediate_requests: intentResult.intentDecomposition.immediateRequests,
    intermediate_objectives: intentResult.intentDecomposition.intermediateObjectives,
    actions_taken: intentResult.intentDecomposition.supportingActions,
    obstacles_and_causes: narrative.problemsOrNeeds,
    final_desired_outcome: intentResult.intentDecomposition.finalDesiredOutcome,
    explicit_emotions: emotionResult.explicitEmotions,
    inferred_emotions: hiddenVsExpressed.hiddenEvidenceSufficient
      ? [{
          emotion: hiddenVsExpressed.possibleHiddenEmotion,
          cues: hiddenVsExpressed.contextualCues || [],
          sentence_ids: (hiddenVsExpressed.exactSupportingSentences || []).map(x => x.sentence_id),
          quotes: hiddenVsExpressed.hiddenEvidence,
          uncertainty: hiddenVsExpressed.uncertaintyLevel || 'Moderate',
          alternatives: hiddenVsExpressed.alternativeInterpretations || []
        }]
      : [],
    dominant_emotion: emotionResult.dominantEmotion,
    secondary_emotions: emotionResult.secondaryEmotions,
    mixed_emotions: emotionResult.mixedEmotions,
    emotional_intensity: emotionCause.intensity,
    overall_tone: emotionResult.overallTone,
    sentiment_split: emotionResult.sentimentSplit,
    emotion_confidence: confidenceCalibration.emotionCalibratedProb,
    emotion_calibration: {
      raw_score: confidenceCalibration.emotionRawScore,
      calibrated_probability: confidenceCalibration.emotionCalibratedProb,
      uncertainty_level: confidenceCalibration.uncertaintyLevel,
      abstain: confidenceCalibration.emotionCalibratedProb < 48,
      grounding_status: 'verified'
    },
    intent_confidence: confidenceCalibration.intentCalibratedProb,
    intent_calibration: {
      raw_score: confidenceCalibration.intentRawScore,
      calibrated_probability: confidenceCalibration.intentCalibratedProb,
      uncertainty_level: confidenceCalibration.uncertaintyLevel,
      abstain: confidenceCalibration.intentCalibratedProb < 48,
      grounding_status: 'verified'
    },
    emotion_transitions: emotionResult.transitions,
    hidden_vs_expressed: hiddenVsExpressed,
    emotion_cause: emotionCause,
    supporting_sentences: supportingRefs,
    evidence_records: evidenceRecords,
    grounding_score: Math.round((evidenceRecords.filter(r => r.grounding_status === 'verified').length / Math.max(1, evidenceRecords.length)) * 100),
    warnings
  };

  return {
    scenarioAnalysis,
    narrative,
    intentResult,
    emotionResult,
    hiddenVsExpressed,
    emotionCause,
    confidenceCalibration,
    supportingSentences
  };
}

/**
 * Primary Entry Point: Hierarchical, Scenario-Isolated NLP Pipeline.
 */
export function analyzeDocument(
  text: string,
  customTitle?: string,
  fileName?: string
): AnalysisResult {
  const startTime = performance.now();
  const document_id = generateUniqueId('doc');
  const analysis_id = generateUniqueId('analysis');
  const document_hash = computeDocumentHash(text);
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  const cached = documentCache.get(document_hash, text);
  if (cached) {
    return {
      ...cached,
      id: document_id,
      document_id,
      analysis_id,
      title: customTitle || cached.title,
      fileName: fileName ?? cached.fileName
    };
  }

  // Stage B & C: Structure Detection & Scenario Segmentation
  const { scenarios } = segmentDocumentIntoScenarios(text);
  const activeScenarios = scenarios.length > 0 ? scenarios : [];

  // Stage D: Independent Per-Scenario Analysis
  const analyzed = activeScenarios.map(sc => analyzeSingleScenario(document_id, sc));
  const primary = analyzed[0];

  // Stage E: Document-Level Synthesis (preserves minority scenarios!)
  const allScenarioObjs = analyzed.map(a => a.scenarioAnalysis);
  const detectedDomains = Array.from(new Set(allScenarioObjs.flatMap(s => s.domains.map(d => d.domain))));
  const scenarioCount = allScenarioObjs.length;

  let wholeSummary: string;
  let detected_domain: DocumentDomain;
  let dominantEmotion: string;
  let hiddenEmotion: string;
  let globalIntent: string;

  if (scenarioCount <= 1) {
    const exec = generateExecutiveSummary(
      text,
      primary.scenarioAnalysis.domain,
      primary.intentResult.globalIntent,
      primary.narrative,
      wordCount
    );
    wholeSummary = exec.narrativeSummary;
    detected_domain = primary.scenarioAnalysis.domain;
    dominantEmotion = primary.emotionResult.dominantEmotion;
    hiddenEmotion = primary.hiddenVsExpressed.possibleHiddenEmotion;
    globalIntent = primary.intentResult.globalIntent;
  } else {
    const scLines = allScenarioObjs.map((sc, i) => `Scenario ${i + 1} (${sc.domain}): ${sc.primary_intent} [${sc.dominant_emotion}]`);
    wholeSummary = `Multi-scenario document (${scenarioCount} independent scenarios across ${detectedDomains.join(', ')}): ${scLines.join('; ')}.`;
    detected_domain = `Mixed Domains (${detectedDomains.slice(0, 3).join(', ')})` as DocumentDomain;
    dominantEmotion = allScenarioObjs.slice(0, 3).map(s => `${s.scenario_id}: ${s.dominant_emotion}`).join(' | ');
    hiddenEmotion = allScenarioObjs.slice(0, 2).map(s => `${s.scenario_id}: ${s.hidden_vs_expressed.possibleHiddenEmotion}`).join(' | ');
    globalIntent = allScenarioObjs.slice(0, 2).map(s => `${s.scenario_id}: ${s.primary_intent}`).join(' | ');
  }

  const executiveSummaryBreakdown = generateExecutiveSummary(
    text,
    primary.scenarioAnalysis.domain,
    primary.intentResult.globalIntent,
    primary.narrative,
    wordCount
  );
  executiveSummaryBreakdown.narrativeSummary = wholeSummary;

  const totalW = Math.max(1, allScenarioObjs.reduce((acc, s) => acc + s.word_count, 0));
  const aggPos = Math.round(allScenarioObjs.reduce((acc, s) => acc + s.sentiment_split.positive * s.word_count, 0) / totalW);
  const aggNeu = Math.round(allScenarioObjs.reduce((acc, s) => acc + s.sentiment_split.neutral * s.word_count, 0) / totalW);
  const aggNeg = Math.max(0, 100 - aggPos - aggNeu);

  const avgEmoConf = Math.round((allScenarioObjs.reduce((a, s) => a + s.emotion_confidence, 0) / Math.max(1, scenarioCount)) * 10) / 10;
  const avgIntConf = Math.round((allScenarioObjs.reduce((a, s) => a + s.intent_confidence, 0) / Math.max(1, scenarioCount)) * 10) / 10;
  const avgGrounding = Math.round((allScenarioObjs.reduce((a, s) => a + s.grounding_score, 0) / Math.max(1, scenarioCount)) * 10) / 10;

  const allTrajectory = allScenarioObjs.flatMap(s =>
    s.emotion_transitions.map(evt => ({
      phase: evt.temporal_marker || `${s.scenario_id} Step ${evt.sequence_index}`,
      label: `${s.scenario_id}: ${evt.explicit_emotion}`,
      scenario_id: s.scenario_id,
      sentimentScore: evt.sentiment_score,
      dominantEmotion: evt.explicit_emotion,
      inferredEmotion: evt.inferred_emotion,
      intensity: evt.intensity,
      excerpt: evt.supporting_evidence[0]?.quote.slice(0, 140) || '',
      supportingSentence: evt.supporting_evidence[0]?.quote || '',
      sentenceIds: evt.source_sentence_ids,
      isExplicit: evt.explicit_emotion !== 'Neutral / Descriptive',
      causeOrShiftReason: evt.trigger_or_cause
    }))
  );

  const allSupportingQuotes = analyzed.flatMap(a => a.supportingSentences).slice(0, 6);
  const allSupportingRefs = allScenarioObjs.flatMap(s => s.supporting_sentences).slice(0, 8);
  const allEvidenceRecords = allScenarioObjs.flatMap(s => s.evidence_records);
  const allWarnings = allScenarioObjs.flatMap(s => s.warnings.map(w => `[${s.scenario_id}] ${w}`));

  const synthesis = {
    detected_domains: detectedDomains,
    domain_details: Array.from(new Map(allScenarioObjs.flatMap(s => s.domains).map(d => [d.domain, d])).values()),
    scenario_count: scenarioCount,
    whole_document_summary: wholeSummary,
    shared_themes: detectedDomains,
    important_differences: allScenarioObjs.map(sc => `${sc.scenario_id} (${sc.title}): ${sc.domain} — ${sc.dominant_emotion} | Intent: ${sc.primary_intent}`),
    overall_document_purpose: scenarioCount > 1
      ? `Composite document spanning ${scenarioCount} scenarios: ${allScenarioObjs.map(s => s.primary_intent).join(' | ')}`
      : primary.intentResult.globalIntent,
    warnings: allWarnings
  };

  const responseRecommendations = generateContextualResponseRecommendations(
    primary.scenarioAnalysis.text,
    primary.scenarioAnalysis.domain,
    primary.emotionResult.dominantEmotion,
    primary.intentResult.globalIntent,
    primary.hiddenVsExpressed.possibleHiddenEmotion,
    primary.emotionCause
  );

  const canonicalResult: CanonicalAnalysisResult = {
    document_id,
    analysis_id,
    document_hash,
    detected_domain,
    detected_domains: detectedDomains,
    scenario_count: scenarioCount,
    scenarios: allScenarioObjs,
    synthesis,
    semantic_chunks: primary.narrative.semanticChunks,
    event_timeline: primary.narrative.timeline,
    entities: primary.narrative.entities,
    problems_or_needs: primary.narrative.problemsOrNeeds,
    actions: primary.narrative.actionsTaken,
    desired_outcomes: primary.narrative.desiredOutcomes,
    local_intents: primary.narrative.localIntents,
    global_intent: globalIntent,
    intent_decomposition: primary.intentResult.intentDecomposition,
    explicit_emotions: allScenarioObjs.flatMap(s => s.explicit_emotions),
    inferred_emotions: allScenarioObjs.flatMap(s => s.inferred_emotions),
    mixed_emotions: primary.emotionResult.mixedEmotions,
    emotion_trajectory: allTrajectory,
    dominant_emotion: dominantEmotion,
    secondary_emotions: primary.emotionResult.secondaryEmotions,
    overall_tone: primary.emotionResult.overallTone,
    hidden_emotion: hiddenEmotion,
    hidden_emotion_reasoning: primary.hiddenVsExpressed.contradictionAnalysis,
    hiddenVsExpressed: primary.hiddenVsExpressed,
    emotionCause: primary.emotionCause,
    responseRecommendations,
    executiveSummaryBreakdown,
    confidenceCalibration: primary.confidenceCalibration,
    shortSummary: wholeSummary,
    supporting_evidence: allSupportingQuotes,
    supportingEvidenceRefs: allSupportingRefs,
    evidenceRecords: allEvidenceRecords,
    warnings: allWarnings,
    resolution: primary.narrative.narrativeArc.resolutionState,
    intent_confidence: avgIntConf,
    emotion_confidence: avgEmoConf,
    grounding_score: avgGrounding,
    validation_status: 'passed',
    validation_notes: allWarnings
  };

  const { validatedResult } = validateAndGateAnalysis(canonicalResult, text);
  const processingTimeMs = Math.max(12, Math.round(performance.now() - startTime));
  const recMap = Object.fromEntries(
    (validatedResult.responseRecommendations?.recommendations || []).map(r => [r.category, r])
  );

  const finalResult: AnalysisResult = {
    ...validatedResult,
    id: document_id,
    title: customTitle || (fileName ? fileName.replace(/\.[^/.]+$/, '') : text.slice(0, 48) + '...'),
    fileName,
    modelVersion: PIPELINE_VERSION,
    domain: validatedResult.detected_domain,
    wordCount,
    analyzedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    processingTimeMs,
    originalText: text,
    shortSummary: validatedResult.shortSummary,
    detectedEmotion: validatedResult.dominant_emotion,
    emotionConfidence: validatedResult.emotion_confidence,
    hiddenEmotion: validatedResult.hidden_emotion,
    overallTone: validatedResult.overall_tone,
    overallToneDesc: `Analyzed ${scenarioCount} scenario(s) across ${detectedDomains.join(', ')}. ${validatedResult.hidden_emotion_reasoning}`,
    sentimentSplit: { positive: aggPos, neutral: aggNeu, negative: aggNeg },
    detectedIntent: validatedResult.global_intent,
    intentConfidence: validatedResult.intent_confidence,
    intentDecomposition: validatedResult.intent_decomposition,
    contextualFlowAnalysis: wholeSummary,
    keySupportingSentences: validatedResult.supporting_evidence,
    mixedEmotions: validatedResult.mixed_emotions,
    empatheticResponse: {
      empathetic: recMap['Empathetic']?.responseScript || 'We have carefully reviewed your document.',
      diplomatic: recMap['Professional']?.responseScript || 'We acknowledge receipt of your message.',
      executive: recMap['Escalation']?.responseScript || 'Stakeholder review is aligned with documented priorities.',
      recommendedNextStep: recMap['Conflict Resolution']?.suggestedAction || recMap['Professional']?.suggestedAction || 'Follow up on documented action items.'
    },
    trajectory: validatedResult.emotion_trajectory
  };

  documentCache.set(document_hash, finalResult, text);
  return finalResult;
}
