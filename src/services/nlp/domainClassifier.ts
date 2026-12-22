/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DocumentDomain } from '../../types';

export interface DomainClassificationResult {
  domain: DocumentDomain;
  confidence: number;
  evidenceKeywords: string[];
  secondaryDomain?: DocumentDomain;
  detectedDomains: { domain: DocumentDomain; confidence: number; evidence: string[] }[];
  allScores: Record<string, number>;
  isUnknown: boolean;
}

interface DomainRule {
  domain: DocumentDomain;
  prototype: string;
  cues: RegExp[];
  negative?: RegExp[];
  weight: number;
}

const DOMAIN_RULES: DomainRule[] = [
  {
    domain: 'Professional Development',
    prototype: 'Career mentorship, engineering internship, onboarding, skill growth, technical learning, coaching, and professional milestones.',
    cues: [
      /\bmentors?\b/i, /\bmentorship\b/i, /\binternships?\b/i, /\binterns?\b/i,
      /\bonboarding\b/i, /\bcodebase\b/i, /\bpull requests?\b/i, /\bsprint demos?\b/i,
      /\bsoftware engineers?\b/i, /\bcareer growth\b/i, /\bpractical skills?\b/i,
      /\bcoaching\b/i, /\bapprenticeship\b/i, /\bprofessional growth\b/i
    ],
    negative: [/\bwhistleblower\b/i, /\btermination\b/i, /\bretaliation\b/i, /\bdispute\b/i],
    weight: 1.35
  },
  {
    domain: 'Personal Relationships',
    prototype: 'Family reunions, relatives, grandparents, parents, siblings, caregiving, household relationships, and shared family traditions.',
    cues: [
      /\bfamily\b/i, /\breunion\b/i, /\brelatives?\b/i, /\bgrandparents?\b/i,
      /\bgrandmother\b/i, /\bgrandfather\b/i, /\bsiblings?\b/i, /\bcousins?\b/i,
      /\baunts?\b/i, /\buncles?\b/i, /\bcaregiving\b/i, /\bcaregiver\b/i,
      /\bchildhood\b/i, /\bloved ones\b/i, /\bfamily tradition\b/i
    ],
    negative: [/\bscholarship\b/i, /\btuition\b/i, /\bmedical bills\b/i],
    weight: 1.35
  },
  {
    domain: 'Community Development',
    prototype: 'Neighborhood volunteering, civic initiatives, community gardens, libraries, park cleanups, riverfront restoration, and local council projects.',
    cues: [
      /\bcommunity\b/i, /\blibrary\b/i, /\bvolunteers?\b/i, /\bvolunteering\b/i,
      /\bneighborhood\b/i, /\bneighbors?\b/i, /\bdonations?\b/i, /\breading room\b/i,
      /\bcivic\b/i, /\bnonprofit\b/i, /\briverside\b/i, /\briverfront\b/i,
      /\brestoration\b/i, /\bcleanup\b/i, /\bpark\b/i, /\bgarden(ing)?\b/i,
      /\borchard\b/i, /\bvacant lots?\b/i, /\bcity council\b/i
    ],
    weight: 1.35
  },
  {
    domain: 'Education',
    prototype: 'Student academic progress, university degree, scholarships, tuition, financial aid, GPA, curriculum, classrooms, and faculty evaluations.',
    cues: [
      /\bschools?\b/i, /\bstudents?\b/i, /\bteachers?\b/i, /\bprofessors?\b/i,
      /\bcurriculum\b/i, /\bclassrooms?\b/i, /\bacademic\b/i, /\bexams?\b/i,
      /\bsyllabus\b/i, /\btuition\b/i, /\buniversity\b/i, /\bcolleges?\b/i,
      /\bscholarships?\b/i, /\bfinancial aid\b/i, /\bfellowships?\b/i,
      /\bgpa\b/i, /\bdegree\b/i, /\bhonors\b/i, /\bgrading\b/i
    ],
    negative: [/\bcontribution imbalance\b/i, /\bcommit-history\b/i, /\bteammates?\b/i],
    weight: 1.3
  },
  {
    domain: 'HR & Workplace',
    prototype: 'Employment disputes, HR grievances, workplace conflict, manager reviews, salary, retaliation, whistleblower complaints, and team workload imbalance.',
    cues: [
      /\b(human resources|people operations|employee relations)\b/i,
      /\bemployee\b/i, /\bmanager\b/i, /\bsupervisor\b/i, /\bworkplace\b/i,
      /\bperformance review\b/i, /\bwhistleblower\b/i, /\bretaliation\b/i,
      /\bseverance\b/i, /\bhostile work\b/i, /\bcontribution imbalance\b/i,
      /\bteammates?\b/i, /\bcommit-history\b/i, /\bworkload\b/i, /\bsalary\b/i
    ],
    weight: 1.4
  },
  {
    domain: 'Medical & Health',
    prototype: 'Clinical symptoms, patient diagnosis, doctor or specialist visits, medical tests, hospital care, cardiology, oncology, or health prognosis.',
    cues: [
      /\bdoctor\b/i, /\bphysicians?\b/i, /\bclinical\b/i, /\bclinics?\b/i,
      /\bsymptoms?\b/i, /\bdiagnosis\b/i, /\bdiagnostic\b/i, /\becg\b/i,
      /\bblood panel\b/i, /\bmedical\b/i, /\bhealthcare\b/i, /\bhospitals?\b/i,
      /\boncology\b/i, /\bcardiology\b/i, /\bchemotherapy\b/i, /\bprognosis\b/i,
      /\bprescription\b/i, /\btherapeutics?\b/i, /\bspecialist referral\b/i
    ],
    weight: 1.35
  },
  {
    domain: 'Customer Support',
    prototype: 'Customer service issues, defective or damaged products, order refunds, return labels, enterprise outages, SLA compliance, or billing support.',
    cues: [
      /\bcustomer support\b/i, /\bhelpdesk\b/i, /\bticket\b/i, /\brefund\b/i,
      /\bdefective\b/i, /\bdamaged\b/i, /\bcracked\b/i, /\bleaking\b/i,
      /\breturn label\b/i, /\border #\d+/i, /\bappliance\b/i, /\bwarranty\b/i,
      /\boutages?\b/i, /\bsla\b/i, /\bdowntime\b/i, /\blatency\b/i, /\bcheckout timeouts?\b/i
    ],
    negative: [/\btrain\b/i, /\brail\b/i, /\bflight\b/i, /\bairline\b/i, /\bstation\b/i],
    weight: 1.3
  },
  {
    domain: 'Legal & Contract',
    prototype: 'Contracts, breach of covenant, default notices, cure periods, arbitration, legal counsel, litigation, and escrow compliance.',
    cues: [
      /\bcontract\b/i, /\bbreach\b/i, /\bdefault notice\b/i, /\bnotice of default\b/i,
      /\bcure period\b/i, /\barbitration\b/i, /\blegal counsel\b/i, /\blitigation\b/i,
      /\bescrow\b/i, /\bcovenants?\b/i, /\bliquidated damages\b/i, /\btermination rights\b/i
    ],
    weight: 1.35
  },
  {
    domain: 'Banking & Finance',
    prototype: 'Bank accounts, unauthorized transactions, wire transfers, fraud, chargebacks, insurance claims, payroll ledgers, and pay stubs.',
    cues: [
      /\bbank(ing)?\b/i, /\bunauthorized transactions?\b/i, /\bwire transfers?\b/i,
      /\bchargebacks?\b/i, /\boverdraft\b/i, /\bledgers?\b/i, /\bpay stub\b/i,
      /\bdirect deposit\b/i, /\bpayroll\b/i, /\bovertime\b/i, /\bfraud\b/i,
      /\binsurance\b/i, /\bdeductible\b/i, /\bpremium\b/i, /\binvoice\b/i
    ],
    weight: 1.35
  },
  {
    domain: 'Housing & Real Estate',
    prototype: 'Tenant and landlord notices, apartment leases, rent, security deposits, eviction, and property maintenance repairs.',
    cues: [
      /\btenants?\b/i, /\blandlords?\b/i, /\bleases?\b/i, /\brent(al)?\b/i,
      /\beviction\b/i, /\bsecurity deposits?\b/i, /\bapartments?\b/i, /\bmaintenance request\b/i
    ],
    weight: 1.3
  },
  {
    domain: 'Travel & Transportation',
    prototype: 'Airlines, flights, trains, rail transit, stations, missed connections, lost baggage, delays, and passenger reimbursement claims.',
    cues: [
      /\bflights?\b/i, /\bairlines?\b/i, /\bbaggage\b/i, /\bluggage\b/i,
      /\bairport\b/i, /\bboarding pass\b/i, /\bitinerary\b/i, /\blayover\b/i,
      /\btrains?\b/i, /\brail(way)?\b/i, /\bstation\b/i, /\bpassenger\b/i,
      /\bmissed connection\b/i, /\breplacement ticket\b/i, /\bsignaling failure\b/i
    ],
    weight: 1.4
  },
  {
    domain: 'Personal Experiences',
    prototype: 'Personal reflections, life milestones, celebrations, achievements, memoirs, and personal gratitude narratives.',
    cues: [
      /\bmemoir\b/i, /\bpersonal journey\b/i, /\bgratitude journal\b/i,
      /\bcelebration\b/i, /\bmilestone\b/i, /\bachievement\b/i
    ],
    weight: 1.05
  }
];

function tfidfCosine(a: string, b: string): number {
  const toksA = a.toLowerCase().match(/[a-z]{3,}/g) || [];
  const toksB = b.toLowerCase().match(/[a-z]{3,}/g) || [];
  if (toksA.length === 0 || toksB.length === 0) return 0;
  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of toksA) freqA.set(t, (freqA.get(t) || 0) + 1);
  for (const t of toksB) freqB.set(t, (freqB.get(t) || 0) + 1);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of freqA) {
    normA += v * v;
    if (freqB.has(k)) dot += v * (freqB.get(k) || 0);
  }
  for (const v of freqB.values()) normB += v * v;
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export function classifyDocumentDomain(text: string): DomainClassificationResult {
  const normalized = (text || '').toLowerCase();
  const allScores: Record<string, number> = {};
  const evidenceMap: Record<string, string[]> = {};

  for (const rule of DOMAIN_RULES) {
    let cueScore = 0;
    const matchedEvidence: string[] = [];

    for (const rx of rule.cues) {
      const globalRx = new RegExp(rx.source, rx.flags.includes('g') ? rx.flags : rx.flags + 'g');
      const matches = normalized.match(globalRx);
      if (matches) {
        cueScore += Math.min(6, matches.length * 2.0);
        matchedEvidence.push(matches[0].toLowerCase());
      }
    }

    if (rule.domain === 'Medical & Health') {
      const clinicalPatient = /\b(the|a|as a|outpatient|inpatient|patient's|patients)\s+patient|\bpatient\s+(chart|records|care|history|retrospective|clinical)/i;
      if (clinicalPatient.test(normalized)) {
        cueScore += 3.0;
        matchedEvidence.push('patient');
      }
    }

    const sim = tfidfCosine(normalized, rule.prototype);
    let score = cueScore + sim * 8.0;

    if (rule.negative) {
      for (const negRx of rule.negative) {
        if (negRx.test(normalized)) score *= 0.45;
      }
    }

    allScores[rule.domain] = Math.round(score * rule.weight * 10) / 10;
    evidenceMap[rule.domain] = Array.from(new Set(matchedEvidence));
  }

  const sorted = Object.entries(allScores).sort((a, b) => b[1] - a[1]);
  const [topDomainName, topScore] = sorted[0];

  if (topScore < 2.5) {
    return {
      domain: 'General Communication',
      confidence: 48.0,
      evidenceKeywords: [],
      detectedDomains: [{ domain: 'Other / Unknown', confidence: 48.0, evidence: [] }],
      allScores,
      isUnknown: true
    };
  }

  const detectedDomains = sorted
    .filter(([, sc]) => sc >= Math.max(2.5, topScore * 0.48))
    .slice(0, 3)
    .map(([dom, sc]) => ({
      domain: dom as DocumentDomain,
      confidence: Math.min(94.0, Math.max(48.0, Math.round((54 + sc * 2.4) * 10) / 10)),
      evidence: evidenceMap[dom] || []
    }));

  const topDomain = topDomainName as DocumentDomain;
  const secondary = detectedDomains[1]?.domain;
  const runnerScore = sorted[1]?.[1] || 0;
  const margin = topScore - runnerScore;
  const confidence = Math.min(94.0, Math.max(52.0, 60.0 + Math.min(26.0, margin * 1.8) + Math.min(6.0, topScore * 0.2)));

  return {
    domain: topDomain,
    confidence: Math.round(confidence * 10) / 10,
    evidenceKeywords: evidenceMap[topDomain] || [],
    secondaryDomain: secondary,
    detectedDomains,
    allScores,
    isUnknown: false
  };
}
