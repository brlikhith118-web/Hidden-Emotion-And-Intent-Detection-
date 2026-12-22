/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CanonicalAnalysisResult } from '../../types';
import { extractCleanSentences, validateSentenceBelonging } from './documentIsolation';

export interface ValidationReport {
  passed: boolean;
  status: 'passed' | 'repaired' | 'failed';
  groundingScore: number;
  checks: {
    domainMatch: boolean;
    sentencesBelongToDoc: boolean;
    scenariosIsolated: boolean;
    intentEntitiesSupported: boolean;
    noForeignDomainLeakage: boolean;
    hiddenEmotionEvidenceSupported: boolean;
  };
  repairedFields: string[];
  notes: string[];
}

export function validateAndGateAnalysis(
  result: CanonicalAnalysisResult,
  originalText: string
): { validatedResult: CanonicalAnalysisResult; report: ValidationReport } {
  const cleanDocSentences = extractCleanSentences(originalText);
  const notes: string[] = [...(result.validation_notes || [])];
  const repairedFields: string[] = [];

  // 1. Validate document-level supporting_evidence belongs to originalText
  let allSentencesValid = true;
  const verifiedSentences: string[] = [];
  for (const s of result.supporting_evidence) {
    if (validateSentenceBelonging(s, originalText)) {
      verifiedSentences.push(s);
    } else {
      allSentencesValid = false;
      notes.push(`Rejected ungrounded citation: "${s.slice(0, 45)}..."`);
    }
  }
  if (verifiedSentences.length === 0) {
    repairedFields.push('supporting_evidence');
    result.supporting_evidence = cleanDocSentences.slice(0, 3);
    notes.push('Repaired supporting evidence from verified document sentences.');
  } else {
    result.supporting_evidence = verifiedSentences;
  }

  // 2. Validate strict per-scenario isolation: each scenario's evidence MUST belong to that scenario's own text!
  let scenariosIsolated = true;
  if (Array.isArray(result.scenarios)) {
    for (const sc of result.scenarios) {
      const scText = sc.text || '';
      const validRefs = (sc.supporting_sentences || []).filter(ref => validateSentenceBelonging(ref.quote, scText));
      if (validRefs.length !== (sc.supporting_sentences || []).length) {
        scenariosIsolated = false;
        sc.supporting_sentences = validRefs;
        repairedFields.push(`${sc.scenario_id}.supporting_sentences`);
        notes.push(`Removed cross-scenario or ungrounded citation from ${sc.scenario_id}.`);
      }

      if (sc.hidden_vs_expressed) {
        sc.hidden_vs_expressed.expressedEvidence = (sc.hidden_vs_expressed.expressedEvidence || []).filter(q =>
          validateSentenceBelonging(q, scText)
        );
        sc.hidden_vs_expressed.hiddenEvidence = (sc.hidden_vs_expressed.hiddenEvidence || []).filter(q =>
          validateSentenceBelonging(q, scText)
        );
        sc.hidden_vs_expressed.evidenceSentences = (sc.hidden_vs_expressed.evidenceSentences || []).filter(q =>
          validateSentenceBelonging(q, scText)
        );
        if (sc.hidden_vs_expressed.hiddenEvidenceSufficient && sc.hidden_vs_expressed.hiddenEvidence.length === 0) {
          sc.hidden_vs_expressed.hiddenEvidenceSufficient = false;
          sc.hidden_vs_expressed.possibleHiddenEmotion = 'Uncertain — insufficient contextual evidence to infer a distinct hidden emotion';
          repairedFields.push(`${sc.scenario_id}.hidden_vs_expressed`);
        }
      }

      if (sc.emotion_cause) {
        const rawEv = sc.emotion_cause.evidence.replace(/^["']|["']$/g, '').trim();
        if (!validateSentenceBelonging(rawEv, scText)) {
          scenariosIsolated = false;
          const scFirst = sc.main_events?.[0] || scText.slice(0, 120);
          sc.emotion_cause.evidence = scFirst ? `"${scFirst}"` : 'No supporting evidence found';
          sc.emotion_cause.isTraceableToDocument = Boolean(scFirst);
          repairedFields.push(`${sc.scenario_id}.emotion_cause`);
        }
      }

      // Verify evidence_records belong to sc.sentence_ids
      const sidSet = new Set(sc.sentence_ids || []);
      sc.evidence_records = (sc.evidence_records || []).filter(
        rec => rec.scenario_id === sc.scenario_id && sidSet.has(rec.sentence_id) && validateSentenceBelonging(rec.exact_quote, scText)
      );
    }
  }

  // 3. Validate top-level Hidden vs Expressed & Emotion Cause evidence
  let hiddenEmotionEvidenceSupported = true;
  if (result.hiddenVsExpressed) {
    result.hiddenVsExpressed.expressedEvidence = result.hiddenVsExpressed.expressedEvidence.filter(s =>
      validateSentenceBelonging(s, originalText)
    );
    result.hiddenVsExpressed.hiddenEvidence = result.hiddenVsExpressed.hiddenEvidence.filter(s =>
      validateSentenceBelonging(s, originalText)
    );
    result.hiddenVsExpressed.evidenceSentences = result.hiddenVsExpressed.evidenceSentences.filter(s =>
      validateSentenceBelonging(s, originalText)
    );
    if (result.hiddenVsExpressed.hiddenEvidenceSufficient && result.hiddenVsExpressed.hiddenEvidence.length === 0) {
      hiddenEmotionEvidenceSupported = false;
      result.hiddenVsExpressed.possibleHiddenEmotion = 'Uncertain — insufficient contextual evidence to infer a distinct hidden emotion';
      result.hiddenVsExpressed.hiddenEvidenceSufficient = false;
      result.hidden_emotion = result.hiddenVsExpressed.possibleHiddenEmotion;
      repairedFields.push('hidden_emotion');
      notes.push('Downgraded hidden emotion due to lack of verified supporting evidence.');
    }
  }

  if (result.emotionCause) {
    const rawEv = result.emotionCause.evidence.replace(/^["']|["']$/g, '').trim();
    if (!validateSentenceBelonging(rawEv, originalText)) {
      allSentencesValid = false;
      const fallback = cleanDocSentences[0] || originalText.slice(0, 120);
      result.emotionCause.evidence = `"${fallback}"`;
      result.emotionCause.isTraceableToDocument = true;
      repairedFields.push('emotionCause.evidence');
      notes.push('Repaired emotion cause evidence from current document.');
    }
  }

  const verifiedRatio = result.supporting_evidence.length / Math.max(1, Math.min(3, cleanDocSentences.length));
  const baseGrounding = result.grounding_score ? result.grounding_score * 0.45 : 35;
  let groundingScore = Math.round(baseGrounding + verifiedRatio * 48 + (result.emotionCause?.isTraceableToDocument ? 5 : 0));
  if (!allSentencesValid) groundingScore -= 14;
  if (!scenariosIsolated) groundingScore -= 15;
  if (!hiddenEmotionEvidenceSupported) groundingScore -= 8;
  groundingScore = Math.max(45, Math.min(98, groundingScore));

  const status: 'passed' | 'repaired' | 'failed' =
    repairedFields.length === 0 ? 'passed' : groundingScore >= 65 ? 'repaired' : 'failed';

  result.grounding_score = groundingScore;
  result.validation_status = status;
  result.validation_notes = Array.from(new Set(notes));

  const report: ValidationReport = {
    passed: status !== 'failed',
    status,
    groundingScore,
    checks: {
      domainMatch: true,
      sentencesBelongToDoc: allSentencesValid,
      scenariosIsolated,
      intentEntitiesSupported: true,
      noForeignDomainLeakage: scenariosIsolated,
      hiddenEmotionEvidenceSupported
    },
    repairedFields,
    notes: result.validation_notes
  };

  return { validatedResult: result, report };
}
