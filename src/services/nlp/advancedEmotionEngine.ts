/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DocumentDomain,
  HiddenVsExpressedEmotion,
  EmotionCauseAnalysis,
  ContextualResponseRecommendations,
  ResponseRecommendationItem
} from '../../types';
import { extractCleanSentences, validateSentenceBelonging } from './documentIsolation';
import { scoreSentenceAffect } from './emotionEngine';
import { calibrateProbability } from './confidenceCalibration';

export function detectHiddenVsExpressedEmotion(
  text: string,
  _domain: DocumentDomain,
  dominantEmotion: string,
  mixedEmotions: string[] = [],
  scenarioId = 'scen_001'
): HiddenVsExpressedEmotion {
  const lower = text.toLowerCase();
  const sentences = extractCleanSentences(text);
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const affects = sentences.map(s => scoreSentenceAffect(s));

  const politeKeywords = Array.from(new Set(
    (lower.match(/\b(thank you|thanks|grateful|gratitude|appreciate|appreciated|respectfully|sincerely|kindly|courtesy|goodwill|pleased|glad)\b/gi) || [])
      .map(s => s.toLowerCase())
  ));

  const sarcasmMatch = sentences.find(s =>
    /\b(great job|thanks for nothing|wonderful experience|love how|fantastic job|brilliant service)\b.*\b(ignoring|waiting|delay|broken|failed|nothing|zero|nobody|late|locked)\b/i.test(s) ||
    /\bthank you for nothing\b/i.test(s)
  );

  const escalationRe = /\b(termination rights|terminate\b|legal counsel|arbitration|lawsuit|unacceptable|nobody (has )?responded|nothing has changed|repeated delay|repeatedly missed|withheld|retaliation|breach|refuse|disagree|cannot agree|objection)\b/i;
  const escalationSentences = sentences.filter(s => escalationRe.test(s));

  const hasUnresolvedStrain = /\b(would\s+relieve|barrier|hardship|pressure|risk|waiting\s+longer|no\s+diagnostic|unacceptable|refund|reimbursement|audit|expedited)\b/i.test(lower);
  const halfIdx = Math.floor(sentences.length / 2);
  const tailPos = affects.slice(halfIdx).reduce((acc, a) => acc + a.posScore, 0);
  const tailNeg = affects.slice(halfIdx).reduce((acc, a) => acc + a.negScore, 0);
  const resolvesPositively = tailPos > tailNeg * 1.4 && escalationSentences.length === 0 && !hasUnresolvedStrain;

  const strainSentences = sentences.filter(s =>
    /\b(worried|anxiety|anxious|distress|insomnia|fatigue|hardship|pressure|strain|health at risk|imbalance|unaddressed|delayed|missed|no replacement|apart|ache)\b/i.test(s)
  );

  const expressedKeywords = politeKeywords.length > 0 ? politeKeywords.slice(0, 4) : ['direct narrative expression'];
  const bestExpressedSentence =
    sentences.find(s => /\b(thank you|thanks|grateful|gratitude|appreciate|respectfully|proud|confident|warm|frustrat|unacceptable|worried|cancelled|happy|nostalg)\b/i.test(s)) ||
    sentences[0];
  const expressedEvidence = bestExpressedSentence && validateSentenceBelonging(bestExpressedSentence, text)
    ? [bestExpressedSentence]
    : [];

  let expressedEmotion = dominantEmotion;
  let possibleHiddenEmotion = 'Uncertain — Insufficient contextual evidence to infer a distinct hidden emotion';
  let hiddenEvidenceSufficient = false;
  const hiddenEvidence: string[] = [];
  let emotionalIntensity: 'Low' | 'Moderate' | 'High' | 'Severe' = 'Low';
  let hasContradiction = false;
  let contradictionLabel = 'No strong emotional contradiction detected.';
  let contradictionAnalysis = 'Surface wording and contextual signals appear aligned; no emotional masking detected.';
  let contextualCues: string[] = [];
  let alternativeInterpretations: string[] = [];

  if (sarcasmMatch) {
    hasContradiction = true;
    hiddenEvidenceSufficient = true;
    expressedEmotion = 'Ostensible Praise (Sarcastic Phrasing)';
    possibleHiddenEmotion = 'Concealed Frustration & Sarcastic Resentment';
    emotionalIntensity = 'High';
    contradictionLabel = 'Sarcasm / Irony Contrast Detected';
    contradictionAnalysis = 'Positive surface wording is paired directly with service failure or neglect in the same clause, indicating ironic frustration.';
    if (validateSentenceBelonging(sarcasmMatch, text)) hiddenEvidence.push(sarcasmMatch);
    contextualCues = ['ironic praise paired with negative outcome'];
    alternativeInterpretations = ['Literal praise is unlikely given the explicit failure described in the same sentence.'];
  } else if (politeKeywords.length > 0 && escalationSentences.length > 0 && !resolvesPositively) {
    const isPoliteDisagreement = escalationSentences.some(s => /\b(disagree|cannot agree|respectfully\s+(?:object|disagree|concern))\b/i.test(s));
    const isLegalUltimatum = escalationSentences.some(s => /\b(termination|legal counsel|arbitration|breach|unacceptable)\b/i.test(s));
    hasContradiction = true;
    hiddenEvidenceSufficient = true;
    expressedEmotion = 'Formal Courtesy & Professional Restraint';
    if (isPoliteDisagreement && !isLegalUltimatum) {
      possibleHiddenEmotion = 'Firm Disagreement & Unresolved Concern Beneath Politeness';
      contradictionLabel = 'Polite Language with Genuine Disagreement';
      contradictionAnalysis = 'Courteous framing co-occurs with explicit substantive disagreement, indicating composed dissent rather than agreement.';
      emotionalIntensity = 'Moderate';
      contextualCues = [...politeKeywords.slice(0, 2), 'explicit disagreement'];
      alternativeInterpretations = ['Author is practicing constructive diplomacy while holding an opposing position.'];
    } else {
      possibleHiddenEmotion = 'Simmering Frustration & Escalation Intent';
      contradictionLabel = 'Emotional Masking (Professional Courtesy vs. Escalation)';
      contradictionAnalysis = 'Courteous language co-occurs with unresolved grievances or formal escalation demands.';
      emotionalIntensity = isLegalUltimatum ? 'Severe' : 'High';
      contextualCues = [...politeKeywords.slice(0, 2), 'unresolved grievance / escalation demand'];
      alternativeInterpretations = ['Formal politeness may reflect professional protocol rather than concealed hostility.'];
    }
    escalationSentences.slice(0, 2).forEach(s => {
      if (validateSentenceBelonging(s, text)) hiddenEvidence.push(s);
    });
  } else if (strainSentences.length > 0 && !resolvesPositively) {
    hiddenEvidenceSufficient = true;
    hasContradiction = false;
    contradictionLabel = 'No strong emotional contradiction detected (Aligned Concern).';
    const strainBlob = strainSentences.map(s => s.toLowerCase()).join(' ');
    if (/\b(hardship|tuition|financial|bills|afford)\b/i.test(strainBlob)) {
      possibleHiddenEmotion = 'Vulnerability Around Financial Strain & Drive for Stability';
      contextualCues = ['documented financial strain', 'goal-directed perseverance'];
      alternativeInterpretations = ['Formal composure may reflect standard application writing rather than concealed emotion.'];
    } else if (/\b(health|symptoms|diagnostic|insomnia|fatigue|worried)\b/i.test(strainBlob)) {
      possibleHiddenEmotion = 'Heightened Vulnerability & Need for Clarity / Relief';
      contextualCues = ['persistent unresolved symptoms or distress', 'request for timely clarity'];
      alternativeInterpretations = ['Calm phrasing may reflect deliberate composure rather than suppressed anger.'];
    } else if (/\b(imbalance|unfair|fairly|withheld|retaliat|ignored|nobody)\b/i.test(strainBlob)) {
      possibleHiddenEmotion = 'Desire for Fair Recognition & Accountability';
      contextualCues = ['documented unfairness or unresponsiveness', 'request for objective audit'];
      alternativeInterpretations = ['Measured tone may reflect formal documentation norms.'];
    } else {
      possibleHiddenEmotion = 'Underlying Stress & Desire for Resolution';
      contextualCues = ['situational strain signals'];
      alternativeInterpretations = ['Author may be communicating concern straightforwardly without concealed subtext.'];
    }
    emotionalIntensity = strainSentences.length >= 2 ? 'High' : 'Moderate';
    contradictionAnalysis = 'Measured phrasing accompanies explicit situational strain; cues point toward vulnerability or urgency rather than contradiction.';
    strainSentences.slice(0, 2).forEach(s => {
      if (validateSentenceBelonging(s, text)) hiddenEvidence.push(s);
    });
  } else if (resolvesPositively && sentences.length >= 2 && affects.some(a => a.negScore > 0.8)) {
    hiddenEvidenceSufficient = true;
    hasContradiction = false;
    contradictionLabel = mixedEmotions.length > 0
      ? 'No strong emotional contradiction detected (Mixed Emotion Arc).'
      : 'No emotional masking (Resolved Narrative Arc).';
    if (/\b(ready to|contribute|career|full-time|skills|mentor|growth|confident)\b/i.test(lower)) {
      possibleHiddenEmotion = 'Desire for Professional Growth, Competence & Meaningful Contribution';
      contextualCues = ['early learning challenge resolved into confidence and readiness'];
    } else if (/\b(family|reunion|tradition|belonging|together|knowing one another)\b/i.test(lower)) {
      possibleHiddenEmotion = 'Desire for Belonging, Connection & Continuity';
      contextualCues = ['mixed wistfulness and warmth culminating in shared commitment'];
    } else {
      possibleHiddenEmotion = 'Coexisting Vulnerability or Wistfulness Alongside Positive Resolution';
      contextualCues = ['earlier difficulty or wistfulness paired with positive resolution'];
    }
    emotionalIntensity = 'Moderate';
    contradictionAnalysis = 'Positive emotions and earlier difficulty or wistfulness coexist naturally without deceptive masking.';
    const idxNeg = affects.findIndex(a => a.negScore > 0.5);
    const ev = idxNeg >= 0 ? sentences[idxNeg] : sentences[sentences.length - 1];
    if (ev && validateSentenceBelonging(ev, text)) hiddenEvidence.push(ev);
    alternativeInterpretations = ['Earlier negative cues reflect past difficulty rather than present hidden distress.'];
  } else {
    alternativeInterpretations = [
      'Text may be purely informational or straightforwardly expressed with no distinct hidden emotion.',
      'Insufficient behavioral or contrastive cues to infer subtext reliably.'
    ];
  }

  const evidenceSentences = Array.from(new Set([...expressedEvidence, ...hiddenEvidence])).slice(0, 3);
  const calibratedConfidence = calibrateProbability({
    rawScore: hiddenEvidenceSufficient ? (hasContradiction ? 80 : 71) : 38,
    marginToRunnerUp: hasContradiction ? 10 : hiddenEvidenceSufficient ? 5 : 1,
    evidenceCount: hiddenEvidence.length,
    wordCount,
    isAmbiguous: !hiddenEvidenceSufficient,
    groundingVerified: evidenceSentences.length > 0
  });

  const confidenceLevel: 'Low' | 'Medium' | 'High' =
    hiddenEvidenceSufficient && calibratedConfidence >= 72 ? 'High' : hiddenEvidenceSufficient ? 'Medium' : 'Low';
  const uncertaintyLevel: 'Low' | 'Moderate' | 'High' =
    calibratedConfidence >= 74 && hiddenEvidenceSufficient ? 'Low' : calibratedConfidence >= 52 ? 'Moderate' : 'High';

  return {
    scenario_id: scenarioId,
    expressedEmotion,
    expressedKeywords,
    expressedEvidence,
    possibleHiddenEmotion,
    hiddenEvidence,
    exactSupportingSentences: hiddenEvidence.map((q, i) => ({ sentence_id: `${scenarioId}_h_${i + 1}`, quote: q })),
    contextualCues,
    hiddenEvidenceSufficient,
    emotionalIntensity,
    confidenceLevel,
    uncertaintyLevel,
    calibratedConfidence,
    hasContradiction,
    contradictionLabel,
    contradictionAnalysis,
    alternativeInterpretations,
    evidenceSentences,
    interpretationNote: 'Hidden emotions are probabilistic interpretations of contextual and behavioral cues, not objectively verified psychological facts.'
  };
}

const CAUSE_DISCOURSE_RE = /\b(because of|because|due to|since|after|following|when|thanks to|as a result of|despite)\b/i;
const TRIGGER_EVENT_RE = /\b(failed|broken|cracked|leaking|delayed|cancelled|outage|breach|imbalance|hardship|symptoms|fatigue|ignored|mentor|reunion|photographs|cleared|planted|harvest|overtime|discrepancy|error|shortage)\b/i;

function extractCausalPhrase(sentence: string): string {
  const clean = sentence.replace(/\s+/g, ' ').trim();
  const m = clean.match(/\b(?:because of|because|due to|thanks to|following|as a result of)\s+([^.;!?]{10,120})/i);
  if (m) return m[1].trim().replace(/^[,:\s]+|[,.\s]+$/g, '');
  return clean.length > 125 ? clean.slice(0, 122).trimEnd() + '...' : clean;
}

export function detectEmotionCause(
  text: string,
  _domain: DocumentDomain,
  dominantEmotion: string
): EmotionCauseAnalysis {
  const sentences = extractCleanSentences(text);
  const isNeutral = dominantEmotion.toLowerCase().includes('neutral');

  const scored = sentences.map(sent => {
    const aff = scoreSentenceAffect(sent);
    const hasEmotion = Object.keys(aff.emotions).length > 0;
    const hasCauseMarker = CAUSE_DISCOURSE_RE.test(sent);
    const hasTrigger = TRIGGER_EVENT_RE.test(sent);
    const score = (hasEmotion ? 3 : 0) + (hasCauseMarker ? 2 : 0) + (hasTrigger ? 3 : 0) + (aff.posScore + aff.negScore);
    return { sent, aff, hasEmotion, hasCauseMarker, hasTrigger, score };
  });

  const ranked = [...scored].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const trigSent = scored.find(s => s.hasTrigger) || top;

  if (isNeutral && (!top || top.score < 2)) {
    const fallbackSent = sentences[0] || text.slice(0, 120);
    return {
      detectedEmotion: dominantEmotion,
      cause: 'No specific emotional cause identified in this scenario',
      trigger: 'Informational or factual communication without strong affective trigger',
      evidence: `"${fallbackSent}"`,
      intensity: 'Low',
      detailedReasoning: 'The text presents factual or procedural statements without explicit emotional triggers.',
      isTraceableToDocument: true,
      sentenceBreakdown: sentences.slice(0, 5).map(s => ({
        sentence: s,
        detectedSignal: 'Informational statement',
        emotionLabel: 'Neutral',
        isCause: false,
        isTrigger: false
      }))
    };
  }

  const evidenceRaw = (top?.sent || sentences[0] || text.slice(0, 120)).trim();
  const triggerRaw = (trigSent?.sent || evidenceRaw).trim();
  const cause = extractCausalPhrase(evidenceRaw);
  const trigger = extractCausalPhrase(triggerRaw);

  const lower = text.toLowerCase();
  let intensity: 'Low' | 'Moderate' | 'High' | 'Critical' = 'Moderate';
  if (/\b(termination rights|legal counsel|critical|catastrophic|health at risk)\b/i.test(lower)) {
    intensity = 'Critical';
  } else if (/\b(unacceptable|nobody (has )?responded|deeply grateful|genuinely confident|profound|persistent|abruptly cancelled|severe)\b/i.test(lower)) {
    intensity = 'High';
  } else if (scored.every(s => s.score <= 2)) {
    intensity = 'Low';
  }

  return {
    detectedEmotion: dominantEmotion,
    cause,
    trigger,
    evidence: `"${evidenceRaw}"`,
    intensity,
    detailedReasoning: `${dominantEmotion} is grounded directly in the scenario text: ${cause.charAt(0).toLowerCase() + cause.slice(1).replace(/\.$/, '')}.`,
    isTraceableToDocument: validateSentenceBelonging(evidenceRaw, text),
    sentenceBreakdown: scored.slice(0, 6).map(item => {
      const topEmo = Object.entries(item.aff.emotions).sort((a, b) => b[1] - a[1])[0]?.[0] || 'contextual';
      let detectedSignal = 'Contextual narrative background';
      if (item.hasTrigger && item.hasEmotion) detectedSignal = 'Emotional expression tied to direct trigger';
      else if (item.hasTrigger) detectedSignal = 'Direct situational trigger';
      else if (item.hasCauseMarker) detectedSignal = 'Causal / explanatory relation';
      else if (item.hasEmotion) detectedSignal = 'Direct emotional expression';
      return {
        sentence: item.sent,
        detectedSignal,
        emotionLabel: topEmo.toLowerCase(),
        isCause: item.hasCauseMarker || item.hasEmotion,
        isTrigger: item.hasTrigger
      };
    })
  };
}

export function generateContextualResponseRecommendations(
  text: string,
  _domain: DocumentDomain,
  dominantEmotion: string,
  intent: string,
  _hiddenEmotion: string,
  causeAnalysis: EmotionCauseAnalysis
): ContextualResponseRecommendations {
  const aff = scoreSentenceAffect(text);
  const intensity = causeAnalysis.intensity;
  const cause = causeAnalysis.cause;
  const isPositive = aff.posScore > aff.negScore * 1.4 && !/\b(unacceptable|refund|reimbursement|cancelled|imbalance|dispute|breach|outage|nobody (has )?responded|symptoms)\b/i.test(text);

  const recommendations: ResponseRecommendationItem[] = isPositive
    ? [
        {
          category: 'Professional',
          title: 'Constructive Recognition & Follow-Through',
          responseScript: `Thank you for sharing this update regarding ${intent.toLowerCase()}. The progress around ${cause.toLowerCase()} reflects clear momentum.`,
          rationale: 'Reinforces documented achievements accurately.',
          suggestedAction: 'Document milestones and align on next steps.',
          tonePill: 'Affirming & Forward-Looking'
        },
        {
          category: 'Empathetic',
          title: 'Warm Appreciative Response',
          responseScript: `It is encouraging to read about the ${dominantEmotion.toLowerCase()} reflected here, particularly around ${cause.toLowerCase()}.`,
          rationale: 'Acknowledges positive sentiment authentically.',
          suggestedAction: 'Share appreciation with collaborators.',
          tonePill: 'Warm & Supportive'
        },
        {
          category: 'Conflict Resolution',
          title: 'Alignment & Continuity Plan',
          responseScript: 'Let us preserve the practices that worked well here and confirm any open next-stage needs early.',
          rationale: 'Supports constructive continuity.',
          suggestedAction: 'Confirm follow-up check-ins.',
          tonePill: 'Collaborative'
        },
        {
          category: 'Escalation',
          title: 'Stakeholder Visibility',
          responseScript: 'Consider sharing this outcome with relevant stakeholders to support recognition or ongoing sponsorship.',
          rationale: 'Elevates positive initiatives appropriately.',
          suggestedAction: 'Forward highlights to stakeholders.',
          tonePill: 'Recognition'
        },
        {
          category: 'Clarification',
          title: 'Next-Step Scoping Question',
          responseScript: 'Which follow-up milestone or resource would be most helpful to prioritize next?',
          rationale: 'Invites clear scoping.',
          suggestedAction: 'Confirm priorities.',
          tonePill: 'Focused Inquiry'
        }
      ]
    : [
        {
          category: 'Professional',
          title: 'Structured Professional Response',
          responseScript: `We acknowledge receipt of your communication regarding ${intent.toLowerCase()}. We have logged the details concerning ${cause.toLowerCase()} for priority review.`,
          rationale: 'Establishes clear accountability.',
          suggestedAction: 'Assign owner and explicit follow-up deadline.',
          tonePill: 'Objective & Procedural'
        },
        {
          category: 'Empathetic',
          title: 'Validating Empathetic Response',
          responseScript: `We recognize the ${dominantEmotion.toLowerCase()} caused by ${cause.toLowerCase()} and are reviewing the documented details carefully.`,
          rationale: 'Validates documented impact without generic boilerplate.',
          suggestedAction: 'Acknowledge specific concern before procedural steps.',
          tonePill: 'Empathetic & Reassuring'
        },
        {
          category: 'Conflict Resolution',
          title: 'Evidence-Based Remedy',
          responseScript: 'We propose reviewing the documented records directly to implement a concrete, verifiable resolution without further delay.',
          rationale: 'Focuses on practical remedy.',
          suggestedAction: 'Audit records and propose corrective remedy.',
          tonePill: 'Solution-Oriented'
        },
        {
          category: 'Escalation',
          title: 'Targeted Escalation Recommendation',
          responseScript: `Given the ${intensity.toLowerCase()} emotional intensity and unresolved risk, route this matter to a designated senior owner.`,
          rationale: 'Ensures appropriate oversight.',
          suggestedAction: 'Assign senior reviewer.',
          tonePill: 'Priority Oversight'
        },
        {
          category: 'Clarification',
          title: 'Focused Clarification Request',
          responseScript: 'Please share any remaining reference numbers, dates, or supporting records tied to this request.',
          rationale: 'Collects missing identifiers cleanly.',
          suggestedAction: 'Gather targeted verification details.',
          tonePill: 'Targeted Inquiry'
        }
      ];

  return {
    situationSummary: {
      emotion: dominantEmotion,
      intent,
      emotionalIntensity: intensity,
      mainCause: cause
    },
    recommendations
  };
}
