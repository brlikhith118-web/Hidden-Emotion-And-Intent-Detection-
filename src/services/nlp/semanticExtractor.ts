/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DocumentDomain, SemanticChunk } from '../../types';
import { extractCleanSentences, generateUniqueId } from './documentIsolation';

export interface StructuredNarrative {
  semanticChunks: SemanticChunk[];
  timeline: {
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
  problemsOrNeeds: string[];
  actionsTaken: string[];
  immediateRequests: string[];
  intermediateObjectives: string[];
  desiredOutcomes: string[];
  localIntents: string[];
  globalObjective: string;
  narrativeArc: {
    initialSituation: string;
    centralChallenge: string;
    turningPoint: string;
    resolutionState: string;
  };
}

function splitIntoChunks(text: string): string[] {
  const rawBlocks = text
    .trim()
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 15);

  if (rawBlocks.length >= 2) {
    return rawBlocks;
  }

  const sentences = extractCleanSentences(text);
  if (sentences.length <= 3) {
    return sentences.length > 0 ? [sentences.join(' ')] : [text];
  }

  const chunks: string[] = [];
  const targetChunks = Math.min(4, Math.max(2, Math.ceil(sentences.length / 2)));
  const chunkSize = Math.max(1, Math.ceil(sentences.length / targetChunks));
  for (let i = 0; i < sentences.length; i += chunkSize) {
    chunks.push(sentences.slice(i, i + chunkSize).join(' '));
  }
  return chunks;
}

const PROBLEM_PATTERN = /\b(overwhelmed|worried|failed|broke|glitch|barrier|hardship|disrepair|debris|weeds|dumping|imbalance|missed|uncompiled|discomfort|fatigue|risk|cracked|leaking|delay|cancelled|discrepancy|breach|default|outage|timeout|difficult|problem|issue|concern|ache|missed|apart|unable|no replacement|nobody has|never|deficit|shortage|strain)\b/i;
const ACTION_PATTERN = /\b(walked|paired|debugged|moved|designing|shipped|leading|worked|working|gathered|shared|sitting|agreed|met|decided|cleared|built|connected|planted|watching|petitioning|applied|submitting|maintaining|tutoring|visited|contacted|uploaded|authored|wrote|prepared|redistribute|purchased|organized|collected|assembled|cataloged|completed|established|reviewed)\b/i;
const REQUEST_PATTERN = /\b(request|requesting|please|seeking|petitioning|urge|ask|asking|recommend|approv(e|ing)|awarding|expedited|refund|reimbursement|audit|referral|clarification|demanding|need)\b/i;
const OUTCOME_PATTERN = /\b(ready to|contribute|full-time|annual reunion|tradition|every july|orchard|lease|relieve|focus on|complete|expedited appointment|full refund|evaluated fairly|reimbursement|grand opening|restored|achieved|resolved)\b/i;

function conciseClause(sentence: string, maxLen = 135): string {
  const clean = sentence.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 3).trimEnd() + '...';
}

export function extractStructuredNarrative(documentText: string, domain: DocumentDomain): StructuredNarrative {
  const chunks = splitIntoChunks(documentText);
  const allSentences = extractCleanSentences(documentText);
  const totalChunks = chunks.length;
  const semanticChunks: SemanticChunk[] = [];

  const allEntities = {
    persons: new Set<string>(),
    organizations: new Set<string>(),
    locations: new Set<string>(),
    concepts: new Set<string>()
  };

  const allProblems: string[] = [];
  const allActions: string[] = [];
  const allRequests: string[] = [];
  const allIntermediate: string[] = [];
  const allOutcomes: string[] = [];
  const allLocalIntents: string[] = [];

  const emotionCueWords = [
    'happy', 'happiness', 'joy', 'joyful', 'excited', 'excitement', 'proud', 'pride',
    'grateful', 'gratitude', 'thankful', 'appreciate', 'confident', 'confidence',
    'satisfied', 'satisfaction', 'relieved', 'relief', 'hopeful', 'hope', 'optimistic',
    'warm', 'affection', 'fond', 'nostalgia', 'belonging', 'fulfilled', 'fulfillment',
    'encouraged', 'anxious', 'anxiety', 'worried', 'worry', 'overwhelmed', 'frustrated',
    'frustration', 'unacceptable', 'ache', 'sad', 'disappointed', 'exhausted', 'determined'
  ];

  // Extract domain-agnostic sentence-level requests & actions
  for (const sent of allSentences) {
    if (REQUEST_PATTERN.test(sent)) {
      allRequests.push(conciseClause(sent));
    }
    if (PROBLEM_PATTERN.test(sent)) {
      allProblems.push(conciseClause(sent));
    }
    if (ACTION_PATTERN.test(sent)) {
      allActions.push(conciseClause(sent));
    }
    if (OUTCOME_PATTERN.test(sent)) {
      allOutcomes.push(conciseClause(sent));
    }
  }

  chunks.forEach((chunkText, idx) => {
    const position = Math.round(((idx + 1) / totalChunks) * 100) / 100;
    const chunkSentences = extractCleanSentences(chunkText);
    const lower = chunkText.toLowerCase();

    const persons: string[] = [];
    const orgs: string[] = [];
    const locs: string[] = [];
    const concepts: string[] = [];

    const personMatches = chunkText.match(/\b(mentor|intern|engineer|teammates?|relatives|family|grandparents|grandmother|children|residents|neighbors|volunteers?|applicant|student|patient|doctor|physician|customer|passenger|employee|manager|supervisor|team|squad|coordinator)\b/gi);
    if (personMatches) {
      personMatches.forEach(m => {
        const lm = m.toLowerCase();
        persons.push(lm);
        allEntities.persons.add(lm);
      });
    }

    const orgMatches = chunkText.match(/\b(university|college|committee|board|council|department|clinic|hospital|airline|company|team|squad|faculty|management|support|service|station)\b/gi);
    if (orgMatches) {
      orgMatches.forEach(m => {
        const lm = m.toLowerCase();
        orgs.push(lm);
        allEntities.organizations.add(lm);
      });
    }

    const locMatches = chunkText.match(/\b(lakeside|porch|street|avenue|lot|garden|park|riverfront|riverbank|library|clinic|station|airport|campus|office|room|neighborhood|city)\b/gi);
    if (locMatches) {
      locMatches.forEach(m => {
        const lm = m.toLowerCase();
        locs.push(lm);
        allEntities.locations.add(lm);
      });
    }

    const conceptMatches = chunkText.match(/\b(mentorship|internship|codebase|pull request|api|reunion|tradition|garden|orchard|scholarship|tuition|hardship|symptoms|diagnosis|ecg|refund|return label|contribution|commit-history|reimbursement|delay|cancellation|outage|breach)\b/gi);
    if (conceptMatches) {
      conceptMatches.forEach(m => {
        const lm = m.toLowerCase();
        concepts.push(lm);
        allEntities.concepts.add(lm);
      });
    }

    const chunkProblem = chunkSentences.find(s => PROBLEM_PATTERN.test(s));
    const chunkAction = chunkSentences.find(s => ACTION_PATTERN.test(s));
    const chunkOutcome = chunkSentences.find(s => OUTCOME_PATTERN.test(s) || REQUEST_PATTERN.test(s));

    const problemOrNeed = chunkProblem ? conciseClause(chunkProblem) : 'Establishing context and objectives';
    const actionTaken = chunkAction ? conciseClause(chunkAction) : conciseClause(chunkSentences[0] || chunkText);
    const desiredOutcome = chunkOutcome ? conciseClause(chunkOutcome) : conciseClause(chunkSentences[chunkSentences.length - 1] || chunkText);

    const emotionalWords = emotionCueWords.filter(cue => new RegExp(`\\b${cue}\\b`, 'i').test(lower));

    let localIntent = conciseClause(chunkSentences[0] || chunkText, 100);
    if (idx === 0 && chunkProblem) {
      localIntent = `Context setup: ${conciseClause(chunkProblem, 90)}`;
    } else if (chunkSentences.some(s => REQUEST_PATTERN.test(s))) {
      const req = chunkSentences.find(s => REQUEST_PATTERN.test(s))!;
      localIntent = `Request / goal: ${conciseClause(req, 95)}`;
    } else if (chunkAction) {
      localIntent = `Action step: ${conciseClause(chunkAction, 95)}`;
    }
    allLocalIntents.push(localIntent);

    if (idx > 0 && idx < totalChunks - 1 && chunkAction) {
      allIntermediate.push(conciseClause(chunkAction, 110));
    }

    const mainEvent = conciseClause(chunkSentences[0] || chunkText, 115);

    semanticChunks.push({
      chunk_id: generateUniqueId('chunk'),
      position,
      text: chunkText.slice(0, 320) + (chunkText.length > 320 ? '...' : ''),
      main_event: mainEvent,
      entities: Array.from(new Set([...persons, ...orgs, ...locs, ...concepts])),
      problem_or_need: problemOrNeed,
      action_taken: actionTaken,
      reason_for_action: chunkProblem ? conciseClause(chunkProblem, 110) : 'Advancing the primary objective described in the document',
      desired_outcome: desiredOutcome,
      result: idx === totalChunks - 1 ? desiredOutcome : actionTaken,
      emotional_evidence: emotionalWords,
      local_intent: localIntent
    });
  });

  const timeline = semanticChunks.slice(0, 4).map((chunk, i) => ({
    stage: `Phase ${i + 1}: ${i === 0 ? 'Opening Context' : i === totalChunks - 1 || i === 3 ? 'Outcome & Resolution' : 'Progression & Action'}`,
    description: chunk.main_event,
    impact: chunk.result
  }));

  // Global objective grounded in extracted requests/outcomes/domain
  const primaryRequest = allRequests[0];
  const primaryOutcome = allOutcomes[allOutcomes.length - 1];
  const globalObjective = primaryRequest || primaryOutcome || semanticChunks[semanticChunks.length - 1]?.desired_outcome || `Communicating key perspective in ${domain}`;

  return {
    semanticChunks,
    timeline,
    entities: {
      persons: Array.from(allEntities.persons),
      organizations: Array.from(allEntities.organizations),
      locations: Array.from(allEntities.locations),
      concepts: Array.from(allEntities.concepts)
    },
    problemsOrNeeds: Array.from(new Set(allProblems)).slice(0, 5),
    actionsTaken: Array.from(new Set(allActions)).slice(0, 5),
    immediateRequests: Array.from(new Set(allRequests)).slice(0, 4),
    intermediateObjectives: Array.from(new Set(allIntermediate.length > 0 ? allIntermediate : allActions.slice(0, 2))).slice(0, 4),
    desiredOutcomes: Array.from(new Set(allOutcomes)).slice(0, 4),
    localIntents: allLocalIntents,
    globalObjective,
    narrativeArc: {
      initialSituation: conciseClause(allSentences[0] || documentText, 140),
      centralChallenge: allProblems[0] || 'No acute external conflict reported; narrative centers on constructive progression.',
      turningPoint: allActions[Math.max(0, allActions.length - 1)] || conciseClause(allSentences[Math.floor(allSentences.length / 2)] || documentText, 140),
      resolutionState: primaryRequest || primaryOutcome || conciseClause(allSentences[allSentences.length - 1] || documentText, 140)
    }
  };
}
