/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { analyzeDocument } from '../src/services/nlpEngine';
import { documentCache, validateSentenceBelonging } from '../src/services/nlp/documentIsolation';
import { evaluateCalibrationMetrics, ValidationSample } from '../src/services/nlp/confidenceCalibration';

interface TestDoc {
  id: string;
  title: string;
  text: string;
  expectedDomain: string;
  forbiddenTerms: string[];
}

const SUITE_DOCS: TestDoc[] = [
  {
    id: 'mentorship',
    title: 'A Mentor Who Opened the Next Door',
    expectedDomain: 'Professional Development',
    forbiddenTerms: ['library', 'reading space', 'diagnostic imaging', 'patient experiencing', 'oncology'],
    text: `A Mentor Who Opened the Next Door
When I joined the engineering internship six months ago, I felt overwhelmed by the size of the codebase and worried that I might slow down my squad. On my first day, my senior mentor, Priya, patiently walked me through the architecture, encouraged my questions, and paired with me on debugging my first pull request. Whenever a build failed or my tests broke, she treated every mistake as a practical learning step rather than a flaw. Over time, I moved from fixing minor UI glitches to designing API endpoints and leading sprint demos. Looking back, I am deeply grateful for her steady guidance, proud of the real features I shipped, and genuinely confident that I am ready to contribute meaningfully as a full-time software engineer on this team.`
  },
  {
    id: 'family_reunion',
    title: 'Summer Family Reunion by the Lake',
    expectedDomain: 'Personal Relationships',
    forbiddenTerms: ['scholarship', 'outage', 'oncology', 'arbitration'],
    text: `Summer Family Reunion by the Lake
For nearly five years, busy work schedules and living in different cities kept our extended family apart. Last weekend, twenty-two relatives finally gathered at my grandparents' lakeside house. Sitting around the long wooden table sharing old photographs and my grandmother's recipes brought back warm memories of childhood summers. There was a quiet ache realizing how fast everyone had grown and how much time we had missed, yet laughter filled the porch until midnight. Before leaving, we agreed to establish an annual reunion tradition every July so our children grow up knowing one another closely.`
  },
  {
    id: 'greener_street',
    title: 'Greener Street Community Garden Initiative',
    expectedDomain: 'Community Development',
    forbiddenTerms: ['reading space', 'library', 'oncology', 'scholarship'],
    text: `Greener Street Community Garden Initiative
Three vacant lots along Maple Avenue had become dumping grounds for construction scraps and weeds. A group of twelve neighbors met at the corner bakery and decided to transform one parcel into a shared vegetable and pollinator garden. Over four Saturdays, we cleared rubble, built cedar raised beds from donated lumber, and connected a rainwater barrel system. Watching elderly residents and schoolkids harvest the first tomatoes together gave everyone a deep sense of shared stewardship and pride in our neighborhood, and we are now petitioning the city council to lease the second lot for an orchard.`
  },
  {
    id: 'scholarship',
    title: 'Horizon Academic Scholarship Application',
    expectedDomain: 'Education',
    forbiddenTerms: ['library', 'reading space', 'oncology', 'whistleblower'],
    text: `Application for the Horizon Academic Excellence Scholarship
Applicant: Elena Rostova | Intended Degree: B.S. in Biomedical Engineering
Dear Scholarship Selection Committee,
I am writing to formally submit my application for the Horizon Academic Excellence Scholarship. While maintaining a 3.94 GPA and working twenty hours a week as a chemistry tutor, my family has faced unexpected medical bills that make rising tuition fees a heavy barrier to completing my degree. Awarding this scholarship would relieve this financial pressure and allow me to focus on low-cost prosthetic research. I am deeply grateful for your consideration.`
  },
  {
    id: 'clinic',
    title: 'Community Clinic Cardiology Appointment Request',
    expectedDomain: 'Medical & Health',
    forbiddenTerms: ['library', 'arbitration', 'scholarship', 'train'],
    text: `Community Clinic Follow-Up and Specialist Referral Request
For the past three months, persistent chest tightness and unexplained fatigue during short walks have disrupted my sleep and daily routine. Two general clinic visits attributed these symptoms to mild stress, yet no diagnostic ECG or blood panel has been ordered. I am worried that waiting longer could put my health at risk, and I respectfully request an expedited appointment with the cardiology department along with copies of my clinical chart.`
  },
  {
    id: 'refund',
    title: 'Order #48291 Damaged Appliance Refund Request',
    expectedDomain: 'Customer Support',
    forbiddenTerms: ['downtime', 'outage', 'oncology', 'library', 'train'],
    text: `Formal Refund Request for Defective Espresso Machine (Order #48291)
I purchased a stainless steel espresso machine on October 2, which arrived with a cracked water reservoir and leaking steam valve. I have contacted customer support three times over the past two weeks and uploaded photos as requested, yet nobody has issued a return label or processed my $349 refund. This repeated delay is unacceptable. Please approve a full refund to my original payment method within five business days.`
  },
  {
    id: 'team_dispute',
    title: 'Capstone Project Team Contribution Dispute',
    expectedDomain: 'HR & Workplace',
    forbiddenTerms: ['library', 'oncology', 'flight', 'scholarship'],
    text: `Memorandum Regarding Capstone Team Contribution Imbalance
Dear Engineering Faculty Coordinator,
I am writing to document an ongoing imbalance in our four-person software capstone team ahead of final grading. Over the last six weeks, I authored 80% of the backend services, wrote the test suite, and prepared the deployment pipeline, while two teammates repeatedly missed sprint check-ins and submitted uncompiled code hours before deadlines. Despite two polite team meetings to redistribute tasks, the pattern persisted. I am requesting an individual commit-history audit so each member is evaluated fairly on actual contributions.`
  },
  {
    id: 'train',
    title: 'Regional Rail Cancellation & Reimbursement Claim',
    expectedDomain: 'Travel & Transportation',
    forbiddenTerms: ['downtime', 'outage', 'oncology', 'library', 'scholarship'],
    text: `Passenger Claim for Cancelled 07:15 Express Train & Missed Connection
On Monday morning, my 07:15 regional express train from Bristol to London was abruptly cancelled twenty minutes after scheduled departure due to signaling failure, with no replacement bus provided at the station. Because of the three-hour delay, I missed my connecting rail service and had to purchase a last-minute £94 replacement ticket. I am seeking full reimbursement of the unused fare and the additional out-of-pocket ticket cost under the passenger delay charter.`
  }
];

let passed = 0;
let total = 0;

function check(name: string, cond: boolean, detail = '') {
  total++;
  if (cond) {
    console.log(`  [PASS] ${name}${detail ? ` -> ${detail}` : ''}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

function runUniversalTests() {
  console.log('================================================================');
  console.log('UNIVERSAL NLP REGRESSION, ORDER-INVARIANCE & CALIBRATION SUITE');
  console.log('================================================================\n');

  // ------------------------------------------------------------------
  // 1. Run 8 Core Documents in Forward Order (Cache cleared first)
  // ------------------------------------------------------------------
  console.log('>>> 1. Core 8 Documents (Forward Order)');
  documentCache.clear();
  const forwardResults: Record<string, ReturnType<typeof analyzeDocument>> = {};

  for (const doc of SUITE_DOCS) {
    const res = analyzeDocument(doc.text, doc.title);
    forwardResults[doc.id] = res;

    const blob = `${res.domain} ${res.detectedIntent} ${res.detectedEmotion} ${res.hiddenEmotion} ${res.emotionCause?.cause} ${res.emotionCause?.trigger} ${res.shortSummary}`.toLowerCase();
    const leaked = doc.forbiddenTerms.filter(t => blob.includes(t));
    const allEvidenceValid =
      res.keySupportingSentences.every(s => validateSentenceBelonging(s, doc.text)) &&
      res.keySupportingSentences.every(s => !s.startsWith(doc.title + ':')) &&
      validateSentenceBelonging(res.emotionCause?.evidence.replace(/^"|"$/g, '') || '', doc.text);

    check(
      `${doc.id}: Domain="${res.domain}", Zero Contamination, Grounded Evidence`,
      res.domain === doc.expectedDomain && leaked.length === 0 && allEvidenceValid,
      `Intent="${res.detectedIntent}" | Emotion="${res.detectedEmotion}" (${res.emotionConfidence}%) | Hidden="${res.hiddenEmotion}"`
    );
  }

  // Specific deep checks on the 8 core docs
  const m = forwardResults['mentorship'];
  check(
    'Mentorship: Positive granular emotion (not Concern/Happiness-only) & no false contradiction',
    (m.detectedEmotion.includes('Confidence') || m.detectedEmotion.includes('Gratitude')) &&
    !m.detectedEmotion.includes('Concern') &&
    m.hiddenVsExpressed?.hasContradiction === false &&
    m.hiddenVsExpressed?.contradictionLabel.includes('No strong emotional contradiction detected') &&
    m.hiddenEmotion.includes('Professional Growth'),
    `Emotion="${m.detectedEmotion}", Contradiction="${m.hiddenVsExpressed?.contradictionLabel}"`
  );

  const fr = forwardResults['family_reunion'];
  check(
    'Family Reunion: Recognizes Nostalgia/Affection/Mixed Emotion & Desire for Connection',
    (fr.detectedEmotion.includes('Nostalgia') || fr.detectedEmotion.includes('Affection')) &&
    (fr.mixedEmotions?.length || 0) > 0 &&
    fr.hiddenVsExpressed?.hasContradiction === false &&
    fr.hiddenEmotion.includes('Belonging'),
    `Emotion="${fr.detectedEmotion}", Mixed=${JSON.stringify(fr.mixedEmotions)}`
  );

  const gs = forwardResults['greener_street'];
  check(
    'Greener Street: Gardening intent (NOT Reading Space) & Civic Stewardship',
    gs.detectedIntent.toLowerCase().includes('garden') &&
    !gs.detectedIntent.toLowerCase().includes('reading space') &&
    gs.detectedEmotion.includes('Pride'),
    `Intent="${gs.detectedIntent}"`
  );

  // ------------------------------------------------------------------
  // 2. Order-Invariance Check (Reverse & Interleaved Orders)
  // ------------------------------------------------------------------
  console.log('\n>>> 2. Upload Order Invariance (Reverse & Interleaved)');
  documentCache.clear();
  const reverseDocs = [...SUITE_DOCS].reverse();
  let orderInvariant = true;
  for (const doc of reverseDocs) {
    const rev = analyzeDocument(doc.text, doc.title);
    const fwd = forwardResults[doc.id];
    if (
      rev.domain !== fwd.domain ||
      rev.detectedIntent !== fwd.detectedIntent ||
      rev.detectedEmotion !== fwd.detectedEmotion ||
      rev.hiddenEmotion !== fwd.hiddenEmotion ||
      rev.emotionCause?.cause !== fwd.emotionCause?.cause
    ) {
      orderInvariant = false;
      console.error(`    Mismatch on ${doc.id}: fwd=${fwd.detectedIntent} vs rev=${rev.detectedIntent}`);
    }
  }
  check('All 8 documents yield identical predictions in Reverse Order', orderInvariant);

  // Interleaved (with cache cleared between every pair vs warm cache)
  documentCache.clear();
  const interleavedOrder = [SUITE_DOCS[5], SUITE_DOCS[0], SUITE_DOCS[7], SUITE_DOCS[1], SUITE_DOCS[4], SUITE_DOCS[2], SUITE_DOCS[6], SUITE_DOCS[3]];
  let interleavedOk = true;
  for (const doc of interleavedOrder) {
    const res = analyzeDocument(doc.text, doc.title);
    if (res.detectedIntent !== forwardResults[doc.id].detectedIntent || res.detectedEmotion !== forwardResults[doc.id].detectedEmotion) {
      interleavedOk = false;
    }
  }
  check('All 8 documents yield identical predictions in Interleaved Order', interleavedOk);

  // ------------------------------------------------------------------
  // 3. Edge-Case & Nuance Scenarios
  // ------------------------------------------------------------------
  console.log('\n>>> 3. Edge-Case & Nuance Scenarios');
  documentCache.clear();

  // 3a. Positive-only
  const posOnly = analyzeDocument(
    'I am thrilled and deeply grateful to announce that our team completed the solar installation ahead of schedule. Everyone feels proud and relieved by the smooth outcome.',
    'Solar Completion Note'
  );
  check(
    'Positive-only: No false contradiction & no negative emotion',
    posOnly.hiddenVsExpressed?.hasContradiction === false && !posOnly.detectedEmotion.includes('Frustration'),
    `Emotion="${posOnly.detectedEmotion}", Contradiction="${posOnly.hiddenVsExpressed?.contradictionLabel}"`
  );

  // 3b. Neutral document -> Insufficient evidence for hidden emotion + lower calibrated confidence
  const neutralDoc = analyzeDocument(
    'The quarterly server maintenance window is scheduled for Sunday from 02:00 UTC to 04:00 UTC. Database backups will run automatically during this period.',
    'Maintenance Notice'
  );
  check(
    'Neutral document: Insufficient evidence for hidden emotion & lower calibrated confidence',
    neutralDoc.detectedEmotion.includes('Neutral') &&
    neutralDoc.hiddenEmotion.includes('Insufficient contextual evidence') &&
    neutralDoc.hiddenVsExpressed?.hasContradiction === false &&
    neutralDoc.emotionConfidence < 70,
    `Emotion="${neutralDoc.detectedEmotion}" (${neutralDoc.emotionConfidence}%), Hidden="${neutralDoc.hiddenEmotion}"`
  );

  // 3c. Sarcasm document -> Contradiction detected
  const sarcasmDoc = analyzeDocument(
    'Great job ignoring all four of my urgent support emails for two weeks. Thanks for nothing while our billing account remained locked.',
    'Sarcastic Escalation'
  );
  check(
    'Sarcasm document: Detects Irony Contrast & Concealed Frustration',
    sarcasmDoc.hiddenVsExpressed?.hasContradiction === true &&
    sarcasmDoc.hiddenVsExpressed?.contradictionLabel.includes('Sarcasm'),
    `Contradiction="${sarcasmDoc.hiddenVsExpressed?.contradictionLabel}", Hidden="${sarcasmDoc.hiddenEmotion}"`
  );

  // 3d. Polite Courtesy Masking Legal Escalation (Indirect intention / masking)
  const maskingDoc = analyzeDocument(
    'Dear Partner Team, we sincerely appreciate your support agents for their courtesy on the phone. However, following repeated service breaches this quarter, this issue is unacceptable and we will exercise our termination rights and refer the matter to legal counsel.',
    'Formal Contract Notice'
  );
  check(
    'Masking document: Detects Emotional Masking with supporting quotes for both expressed & hidden',
    maskingDoc.hiddenVsExpressed?.hasContradiction === true &&
    maskingDoc.hiddenVsExpressed?.expressedEvidence.length > 0 &&
    maskingDoc.hiddenVsExpressed?.hiddenEvidence.length > 0,
    `Label="${maskingDoc.hiddenVsExpressed?.contradictionLabel}"`
  );

  // 3e. Long Document (400+ words) -> Chronological Trajectory & Shift Tracking
  const longText = [
    // Phase 1: Initial strain & confusion
    'When our cross-functional engineering team began migrating the legacy reporting pipeline in January, early schema mismatches caused significant confusion and nervous delays across three regional offices. Several automated nightly exports failed silently, leaving analysts worried about missing quarterly compliance deadlines. Weekly triage calls felt tense because nobody knew how many undocumented edge cases remained buried inside the ten-year-old stored procedures.',
    // Phase 2: Steady technical work
    'During February and March, engineers worked steadily through automated test suites, paired on database profiling, and resolved forty-two legacy defects step by step. Daily standups shifted from firefighting to structured pair debugging, and comprehensive integration fixtures finally replaced manual spreadsheet verification across every reporting module.',
    // Phase 3: Relief & optimism
    'In April, full shadow-traffic load testing confirmed zero data loss under peak volume, bringing visible relief and renewed optimism across product and operations teams. Latency dropped by sixty percent compared to the legacy cluster, and regional finance leads verified that every reconciliation ledger balanced cleanly.',
    // Phase 4: Culminating pride, confidence & gratitude
    'By May, the migration finished cleanly ahead of deadline, leaving everyone deeply proud of the collaborative achievement, genuinely grateful for the teamwork, and confident in our platform stability. We are now delighted to share this migration playbook across all engineering divisions so future teams benefit from the same smooth reliability.'
  ].join('\n\n');
  const longRes = analyzeDocument(longText, 'Long Migration Retrospective');
  check(
    'Long document: Dynamic chronological trajectory tracks early strain -> culminating pride/relief',
    longRes.trajectory.length >= 3 &&
    longRes.trajectory[longRes.trajectory.length - 1].sentimentScore > longRes.trajectory[0].sentimentScore &&
    longRes.intentDecomposition !== undefined &&
    longRes.executiveSummaryBreakdown !== undefined,
    `Phase1=${longRes.trajectory[0].sentimentScore} -> Last=${longRes.trajectory[longRes.trajectory.length - 1].sentimentScore} (${longRes.trajectory.length} events)`
  );

  // ------------------------------------------------------------------
  // 4. Labeled Validation Calibration Evaluation (ECE & Brier Score)
  // ------------------------------------------------------------------
  console.log('\n>>> 4. Confidence Calibration Benchmark (Labeled Validation Set)');
  const validationSet: Array<{ doc: TestDoc; expectedEmotionKeywords: string[] }> = [
    { doc: SUITE_DOCS[0], expectedEmotionKeywords: ['confidence', 'gratitude', 'encouragement'] },
    { doc: SUITE_DOCS[1], expectedEmotionKeywords: ['nostalgia', 'affection', 'belonging'] },
    { doc: SUITE_DOCS[2], expectedEmotionKeywords: ['pride', 'belonging', 'satisfaction'] },
    { doc: SUITE_DOCS[3], expectedEmotionKeywords: ['hopeful', 'determined', 'gratitude', 'hope'] },
    { doc: SUITE_DOCS[4], expectedEmotionKeywords: ['anxiety', 'worry', 'concern'] },
    { doc: SUITE_DOCS[5], expectedEmotionKeywords: ['frustration', 'anger'] },
    { doc: SUITE_DOCS[6], expectedEmotionKeywords: ['frustration', 'disappointment', 'concern'] },
    { doc: SUITE_DOCS[7], expectedEmotionKeywords: ['disappointment', 'frustration'] },
    {
      doc: { id: 'val_neutral', title: 'Neutral', text: 'The office hours are Monday through Friday from 9 AM to 5 PM at building four. Visitors check in at reception.', expectedDomain: 'General Communication', forbiddenTerms: [] },
      expectedEmotionKeywords: ['neutral']
    },
    {
      doc: { id: 'val_relief', title: 'Relief', text: 'After days of worry over the storm, power returned safely and everyone felt tremendous relief and gratitude.', expectedDomain: 'General Communication', forbiddenTerms: [] },
      expectedEmotionKeywords: ['relief', 'gratitude']
    },
    {
      // Genuinely ambiguous short text (tests whether calibration lowers confidence on hard/ambiguous inputs)
      doc: { id: 'val_ambig', title: 'Short Ambiguous', text: 'We received the package yesterday afternoon as noted.', expectedDomain: 'General Communication', forbiddenTerms: [] },
      expectedEmotionKeywords: ['excitement'] // subtle/ambiguous unstated emotion
    }
  ];

  const samples: ValidationSample[] = validationSet.map(({ doc, expectedEmotionKeywords }) => {
    const r = analyzeDocument(doc.text, doc.title);
    const emoLower = r.detectedEmotion.toLowerCase();
    const correct = expectedEmotionKeywords.some(k => emoLower.includes(k));
    return { predictedCorrect: correct, probability: r.emotionConfidence / 100 };
  });

  const calMetrics = evaluateCalibrationMetrics(samples, 5);
  console.log(`  Calibration Metrics -> Accuracy: ${(calMetrics.accuracy * 100).toFixed(1)}% | ECE: ${calMetrics.ece} | Brier Score: ${calMetrics.brierScore}`);
  check(
    'Validation Calibration meets Accuracy >= 90%, ECE <= 0.20, Brier <= 0.16',
    calMetrics.accuracy >= 0.9 && calMetrics.ece <= 0.20 && calMetrics.brierScore <= 0.16,
    `Acc=${calMetrics.accuracy}, ECE=${calMetrics.ece}, Brier=${calMetrics.brierScore}`
  );

  console.log('\n================================================================');
  console.log(`UNIVERSAL SUITE SUMMARY: ${passed} / ${total} TESTS PASSED (${Math.round((passed / total) * 100)}%)`);
  console.log('================================================================\n');

  if (passed !== total) {
    process.exit(1);
  }
}

runUniversalTests();
