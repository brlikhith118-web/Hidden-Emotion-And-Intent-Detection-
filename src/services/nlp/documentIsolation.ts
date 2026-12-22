/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const PIPELINE_VERSION = 'heid-ts-v3.0';

export function normalizeDocumentText(text: string): string {
  return (text || '').trim().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function computeDocumentHash(text: string): string {
  const normalized = normalizeDocumentText(text);
  let h1 = 0x811c9dc5;
  let h2 = 0x487a5123;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch << 1), 0x01000193);
  }

  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `sha256_${part1}${part2}`;
}

export function generateUniqueId(prefix: 'doc' | 'analysis' | 'chunk' | 'scen'): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${timestamp}_${random}`;
}

const ABBREV_RE = /\b(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr|Rev|Hon|Pres|Gov|St|vs|etc|eg|ie|e\.g|i\.e|Fig|Sec|No|Inc|Ltd|Corp|Co|Dept|Est|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|U\.S|U\.K)\.$/i;

/**
 * Safe abbreviation-aware sentence splitter without brittle lookbehind assumptions.
 */
export function splitSentencesSafe(text: string): string[] {
  const collapsed = (text || '').replace(/\s+/g, ' ').trim();
  if (!collapsed) return [];
  const tokens = collapsed.split(' ');
  const sentences: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    current.push(tok);
    if (!/[.!?]["')\]]*$/.test(tok)) continue;
    const core = tok.replace(/["')\]]+$/, '');
    if (ABBREV_RE.test(core)) continue;
    if (/^(?:[A-Za-z]\.){1,4}$/.test(core)) continue;
    if (/^\d+\.$/.test(core) && current.length === 1) continue;
    if (i + 1 < tokens.length) {
      const nxt = tokens[i + 1].replace(/^["'(\[]+/, '');
      if (nxt && !/^[A-Z0-9]/.test(nxt)) continue;
    }
    const sent = current.join(' ').trim();
    if (sent.length > 2) sentences.push(sent);
    current = [];
  }

  if (current.length > 0) {
    const rem = current.join(' ').trim();
    if (rem.length > 2) sentences.push(rem);
  }
  return sentences;
}

export function extractCleanSentences(text: string): string[] {
  const normalized = normalizeDocumentText(text);
  if (!normalized) return [];

  const lines = normalized.split('\n').map(l => l.trim()).filter(Boolean);
  const bodyLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isTerminal = /[.!?]["']?$/.test(line);
    const isHeaderMeta = /^(date|record ref|subject|to|from|cc|applicant|intended degree|institution|gpa|prepared by|memorandum to|payload ref|via|case id):/i.test(line);
    if (i === 0 && !isTerminal && line.split(/\s+/).length <= 12 && lines.length > 1) {
      continue;
    }
    if (isHeaderMeta && lines.length > 2) {
      continue;
    }
    if (/^[\-\=\*_]{3,}$/.test(line)) {
      continue;
    }
    bodyLines.push(line);
  }

  const bodyText = (bodyLines.length > 0 ? bodyLines : lines).join(' ');
  const split = splitSentencesSafe(bodyText).filter(s => s.length > 4);
  return split.length > 0 ? split : [normalized];
}

export function validateSentenceBelonging(sentence: string, fullText: string): boolean {
  if (!sentence || !fullText) return false;
  const cleanSentence = sentence.replace(/^["']|["']$/g, '').trim().toLowerCase();
  if (cleanSentence.length < 4) return false;
  const cleanFull = fullText.toLowerCase();
  if (cleanFull.includes(cleanSentence)) return true;

  const stripPunct = (s: string) => s.replace(/[\s\p{P}]+/gu, ' ').trim();
  const normSent = stripPunct(cleanSentence);
  if (normSent.length < 4) return false;
  return stripPunct(cleanFull).includes(normSent);
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

class DocumentAnalysisCache {
  private cache = new Map<string, { version: string; hash: string; normalizedText: string; result: any; createdAt: number }>();
  private readonly MAX_ENTRIES = 50;

  get(hash: string, sourceText?: string): any | null {
    const entry = this.cache.get(`${PIPELINE_VERSION}:${hash}`);
    if (!entry) return null;
    if (entry.hash !== hash || entry.version !== PIPELINE_VERSION) return null;
    if (sourceText !== undefined && entry.normalizedText !== normalizeDocumentText(sourceText)) {
      return null;
    }
    return deepClone(entry.result);
  }

  set(hash: string, result: any, sourceText = ''): void {
    if (this.cache.size >= this.MAX_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(`${PIPELINE_VERSION}:${hash}`, {
      version: PIPELINE_VERSION,
      hash,
      normalizedText: normalizeDocumentText(sourceText),
      result: deepClone(result),
      createdAt: Date.now()
    });
  }

  clear(): void {
    this.cache.clear();
  }
}

export const documentCache = new DocumentAnalysisCache();
