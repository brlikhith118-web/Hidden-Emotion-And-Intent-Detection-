/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { generateUniqueId, normalizeDocumentText, splitSentencesSafe } from './documentIsolation';

export interface IndexedSentence {
  sentence_id: string;
  paragraph_id: string;
  section_id: string;
  text: string;
  start_offset: number;
  end_offset: number;
  temporal_marker: string | null;
}

export interface SegmentedScenario {
  scenario_id: string;
  title: string;
  section_ids: string[];
  paragraph_ids: string[];
  sentence_ids: string[];
  sentences: IndexedSentence[];
  text: string;
  boundary_confidence: number;
  boundary_ambiguous: boolean;
  boundary_notes: string[];
}

const HEADER_META_RE = /^(date|record ref|subject|to|from|cc|applicant|intended degree|institution|gpa|prepared by|memorandum to|payload ref|via|case id|ticket #?|patient id|order #?)\s*:/i;
const EXPLICIT_SCENARIO_RE = /^(?:#{1,4}\s*)?(?:scenario|case|incident|story|narrative|vignette|section|part|entry|patient|ticket|complaint|dispute|document|exhibit)\s*(?:#?\d+|[A-Z]\b|[IVX]+\b)?\s*[:\-\u2014]?/i;
const DIVIDER_RE = /^[\-\=\*_]{3,}\s*$/;
const DISCOURSE_CONTINUATION_RE = /^(?:however|furthermore|moreover|in addition|additionally|meanwhile|subsequently|consequently|therefore|nevertheless|nonetheless|following\s+that|following\s+this|despite\s+(?:this|that|multiple|several)|after\s+(?:this|that|several)|later|by\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|then)|in\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)|during\s+(?:this|that|january|february|march|april|may|june|july|august|september|october|november|december)|while\s+(?:maintaining|working|your|the)|before\s+leaving|looking\s+back|over\s+time|seeing\s+(?:families|dozens|children)|awarding\s+this|this\s+(?:repeated|pattern|unilateral|communication|project|issue)|these\s+(?:symptoms|changes|measures)|our\s+(?:biggest|teams|volunteers|facilities)|according\s+to\s+my)\b/i;

const CHRONO_RE = /\b((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|(?:in|by|during|since|from|until)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|\d{4})|(?:on|last)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:over\s+the\s+(?:past|last|next)|for\s+(?:nearly|the\s+past)|within|after|before)\s+(?:\w+\s+){0,3}(?:days?|weeks?|months?|years?|hours?|weekends?|saturdays?|quarters?)|phase\s+\d+|day\s+\d+|initially|subsequently|meanwhile|eventually|finally|looking\s+back|before\s+leaving|on\s+my\s+first\s+day|over\s+time)\b/i;

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'has', 'had',
  'was', 'were', 'are', 'is', 'be', 'been', 'being', 'their', 'they', 'them',
  'into', 'about', 'would', 'could', 'should', 'there', 'which', 'will',
  'when', 'where', 'while', 'what', 'who', 'than', 'then', 'also', 'very', 'our', 'your'
]);

function isLikelyHeading(line: string): boolean {
  const s = line.trim();
  if (!s || DIVIDER_RE.test(s) || HEADER_META_RE.test(s)) return false;
  if (s.startsWith('#')) return true;
  const words = s.split(/\s+/);
  if (words.length > 14 || s.length > 110 || /[.!?]["']?$/.test(s)) return false;
  if (EXPLICIT_SCENARIO_RE.test(s) && words.length <= 12) return true;
  if (words.length <= 10 && !s.endsWith(',') && !s.endsWith(';')) {
    const titleWords = words.filter(w => /^[A-Z]/.test(w) || /^(of|the|and|in|for|to|a|an|by|on|with|vs|&|-)$/i.test(w)).length;
    if (titleWords >= Math.max(2, Math.floor(words.length * 0.7))) return true;
  }
  return false;
}

function contentTokens(text: string): Set<string> {
  const words = (text.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOPWORDS.has(w));
  return new Set(words);
}

function jaccardAndCosine(a: string, b: string): number {
  const toksA = (a.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOPWORDS.has(w));
  const toksB = (b.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOPWORDS.has(w));
  if (toksA.length === 0 || toksB.length === 0) return 0;

  const setA = new Set(toksA);
  const setB = new Set(toksB);
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter++;
  const jaccard = inter / Math.max(1, setA.size + setB.size - inter);

  const fA = new Map<string, number>();
  const fB = new Map<string, number>();
  for (const w of toksA) fA.set(w, (fA.get(w) || 0) + 1);
  for (const w of toksB) fB.set(w, (fB.get(w) || 0) + 1);
  let dot = 0;
  let nA = 0;
  let nB = 0;
  for (const [k, v] of fA) {
    nA += v * v;
    if (fB.has(k)) dot += v * (fB.get(k) || 0);
  }
  for (const v of fB.values()) nB += v * v;
  const cos = nA > 0 && nB > 0 ? dot / (Math.sqrt(nA) * Math.sqrt(nB)) : 0;
  return 0.72 * cos + 0.28 * jaccard;
}

export function segmentDocumentIntoScenarios(documentText: string): {
  scenarios: SegmentedScenario[];
  allSentences: IndexedSentence[];
} {
  const normalized = normalizeDocumentText(documentText);
  if (!normalized) return { scenarios: [], allSentences: [] };

  const rawParas = normalized.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const logicalBlocks: { text: string; isHeading: boolean; isDivider: boolean }[] = [];

  for (const block of rawParas) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1) {
      if (lines[0]) {
        logicalBlocks.push({
          text: lines[0],
          isHeading: isLikelyHeading(lines[0]),
          isDivider: DIVIDER_RE.test(lines[0])
        });
      }
      continue;
    }

    let bodyAcc: string[] = [];
    for (const ln of lines) {
      if (DIVIDER_RE.test(ln)) {
        if (bodyAcc.length) {
          logicalBlocks.push({ text: bodyAcc.join(' '), isHeading: false, isDivider: false });
          bodyAcc = [];
        }
        logicalBlocks.push({ text: ln, isHeading: true, isDivider: true });
      } else if (HEADER_META_RE.test(ln)) {
        if (bodyAcc.length) {
          logicalBlocks.push({ text: bodyAcc.join(' '), isHeading: false, isDivider: false });
          bodyAcc = [];
        }
        logicalBlocks.push({ text: ln, isHeading: false, isDivider: false });
      } else if (isLikelyHeading(ln)) {
        if (bodyAcc.length) {
          logicalBlocks.push({ text: bodyAcc.join(' '), isHeading: false, isDivider: false });
          bodyAcc = [];
        }
        logicalBlocks.push({ text: ln, isHeading: true, isDivider: false });
      } else {
        bodyAcc.push(ln);
      }
    }
    if (bodyAcc.length) {
      logicalBlocks.push({ text: bodyAcc.join(' '), isHeading: false, isDivider: false });
    }
  }

  let sectionIdx = 1;
  let paraIdx = 0;
  let sentIdx = 0;
  let cursor = 0;
  const allSentences: IndexedSentence[] = [];

  interface Unit {
    section_id: string;
    heading: string | null;
    hasExplicitHeader: boolean;
    hasMetaBlock: boolean;
    paragraph_ids: string[];
    sentences: IndexedSentence[];
    text: string;
    rawBody: string;
  }

  const units: Unit[] = [];
  let pendingMeta: { paraId: string; text: string; sents: IndexedSentence[] }[] = [];
  let pendingHeading: string | null = null;
  let currentSecId = 'sec_001';

  for (const blk of logicalBlocks) {
    if (blk.isDivider) {
      sectionIdx++;
      currentSecId = `sec_${String(sectionIdx).padStart(3, '0')}`;
      pendingHeading = `Section ${sectionIdx}`;
      continue;
    }

    if (blk.isHeading) {
      if (units.length > 0 || pendingMeta.length > 0) {
        sectionIdx++;
        currentSecId = `sec_${String(sectionIdx).padStart(3, '0')}`;
      }
      pendingHeading = blk.text.replace(/^#+\s*/, '').trim();
      continue;
    }

    paraIdx++;
    const paraId = `para_${String(paraIdx).padStart(4, '0')}`;
    const sTexts = splitSentencesSafe(blk.text);
    const blkSents: IndexedSentence[] = [];

    for (const st of sTexts) {
      if (st.length <= 3) continue;
      sentIdx++;
      const foundIdx = normalized.indexOf(st, cursor);
      const startOff = foundIdx >= 0 ? foundIdx : cursor;
      const endOff = startOff + st.length;
      if (foundIdx >= 0) cursor = endOff;
      const tm = st.match(CHRONO_RE);
      const indexed: IndexedSentence = {
        sentence_id: `sent_${String(sentIdx).padStart(5, '0')}`,
        paragraph_id: paraId,
        section_id: currentSecId,
        text: st,
        start_offset: startOff,
        end_offset: endOff,
        temporal_marker: tm ? tm[1] : null
      };
      blkSents.push(indexed);
      allSentences.push(indexed);
    }

    if (HEADER_META_RE.test(blk.text) || (/^(dear|hello|hi|to whom it may concern)\b/i.test(blk.text) && blk.text.split(/\s+/).length <= 10)) {
      pendingMeta.push({ paraId, text: blk.text, sents: blkSents });
      continue;
    }

    const combinedParaIds = [...pendingMeta.map(m => m.paraId), paraId];
    const combinedSents = [...pendingMeta.flatMap(m => m.sents), ...blkSents];
    const combinedText = [...pendingMeta.map(m => m.text), blk.text].join(' ');

    units.push({
      section_id: currentSecId,
      heading: pendingHeading,
      hasExplicitHeader: Boolean(pendingHeading && (EXPLICIT_SCENARIO_RE.test(pendingHeading) || pendingHeading.startsWith('Section '))) || pendingMeta.length >= 2,
      hasMetaBlock: pendingMeta.length >= 1,
      paragraph_ids: combinedParaIds,
      sentences: combinedSents,
      text: combinedText,
      rawBody: blk.text
    });
    pendingMeta = [];
    pendingHeading = null;
  }

  if (pendingMeta.length > 0 && units.length > 0) {
    const last = units[units.length - 1];
    last.paragraph_ids.push(...pendingMeta.map(m => m.paraId));
    last.sentences.push(...pendingMeta.flatMap(m => m.sents));
    last.text += ' ' + pendingMeta.map(m => m.text).join(' ');
  }

  if (units.length === 0) {
    const fallbackSents = allSentences.length > 0
      ? allSentences
      : [{
          sentence_id: 'sent_00001',
          paragraph_id: 'para_0001',
          section_id: 'sec_001',
          text: normalized,
          start_offset: 0,
          end_offset: normalized.length,
          temporal_marker: null
        }];
    return {
      scenarios: [{
        scenario_id: 'scen_001',
        title: pendingHeading || 'Scenario 1',
        section_ids: ['sec_001'],
        paragraph_ids: ['para_0001'],
        sentence_ids: fallbackSents.map(s => s.sentence_id),
        sentences: fallbackSents,
        text: normalized,
        boundary_confidence: 0.95,
        boundary_ambiguous: false,
        boundary_notes: []
      }],
      allSentences: fallbackSents
    };
  }

  const groups: number[][] = [[0]];
  const boundaryNotes: string[] = [];
  let anyAmbiguous = false;

  for (let i = 1; i < units.length; i++) {
    const prev = units[i - 1];
    const curr = units[i];
    const continuity = jaccardAndCosine(prev.rawBody, curr.rawBody);
    const prevToks = contentTokens(prev.rawBody);
    const currToks = contentTokens(curr.rawBody);
    const startsDiscourse = DISCOURSE_CONTINUATION_RE.test(curr.rawBody.trim());
    const explicitSplit = curr.hasExplicitHeader || (curr.hasMetaBlock && curr.section_id !== prev.section_id);
    const headingShift = Boolean(curr.heading) && continuity < 0.16 && !startsDiscourse;
    const samePov = /\b(i|my|me|we|our|us)\b/i.test(prev.rawBody) && /\b(i|my|me|we|our|us)\b/i.test(curr.rawBody);

    if (explicitSplit || headingShift) {
      groups.push([i]);
    } else if (startsDiscourse) {
      groups[groups.length - 1].push(i);
    } else if (continuity < 0.035 && !samePov && prevToks.size >= 8 && currToks.size >= 8) {
      groups.push([i]);
    } else if (continuity < 0.02 && prevToks.size >= 12 && currToks.size >= 12) {
      groups.push([i]);
    } else {
      if (continuity >= 0.035 && continuity < 0.085 && !samePov && prevToks.size >= 8 && currToks.size >= 8 && !curr.heading) {
        anyAmbiguous = true;
        boundaryNotes.push(`Moderate semantic shift (continuity=${continuity.toFixed(2)}) between paragraphs; kept merged with boundary uncertainty flagged.`);
      }
      groups[groups.length - 1].push(i);
    }
  }

  const scenarios: SegmentedScenario[] = groups.map((idxList, gIdx) => {
    const sNum = gIdx + 1;
    const scId = `scen_${String(sNum).padStart(3, '0')}`;
    const secIds = Array.from(new Set(idxList.map(k => units[k].section_id)));
    const paraIds = idxList.flatMap(k => units[k].paragraph_ids);
    const sents = idxList.flatMap(k => units[k].sentences);
    const text = idxList.map(k => units[k].text).join('\n\n');
    const firstHeading = idxList.map(k => units[k].heading).find(Boolean);

    return {
      scenario_id: scId,
      title: firstHeading || `Scenario ${sNum}`,
      section_ids: secIds,
      paragraph_ids: paraIds,
      sentence_ids: sents.map(s => s.sentence_id),
      sentences: sents,
      text,
      boundary_confidence: anyAmbiguous && groups.length === 1 ? 0.58 : 0.92,
      boundary_ambiguous: anyAmbiguous && groups.length === 1,
      boundary_notes: anyAmbiguous && groups.length === 1 ? boundaryNotes : []
    };
  });

  // Ensure generateUniqueId import isn't unused if needed later
  void generateUniqueId;

  return { scenarios, allSentences };
}
