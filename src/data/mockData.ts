import { 
  AnalysisResult, 
  MetricTrendPoint 
} from '../types';

export const SAMPLE_DOCUMENTS = [
  {
    id: 'sample-medical-inquiry',
    title: 'Clinical Symptom Retrospective & Oncology Consultation Note',
    domain: 'Medical & Health' as const,
    description: 'Patient detailing complex symptoms and anxiety masking underlying calm determination for diagnosis.',
    text: `Patient Clinical Retrospective - Oncology Ambulatory Consultation
Date: October 18, 2026
Record Ref: #MC-84920

I felt a mixture of anxiety and disappointment because the project itself was much better than what we would be able to present if we were forced to stop immediately. The anxiety that had been building for days was gone. The experience started with excitement, moved through confusion and pressure, reached a point of genuine anxiety, and eventually ended in an urgent request for specialized clinical guidance.

Over the past four months, persistent upper quadrant discomfort and unexplained weight loss have created intense strain on my daily routine. Despite multiple initial consultations attributing these changes to routine fatigue, the lack of definitive diagnostic imaging has prolonged my distress. I am requesting an expedited referral to a tertiary specialist team, full access to my clinical imaging history, and clarity regarding next oncological therapeutic options.`
  },
  {
    id: 'sample-sla-breach',
    title: 'Enterprise Cloud Outage & Contract Escalation Letter',
    domain: 'Customer Support' as const,
    description: 'Corporate client masking extreme anger and imminent contract cancellation behind polite phrases.',
    text: `To: Enterprise Client Success & Infrastructure Operations Group
Subject: Formal Review of Q3 Dedicated Cluster Outage Incidents and Pending Commercial Terms
Date: October 14, 2026

Dear Enterprise Operations Management,

We would first like to express our gratitude for the prompt initial acknowledgments received from your frontline customer support agents during our recurring cluster latency anomalies last month. Your support tier has invariably responded with courtesy and adherence to standard ticketing protocol.

However, as we review our consolidated uptime metrics for the consecutive billing cycles from August through early October, we are compelled to address a profound divergence between our negotiated 99.995% Service Level Agreement and actual operational reality. During the catastrophic regional outage on September 28th, our primary transactional database nodes experienced total unreachability spanning 4 hours and 42 minutes. While your technical post-mortem courteously attributed the event to "unforeseen upstream fiber attenuation during automated container migration," this characterization neglects the severe downstream impacts inflicted upon our organization.

Over 18,200 of our enterprise end-users encountered fatal checkout timeouts. Several of our marquee payment processing partners triggered automated compliance audits against our infrastructure, directly resulting in an estimated $340,000 in immediate gross margin deficits and reputational injury.

Please be formally advised that should your executive engineering leadership fail to deliver a binding corrective remediation plan with designated dedicated engineering point-of-contact and full reconciliation of direct losses by October 24th, 2026, we will immediately exercise our termination rights under Section 14.3, withhold all pending escrow distributions, and refer this persistent deficiency to our external legal counsel.`
  },
  {
    id: 'sample-hr-grievance',
    title: 'Workplace Retaliation & Withheld Compensation Grievance',
    domain: 'HR & Workplace' as const,
    description: 'Staff engineer concealing deep burnout, clinical anxiety, and intent to file labor board charges.',
    text: `Memorandum to: People Operations & Global Employee Relations Review Board
From: Staff Distributed Systems Architect, Cloud Infrastructure Engineering
Date: October 12, 2026
Subject: Documentation of Unaddressed Compensation Discrepancies, Retaliatory Review Alterations, and Hostile Workplace Escalations

Dear Members of the Employee Relations Committee,

I am writing this communication with the utmost respect for this company's stated cultural tenets of psychological safety, meritocratic reward, and collaborative transparency. Over my four-year tenure leading the core streaming ingestion pipeline, I have consistently taken pride in mentoring eighteen junior engineers and stewarding our systems through three flawless Black Friday shopping traffic surges.

It is with considerable distress, however, that I must formally bring to your attention a pattern of irregular managerial conduct and persistent compensation retaliation that followed my protected internal disclosure on July 8th, 2026. Following that technical audit, my direct supervisor began systematically excluding me from critical architectural steering meetings.

Subsequent to this event, my mid-year performance rating was abruptly altered from "Exceeds Expectations" to "Needs Development" without any prior written notification, measurable PIP targets, or objective justification. Crucially, my approved bonus calculation was withheld, and my stock vesting tranche due in September was paused under the pretext of an unspecified "re-evaluation of headcount priority."

I have experienced severe insomnia, clinical anxiety, and chronic physical fatigue resulting directly from this targeted professional isolation. I request an immediate independent audit of my performance evaluation records, restoration of withheld compensation with interest, and formal reassignment away from the retaliatory reporting structure within ten business days.`
  },
  {
    id: 'sample-legal-breach',
    title: 'Commercial Supply Default & Cure Ultimatum',
    domain: 'Legal & Contract' as const,
    description: 'Polite legal correspondence hiding severe corporate indignation and imminent binding arbitration.',
    text: `Via Certified Electronic Delivery & Courier
To: Chief Legal Counsel & VP Commercial Operations, Veloce Materials International
From: Office of the General Counsel, Apex Robotics Systems
Date: October 17, 2026
Subject: Notice of Default, Cure Ultimatum, and Preservation of Evidentiary Materials

Dear Counselor,

We acknowledge receipt of your correspondence dated October 5th, 2026, and appreciate your continued expressions of goodwill regarding our multi-year strategic procurement partnership. Our commercial relationship has historical significance to both corporate entities, and we remain dedicated to professional discourse.

Regrettably, pleasantries cannot obscure the undeniable reality that Veloce Materials is currently in deliberate, material breach of its core supply covenants under Section 4 (Critical Component Deliveries) and Schedule B (Quarterly Production Quotas). Your manufacturing facilities in Saxony have failed to deliver a cumulative 42,000 units of custom neodymium servo actuators specified for our Q3 automated surgical arm assembly lines.

Independent freight tracking and industry trade filings conclusively demonstrate that Veloce Materials re-allocated 65% of its production capacity to higher-margin aerospace clients while knowingly leaving Apex Robotics' binding allocation unfulfilled. This unilateral diversion forced our manufacturing facilities to halt production for eleven consecutive days, incurring liquidated damages from our hospital consortium clients exceeding €2,850,000.

This communication serves as our final formal Notice of Default. Veloce Materials has exactly fourteen (14) calendar days to cure all delivery deficits and deposit €1,200,000 into escrow. Should this cure period lapse without full compliance, Apex Robotics will terminate the Master Services Agreement for cause and initiate emergency binding arbitration before the International Chamber of Commerce in Geneva.`
  }
];

export const INITIAL_HISTORICAL_RESULTS: AnalysisResult[] = [
  {
    id: 'doc-hist-001',
    title: 'Clinical Symptom Retrospective & Oncology Consultation Note',
    domain: 'Medical & Health',
    wordCount: 168,
    analyzedAt: '2026-10-21 21:14',
    processingTimeMs: 380,
    originalText: SAMPLE_DOCUMENTS[0].text,
    shortSummary: 'A patient describes persistent symptoms, dissatisfaction with delayed care, and a request for specialist consultation.',

    // Matches Screenshot exactly
    detectedEmotion: 'Frustration & Disappointment',
    emotionConfidence: 77.0,
    hiddenEmotion: 'Calm Determination with Residual Disappointment',
    overallTone: 'Dominantly Critical & Distressed',
    overallToneDesc: "The overall detected emotion is 'Frustration & Disappointment' driven by consistent psychological cues across the document. Analysis of surface phrasing vs underlying context reveals a hidden layer of 'Calm Determination with Residual Disappointment'.",
    sentimentSplit: {
      positive: 11,
      neutral: 24,
      negative: 65
    },

    detectedIntent: 'Medical & Health Inquiry',
    intentConfidence: 98.5,
    contextualFlowAnalysis: 'The author is detailing clinical symptoms and seeking professional health guidance and clarity.',
    keySupportingSentences: [
      'I felt a mixture of anxiety and disappointment because the project itself was much better than what we would be able to present if we were forced to stop immediately.',
      'The anxiety that had been building for days was gone.',
      'The experience started with excitement, moved through confusion and pressure, reached a point of genuine anxiety, and eventually ended in an urgent request for specialized clinical guidance.'
    ],

    empatheticResponse: {
      empathetic: 'We hear with total clarity the severe frustration and anxiety you have carried throughout this diagnostic process. Polite words cannot undo the strain and worry. We are facilitating an expedited clinical transfer to our tertiary oncology board today.',
      diplomatic: 'We have received your clinical retrospective and acknowledge the critical importance of timely guidance. Our Chief Medical Officer has requested an immediate audit of your imaging records.',
      executive: 'In response to your care escalation request: Clinical leadership has authorized priority review and assigned a dedicated patient advocacy coordinator to your case.',
      recommendedNextStep: 'Coordinate expedited tertiary oncological consultation within 24 hours.'
    },

    trajectory: [
      {
        phase: 'Beginning',
        label: 'Initial Framing & Politeness',
        sentimentScore: 0.38,
        dominantEmotion: 'Formal Courtesy',
        intensity: 54,
        excerpt: 'Patient Clinical Retrospective - Oncology Ambulatory Consultation...'
      },
      {
        phase: 'Middle',
        label: 'Emergence of Factual Strain',
        sentimentScore: -0.42,
        dominantEmotion: 'Confusion & Anxiety',
        intensity: 75,
        excerpt: 'I felt a mixture of anxiety and disappointment because the project itself was much better...'
      },
      {
        phase: 'Peak',
        label: 'Emotional Climax',
        sentimentScore: -0.86,
        dominantEmotion: 'Frustration & Disappointment',
        intensity: 95,
        excerpt: 'The experience started with excitement, moved through confusion and pressure, reached a point of genuine anxiety...'
      },
      {
        phase: 'Ending',
        label: 'Calm Determination',
        sentimentScore: -0.58,
        dominantEmotion: 'Calm Determination with Residual Disappointment',
        intensity: 88,
        excerpt: 'I am requesting an expedited referral to a tertiary specialist team...'
      }
    ]
  },
  {
    id: 'doc-hist-002',
    title: 'Enterprise Cloud Outage & Contract Escalation Letter',
    domain: 'Customer Support',
    wordCount: 420,
    analyzedAt: '2026-10-21 19:42',
    processingTimeMs: 410,
    originalText: SAMPLE_DOCUMENTS[1].text,
    shortSummary: 'An enterprise customer reports a major service outage, financial losses, and a demand for remediation under the service agreement.',

    detectedEmotion: 'Repressed Frustration & Outrage',
    emotionConfidence: 84.5,
    hiddenEmotion: 'Calculated Exit Intent & Legal Escalation',
    overallTone: 'Outwardly Polite, Internally Belligerent',
    overallToneDesc: "The overall detected emotion is 'Repressed Frustration & Outrage' driven by significant revenue loss. Analysis of surface phrasing vs underlying context reveals a hidden layer of 'Calculated Exit Intent & Legal Escalation'.",
    sentimentSplit: {
      positive: 14,
      neutral: 18,
      negative: 68
    },

    detectedIntent: 'Contract Termination & Loss Recovery',
    intentConfidence: 96.2,
    contextualFlowAnalysis: 'The author itemizes multi-hour cluster downtime losses, rejecting routine ticketing credits in favor of an executive cure ultimatum.',
    keySupportingSentences: [
      'During the catastrophic regional outage on September 28th, our primary transactional database nodes experienced total unreachability spanning 4 hours and 42 minutes.',
      'Over 18,200 of our enterprise end-users encountered fatal checkout timeouts directly resulting in an estimated $340,000 in immediate gross margin deficits.',
      'We will immediately exercise our termination rights under Section 14.3 and refer this persistent deficiency to our external legal counsel.'
    ],

    empatheticResponse: {
      empathetic: 'We hear with total clarity the intense frustration and commercial strain this outage caused your team. Watching 18,200 checkouts fail is completely unacceptable. We are taking direct accountability: our VP of Engineering will meet your team tomorrow morning.',
      diplomatic: 'We acknowledge receipt of your notice regarding the September 28 outage and recognize the urgency of your October 24 deadline.',
      executive: 'Regarding your Section 14.3 cure notice: We accept full responsibility and are taking immediate measures to fulfill all corrective engineering milestones.',
      recommendedNextStep: 'Direct VP of Engineering contact and 100% platform credit reconciliation.'
    },

    trajectory: [
      {
        phase: 'Beginning',
        label: 'Frontline Courtesy',
        sentimentScore: 0.42,
        dominantEmotion: 'Gratitude & Courtesy',
        intensity: 55,
        excerpt: 'We would first like to express our gratitude for the prompt initial acknowledgments...'
      },
      {
        phase: 'Middle',
        label: 'Outage Grievance',
        sentimentScore: -0.38,
        dominantEmotion: 'Cognitive Dissonance',
        intensity: 74,
        excerpt: 'Over 18,200 of our enterprise end-users encountered fatal checkout timeouts...'
      },
      {
        phase: 'Peak',
        label: 'Repressed Rage',
        sentimentScore: -0.84,
        dominantEmotion: 'Repressed Frustration',
        intensity: 96,
        excerpt: 'The persistent lack of executive visibility, paired with your billing department insistence...'
      },
      {
        phase: 'Ending',
        label: 'Termination Ultimatum',
        sentimentScore: -0.72,
        dominantEmotion: 'Calculated Exit Intent',
        intensity: 91,
        excerpt: 'We will immediately exercise our termination rights under Section 14.3...'
      }
    ]
  }
];

export const ENGAGEMENT_TRENDS: MetricTrendPoint[] = [
  { date: 'Oct 01', documentsAnalyzed: 342, hiddenEmotionsDetected: 132, timeSavedMinutes: 4780 },
  { date: 'Oct 04', documentsAnalyzed: 395, hiddenEmotionsDetected: 154, timeSavedMinutes: 5530 },
  { date: 'Oct 07', documentsAnalyzed: 445, hiddenEmotionsDetected: 172, timeSavedMinutes: 6230 },
  { date: 'Oct 10', documentsAnalyzed: 512, hiddenEmotionsDetected: 206, timeSavedMinutes: 7170 },
  { date: 'Oct 13', documentsAnalyzed: 562, hiddenEmotionsDetected: 228, timeSavedMinutes: 7870 },
  { date: 'Oct 16', documentsAnalyzed: 630, hiddenEmotionsDetected: 254, timeSavedMinutes: 8820 },
  { date: 'Oct 19', documentsAnalyzed: 692, hiddenEmotionsDetected: 279, timeSavedMinutes: 9690 },
  { date: 'Oct 21', documentsAnalyzed: 740, hiddenEmotionsDetected: 298, timeSavedMinutes: 10360 }
];

export const HIDDEN_EMOTIONS_DISTRIBUTION = [
  { emotion: 'Frustration & Disappointment', percentage: 42, count: 6224, color: '#f43f5e' },
  { emotion: 'Masked Severe Anxiety', percentage: 26, count: 3853, color: '#fb923c' },
  { emotion: 'Suppressed Indignation', percentage: 16, count: 2371, color: '#818cf8' },
  { emotion: 'Subconscious Dread', percentage: 10, count: 1482, color: '#c084fc' },
  { emotion: 'Calm Determination', percentage: 6, count: 890, color: '#10b981' }
];

export const INTENT_DISTRIBUTION = [
  { intent: 'Medical & Health Inquiry', percentage: 34, risk: 'high' },
  { intent: 'Contract Termination / Escalation', percentage: 28, risk: 'critical' },
  { intent: 'Legal Arbitration / Damages Claim', percentage: 20, risk: 'critical' },
  { intent: 'Workplace Grievance & Resignation', percentage: 18, risk: 'high' }
];
