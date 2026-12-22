/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DocumentDomain, IntentDecomposition } from '../../types';
import { StructuredNarrative } from './semanticExtractor';
import { IndexedSentence } from './scenarioSegmenter';
import { calibrateProbability } from './confidenceCalibration';

export interface CandidateIntent {
  intent: string;
  domain: DocumentDomain;
  totalScore: number;
  contextualFlow: string;
}

export interface IntentInferenceResult {
  globalIntent: string;
  secondaryIntentions: string[];
  intentConfidence: number;
  rawIntentScore: number;
  intentMargin: number;
  intentEvidenceCount: number;
  contextualFlowAnalysis: string;
  intentDecomposition: IntentDecomposition;
  scoredCandidates: CandidateIntent[];
  rejectedCandidates: { intent: string; reason: string }[];
  groundingScore: number;
}

const REQUEST_ACT_RE = /\b(?:request(?:ing|s|ed)?|ask(?:ing|s|ed)?|please|seek(?:ing|s)?|petition(?:ing|s)?|recommend(?:s|ing|ed)?|urge(?:s|d)?|appeal(?:ing|s)?|claim(?:ing|s|ed)?|demand(?:ing|s|ed)?|propose(?:s|d)?|require(?:s|d)?|apply(?:ing)?\s+for|submit(?:ting)?\s+(?:my|an|this)?\s*application|decided\s+to|organized\s+(?:an?\s+)?initiative\s+to|agreed\s+to\s+establish|would\s+like\s+to\s+(?:ask|request|confirm|clarify)|could\s+you|need\s+(?:an?|to))\b/i;
const ACTION_VERB_RE = /\b(?:walked|paired|debugged|built|shipped|cleared|planted|gathered|contacted|submitted|applied|authored|wrote|prepared|purchased|organized|collected|cataloged|completed|established|reviewed|investigated|conducted|tested|resolved|reported|filed|uploaded|met|agreed|worked|maintained|tutored|visited|delivered)\b/i;
const GOAL_CLAUSE_RE = /\b(?:so\s+that|in\s+order\s+to|enabling\s+(?:me|us|them)|allow(?:ing)?\s+(?:me|us|them)\s+to|aim(?:ing|s)?\s+to|to\s+(?:relieve|ensure|restore|resolve|clarify|confirm|establish|protect|complete|capture|expand|receive|obtain|prevent))\b/i;

function synthesizeDynamicFlow(narrative: StructuredNarrative, domain: DocumentDomain): string {
  const situation = narrative.narrativeArc.initialSituation;
  const action = narrative.actionsTaken[0];
  const request = narrative.immediateRequests[0];
  const outcome = narrative.desiredOutcomes[narrative.desiredOutcomes.length - 1];

  const parts: string[] = [];
  if (situation) parts.push(`Starting from ${situation.charAt(0).toLowerCase() + situation.slice(1).replace(/\.$/, '')},`);
  else parts.push(`Within this ${domain.toLowerCase()} scenario,`);
  if (action) parts.push(`actions included ${action.charAt(0).toLowerCase() + action.slice(1).replace(/\.$/, '')}.`);
  if (request) parts.push(`The primary request is ${request.charAt(0).toLowerCase() + request.slice(1).replace(/\.$/, '')}.`);
  else if (outcome) parts.push(`The overarching aim centers on ${outcome.charAt(0).toLowerCase() + outcome.slice(1).replace(/\.$/, '')}.`);
  return parts.join(' ');
}

function extractOpenDomainIntent(
  sents: IndexedSentence[],
  narrative: StructuredNarrative,
  domain: DocumentDomain
): { primary: string; secondary: string[]; evidenceCount: number; hasExplicitRequest: boolean } {
  const reqSents = sents.filter(s => REQUEST_ACT_RE.test(s.text) || s.text.trim().endsWith('?'));
  const actSents = sents.filter(s => ACTION_VERB_RE.test(s.text));
  const goalSents = sents.filter(s => GOAL_CLAUSE_RE.test(s.text));
  const candidates: string[] = [];

  for (const rs of reqSents) {
    const txt = rs.text.trim();
    const m = txt.match(/\b(?:am\s+writing\s+to\s+(?:formally\s+)?(?:submit\s+(?:my|an|this)?\s*application\s+for|request|report|document|appeal)|request(?:ing)?|seeking|petitioning(?:\s+the\s+[^.;,]{1,35})?\s+to|recommends?\s+(?:approving)?|applying\s+for|claiming|proposing|asking\s+(?:for|to)|decided\s+to|organized\s+(?:an?\s+)?initiative\s+to|agreed\s+to\s+establish|please)\s+([^.;!?]{8,95})/i);
    if (m) {
      const phrase = m[1].trim().replace(/^[,.\s]+|[,.\s]+$/g, '');
      const leadFull = m[0].toLowerCase();
      const lead = leadFull.split(/\s+/)[0];
      let label: string;
      if (leadFull.includes('application for') || lead === 'applying') label = `Applying for ${phrase}`;
      else if (lead === 'seeking') label = `Seeking ${phrase}`;
      else if (lead === 'claiming') label = `Claiming ${phrase}`;
      else if (lead.startsWith('recommend')) label = `Recommending ${phrase}`;
      else if (lead === 'proposing') label = `Proposing ${phrase}`;
      else if (lead === 'petitioning') label = `Petitioning to ${phrase}`;
      else if (lead === 'decided') label = `Working to ${phrase}`;
      else if (lead === 'organized') label = `Organizing initiative to ${phrase}`;
      else if (lead === 'agreed') label = `Establishing ${phrase}`;
      else if (/report|document/i.test(leadFull)) label = `Reporting / Documenting ${phrase}`;
      else if (lead === 'please' && /^(?:issue|approve|provide|send|refund|grant|review|clarify|confirm|process|cancel|update|fix|resolve)\b/i.test(phrase)) {
        label = `Requesting to ${phrase.charAt(0).toLowerCase() + phrase.slice(1)}`;
      } else {
        label = `Requesting ${phrase}`;
      }
      candidates.push(label.charAt(0).toUpperCase() + label.slice(1));
    } else if (txt.endsWith('?')) {
      candidates.push(`Inquiring: ${txt.slice(0, 90).replace(/\?$/, '')}?`);
    }
  }

  if (candidates.length === 0 && goalSents.length > 0) {
    const lastGoal = goalSents[goalSents.length - 1].text;
    const gm = lastGoal.match(GOAL_CLAUSE_RE);
    if (gm && gm.index !== undefined) {
      const tail = lastGoal.slice(gm.index).replace(/\.$/, '').trim();
      candidates.push(tail.charAt(0).toUpperCase() + tail.slice(1, 95));
    }
  }

  if (candidates.length === 0 && actSents.length > 0) {
    const actTxt = actSents[actSents.length - 1].text.trim();
    const am = actTxt.match(/\b(?:to)\s+([a-z]+\s+[^.;!?]{8,80})/i);
    if (am) {
      const p = am[1].trim().replace(/[,.\s]+$/, '');
      candidates.push(`Working to ${p.charAt(0).toLowerCase() + p.slice(1)}`);
    } else {
      candidates.push(actTxt.slice(0, 95).replace(/\.$/, ''));
    }
  }

  if (candidates.length === 0 && narrative.desiredOutcomes.length > 0) {
    candidates.push(narrative.desiredOutcomes[narrative.desiredOutcomes.length - 1].slice(0, 95));
  }

  if (candidates.length === 0 && sents.length > 0) {
    candidates.push(`Communicating ${domain.toLowerCase()} update: ${sents[0].text.slice(0, 80).replace(/\.$/, '')}`);
  }

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    const low = c.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      unique.push(c);
    }
  }

  return {
    primary: unique[0] || `Communicating ${domain} information`,
    secondary: unique.slice(1, 4),
    evidenceCount: Math.max(1, reqSents.length + actSents.length),
    hasExplicitRequest: reqSents.length > 0
  };
}

export function inferGlobalIntent(
  documentText: string,
  domain: DocumentDomain,
  narrative: StructuredNarrative,
  indexedSentences?: IndexedSentence[]
): IntentInferenceResult {
  const wordCount = documentText.trim().split(/\s+/).filter(Boolean).length;
  const sents: IndexedSentence[] = indexedSentences && indexedSentences.length > 0
    ? indexedSentences
    : narrative.semanticChunks.map((c, idx) => ({
        sentence_id: `sent_${String(idx + 1).padStart(5, '0')}`,
        paragraph_id: 'para_0001',
        section_id: 'sec_001',
        text: c.main_event,
        start_offset: 0,
        end_offset: c.main_event.length,
        temporal_marker: null
      }));

  const extracted = extractOpenDomainIntent(sents, narrative, domain);
  const rawScore = extracted.hasExplicitRequest ? 82 : narrative.actionsTaken.length > 0 ? 72 : 54;
  const margin = extracted.hasExplicitRequest ? 9 : 4;

  const intentConfidence = calibrateProbability({
    rawScore,
    marginToRunnerUp: margin,
    evidenceCount: extracted.evidenceCount,
    wordCount,
    isAmbiguous: !extracted.hasExplicitRequest && narrative.actionsTaken.length === 0,
    groundingVerified: true
  });

  const flow = synthesizeDynamicFlow(narrative, domain);

  const intentDecomposition: IntentDecomposition = {
    globalIntent: extracted.primary,
    secondaryIntentions: extracted.secondary,
    intermediateObjectives: narrative.intermediateObjectives.length > 0
      ? narrative.intermediateObjectives
      : ['Progress through documented scenario events'],
    immediateRequests: narrative.immediateRequests.length > 0
      ? narrative.immediateRequests
      : ['No explicit administrative demand; communicates reflection, update, or observation'],
    supportingActions: narrative.actionsTaken.length > 0
      ? narrative.actionsTaken
      : ['Documented narrative context'],
    finalDesiredOutcome: narrative.desiredOutcomes[narrative.desiredOutcomes.length - 1] || narrative.narrativeArc.resolutionState
  };

  return {
    globalIntent: extracted.primary,
    secondaryIntentions: extracted.secondary,
    intentConfidence,
    rawIntentScore: rawScore,
    intentMargin: margin,
    intentEvidenceCount: extracted.evidenceCount,
    contextualFlowAnalysis: flow,
    intentDecomposition,
    scoredCandidates: [{ intent: extracted.primary, domain, totalScore: rawScore, contextualFlow: flow }],
    rejectedCandidates: [],
    groundingScore: Math.min(96, Math.max(68, rawScore + 8))
  };
}
