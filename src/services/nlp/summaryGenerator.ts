/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DocumentDomain, ExecutiveSummaryBreakdown } from '../../types';
import { StructuredNarrative } from './semanticExtractor';
import { extractCleanSentences } from './documentIsolation';

export function generateExecutiveSummary(
  documentText: string,
  domain: DocumentDomain,
  globalIntent: string,
  narrative: StructuredNarrative,
  wordCount: number
): ExecutiveSummaryBreakdown {
  const sentences = extractCleanSentences(documentText);
  const firstSent = sentences[0] || documentText.trim();
  const lastSent = sentences[sentences.length - 1] || firstSent;

  const whatHappened = narrative.narrativeArc.initialSituation || firstSent;
  const whyItHappened = narrative.problemsOrNeeds[0] || 'Context driven by the situation and goals described in the narrative.';
  const whatAuthorWants = narrative.immediateRequests[0] || globalIntent;
  const actionsTaken = narrative.actionsTaken.slice(0, 2).join('; ') || 'Documented key observations and context.';
  const outcomeAchieved = narrative.desiredOutcomes[narrative.desiredOutcomes.length - 1] || lastSent;

  let narrativeSummary: string;
  if (wordCount <= 45) {
    const cleaned = documentText.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    narrativeSummary = `Within the ${domain.toLowerCase()} context, the author states: "${cleaned.endsWith('.') ? cleaned : cleaned + '.'}" The primary objective is ${globalIntent.toLowerCase()}.`;
  } else {
    const cleanWhat = whatHappened.replace(/\.$/, '');
    const cleanWhy = whyItHappened.replace(/\.$/, '');
    const cleanAction = actionsTaken.replace(/\.$/, '');
    const cleanOutcome = outcomeAchieved.replace(/\.$/, '');

    narrativeSummary = `${cleanWhat}. Driven by ${cleanWhy.charAt(0).toLowerCase() + cleanWhy.slice(1)}, key actions included: ${cleanAction.charAt(0).toLowerCase() + cleanAction.slice(1)}. Ultimately, the narrative aims toward ${cleanOutcome.charAt(0).toLowerCase() + cleanOutcome.slice(1)}.`;
  }

  return {
    whatHappened,
    whyItHappened,
    whatAuthorWants,
    actionsTaken,
    outcomeAchieved,
    narrativeSummary
  };
}

export function generateSimpleShortSummary(
  documentText: string,
  domain: DocumentDomain,
  globalIntent: string,
  narrative: StructuredNarrative,
  wordCount: number
): string {
  return generateExecutiveSummary(documentText, domain, globalIntent, narrative, wordCount).narrativeSummary;
}
