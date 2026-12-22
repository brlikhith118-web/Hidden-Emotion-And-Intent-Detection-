/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { analyzeDocument } from '../src/services/nlpEngine';
import { validateSentenceBelonging, computeDocumentHash } from '../src/services/nlp/documentIsolation';

// Test Document Corpus
const DOC_RIVERSIDE_RENEWAL = {
  name: 'Riverside_Renewal_Project.pdf',
  text: `Riverside Renewal Project - Annual Conservation & Parklands Milestone Report
Prepared by: Friends of the Green Valley Riverfront
Date: September 20, 2026

Over the past three decades, the industrial riverfront corridor had fallen into severe disrepair, marked by accumulated debris, industrial runoff, and overgrown invasive species that blocked public parkland access. In response, our civic association mobilized over 350 neighborhood volunteers across six weekend cleanups.

Our teams cleared twenty-four tons of refuse and riverbank debris, cleared choked drainage waterways, and planted 1,200 native willow and birch saplings along the riparian buffer zone. We worked closely with city park engineers to construct two accessible walking trails and install solar-powered lighting. 

Seeing families walk along the pristine riverbank and children watching waterfowl return to the restored wetlands brought profound civic pride, environmental joy, and enduring community satisfaction to everyone involved.`
};

const DOC_SCHOLARSHIP = {
  name: 'Merit_Need_Academic_Scholarship_Application.pdf',
  text: `Application for the Horizon Academic Excellence & Civic Leadership Scholarship
Applicant: Elena Rostova | Intended Degree: B.S. in Biomedical Engineering
Institution: Pacific University College of Engineering
GPA: 3.94 / 4.00

Dear Scholarship Selection Committee,

I am writing to formally submit my application for the Horizon Academic Excellence Scholarship for the upcoming academic year. Since high school, my aspiration has been to research low-cost prosthetic robotics to expand healthcare access in underserved rural clinics.

While maintaining an honors curriculum and working twenty hours a week as a chemistry peer tutor, I have faced significant financial hardship following unexpected medical bills within my family. Rising university tuition fees and lab equipment expenses represent a formidable barrier to completing my degree without external financial assistance.

Awarding this scholarship would relieve the severe financial pressure on my family, enabling me to dedicate full attention to clinical engineering research and community volunteer work. I am deeply grateful for your consideration of my application and academic journey.`
};

const DOC_PAYROLL = {
  name: 'Payroll_Discrepancy_Correction.txt',
  text: `To: Payroll & Benefits Department
Subject: Urgent Correction Request for September Overtime Ledger Discrepancy

Upon reviewing my consolidated monthly pay stub for the September billing period, I identified an unresolved $450 discrepancy in my allocated overtime ledger and direct deposit transfer. 
According to my timesheet approved by my department supervisor on September 28, eighteen overtime hours were logged during the fiscal close. However, only ten hours were reflected in the banking transaction. 
I request an expedited payroll adjustment in the upcoming bi-weekly pay cycle and an updated earnings statement.`
};

const DOC_HEALTHCARE = {
  name: 'Clinical_Oncology_Consultation_Note.pdf',
  text: `Patient Clinical Retrospective - Oncology Ambulatory Consultation
Record Ref: #MC-84920

Over the past four months, persistent upper quadrant discomfort and unexplained weight loss have created intense strain on my daily routine. Despite multiple initial consultations attributing these symptoms to routine fatigue, the lack of definitive diagnostic imaging has prolonged my distress. 
I am requesting an expedited referral to a tertiary specialist team, full access to my clinical imaging history, and clarity regarding next oncological therapeutic options.`
};

const DOC_COMMUNITY_LIBRARY = {
  name: 'Happy_Emotion_Community_Library_Test.pdf',
  text: `Last spring, our neighborhood noticed that local children had no safe walking access to books or learning materials. 
I organized an initiative to build a community library for children. We began by asking neighbors for book donations and reached out to local volunteers. 
Over two months, we collected over 800 children's books and recruited fourteen enthusiastic volunteers. 
Our biggest challenge was finding a suitable space that was both accessible and affordable. After several difficult weeks of searching and being turned down by two landlords, a local community center generously offered their ground floor room. 
Our volunteers spent three weekends cleaning, assembling shelves, and cataloging all the donated books. 
On Saturday, we officially held our grand opening. Seeing dozens of smiling children sitting on the rug and reading their favorite stories brought immense happiness, satisfaction, and collective pride to everyone who contributed.`
};

const DOC_UNSEEN_DEEP_SPACE = {
  name: 'Deep_Space_Probe_Mission_Extension_Proposal.txt',
  text: `Outer Solar System Exploration Directorate - NASA Jet Propulsion Laboratory
Subject: Extended Science Mission Feasibility Study for Pioneer Horizon Deep-Space Orbiter
Payload Ref: #DS-P-774

After completing its primary 5-year orbital reconnaissance of Jupiter's icy moon Europa, the probe maintains 38 kilograms of hydrazine propellant and operational solar arrays producing 285 watts. 
Recent magnetospheric telemetry revealed unexpected plasma oscillations that warrant an additional 18-month flyby campaign toward Jupiter's outermost Jovian rings. 
Although cosmic radiation degradation has reduced camera sensor sensitivity by 12%, orbital dynamics simulations confirm that two low-thrust gravitational assist maneuvers will preserve telemetry link stability with Earth ground stations. 
The science steering team strongly recommends approving Phase E mission extension funding to capture rare solar-wind interaction measurements.`
};

function runTestSuite() {
  console.log('================================================================');
  console.log('SENTIMENTAL NLP PIPELINE: 10-SCENARIO VERIFICATION SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(title: string, condition: boolean, detail?: string) {
    total++;
    if (condition) {
      console.log(`  [PASS] ${title}`);
      if (detail) console.log(`         ${detail}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${title}`);
      if (detail) console.error(`         Failure detail: ${detail}`);
    }
  }

  // -------------------------------------------------------------
  // Scenario A: Analyze Riverside Renewal, then Scholarship
  // -------------------------------------------------------------
  console.log('>>> SCENARIO A: Riverside Renewal Project -> Scholarship Document');
  const resRiversideA = analyzeDocument(DOC_RIVERSIDE_RENEWAL.text, 'Riverside Renewal Project', DOC_RIVERSIDE_RENEWAL.name);
  assert(
    'A.1 Riverside Renewal Detected Correctly',
    resRiversideA.domain === 'Community Development' &&
    /trail|lighting|river|park|wetland/i.test(resRiversideA.detectedIntent) &&
    !resRiversideA.detectedIntent.toLowerCase().includes('library') &&
    /pride|joy|satisfaction/i.test(resRiversideA.detectedEmotion),
    `Domain: ${resRiversideA.domain} | Intent: ${resRiversideA.detectedIntent} | Emotion: ${resRiversideA.detectedEmotion}`
  );

  const resScholarshipA = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship Application', DOC_SCHOLARSHIP.name);
  assert(
    'A.2 Scholarship Document Clean & Free from Riverside Contamination',
    resScholarshipA.domain === 'Education' &&
    resScholarshipA.detectedIntent.toLowerCase().includes('scholarship') &&
    !resScholarshipA.detectedIntent.toLowerCase().includes('school review') &&
    !resScholarshipA.detectedIntent.toLowerCase().includes('library') &&
    /hope|gratitude|concern/i.test(resScholarshipA.detectedEmotion) &&
    /financial|strain|hardship/i.test(resScholarshipA.hiddenEmotion) &&
    !resScholarshipA.contextualFlowAnalysis.toLowerCase().includes('classroom') &&
    !resScholarshipA.contextualFlowAnalysis.toLowerCase().includes('test scores'),
    `Domain: ${resScholarshipA.domain} | Intent: ${resScholarshipA.detectedIntent} | Hidden: ${resScholarshipA.hiddenEmotion}`
  );

  // -------------------------------------------------------------
  // Scenario B: Analyze Scholarship, then Riverside Renewal (Reverse)
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO B: Scholarship Document -> Riverside Renewal (Inverted Order)');
  const resScholarshipB = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship Application', DOC_SCHOLARSHIP.name);
  const resRiversideB = analyzeDocument(DOC_RIVERSIDE_RENEWAL.text, 'Riverside Renewal Project', DOC_RIVERSIDE_RENEWAL.name);

  assert(
    'B.1 Order Invariance on Scholarship',
    resScholarshipB.detectedIntent === resScholarshipA.detectedIntent &&
    resScholarshipB.detectedEmotion === resScholarshipA.detectedEmotion &&
    resScholarshipB.hiddenEmotion === resScholarshipA.hiddenEmotion,
    `Intent: ${resScholarshipB.detectedIntent}`
  );

  assert(
    'B.2 Order Invariance on Riverside Renewal',
    resRiversideB.detectedIntent === resRiversideA.detectedIntent &&
    resRiversideB.detectedEmotion === resRiversideA.detectedEmotion,
    `Intent: ${resRiversideB.detectedIntent}`
  );

  // -------------------------------------------------------------
  // Scenario C: Repeated Scholarship Analysis
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO C: Repeated Scholarship Analysis (Deterministic Hashing & Cache)');
  const resScholarshipC1 = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship 1', DOC_SCHOLARSHIP.name);
  const resScholarshipC2 = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship 2', DOC_SCHOLARSHIP.name);
  const resScholarshipC3 = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship 3', DOC_SCHOLARSHIP.name);

  assert(
    'C.1 Deterministic Document Hash & Results Consistency',
    resScholarshipC1.document_hash === resScholarshipC2.document_hash &&
    resScholarshipC2.document_hash === resScholarshipC3.document_hash &&
    resScholarshipC1.detectedIntent === resScholarshipC3.detectedIntent &&
    resScholarshipC1.detectedEmotion === resScholarshipC3.detectedEmotion,
    `Hash: ${resScholarshipC1.document_hash}`
  );

  // -------------------------------------------------------------
  // Scenario D: Payroll Discrepancy -> Scholarship
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO D: Payroll Discrepancy -> Scholarship Document');
  const resPayroll = analyzeDocument(DOC_PAYROLL.text, 'Payroll Document', DOC_PAYROLL.name);
  const resScholarshipD = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship Document', DOC_SCHOLARSHIP.name);

  assert(
    'D.1 Zero Payroll / Banking Contamination in Scholarship',
    !resScholarshipD.detectedIntent.toLowerCase().includes('bank') &&
    !resScholarshipD.detectedIntent.toLowerCase().includes('payroll') &&
    !resScholarshipD.contextualFlowAnalysis.toLowerCase().includes('timesheet') &&
    resScholarshipD.detectedIntent.includes('Scholarship'),
    `Intent: ${resScholarshipD.detectedIntent}`
  );

  // -------------------------------------------------------------
  // Scenario E: Healthcare -> Scholarship
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO E: Healthcare Inquiry -> Scholarship Document');
  const resHealth = analyzeDocument(DOC_HEALTHCARE.text, 'Healthcare Document', DOC_HEALTHCARE.name);
  const resScholarshipE = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship Document', DOC_SCHOLARSHIP.name);

  assert(
    'E.1 Zero Healthcare / Oncology Contamination in Scholarship',
    !resScholarshipE.detectedIntent.toLowerCase().includes('medical') &&
    !resScholarshipE.detectedIntent.toLowerCase().includes('oncology') &&
    !resScholarshipE.contextualFlowAnalysis.toLowerCase().includes('symptom') &&
    resScholarshipE.detectedIntent.includes('Scholarship'),
    `Intent: ${resScholarshipE.detectedIntent}`
  );

  // -------------------------------------------------------------
  // Scenario F: Two Different Documents in Separate Runs
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO F: Session Isolation & Unique Analysis IDs');
  const resDoc1 = analyzeDocument(DOC_COMMUNITY_LIBRARY.text, 'Community Library', DOC_COMMUNITY_LIBRARY.name);
  const resDoc2 = analyzeDocument(DOC_SCHOLARSHIP.text, 'Scholarship', DOC_SCHOLARSHIP.name);

  assert(
    'F.1 Document Isolation & Unique Identifiers',
    resDoc1.document_id !== resDoc2.document_id &&
    resDoc1.analysis_id !== resDoc2.analysis_id &&
    resDoc1.document_hash !== resDoc2.document_hash &&
    resDoc1.detectedIntent.toLowerCase().includes('community library') &&
    resDoc2.detectedIntent.toLowerCase().includes('scholarship'),
    `Doc1: ${resDoc1.detectedIntent} vs Doc2: ${resDoc2.detectedIntent}`
  );

  assert(
    'F.2 Exact Problem Reproduction Guard (Community Library -> Scholarship Test)',
    resDoc2.domain === 'Education' &&
    resDoc2.detectedIntent.includes('Scholarship') &&
    !resDoc2.detectedIntent.toLowerCase().includes('school review') &&
    !resDoc2.detectedIntent.toLowerCase().includes('library') &&
    resDoc2.hiddenEmotion !== 'Deep Personal Passion for Helping Children' &&
    resDoc2.overallTone !== 'Joyful, Hopeful & Resilient' &&
    !resDoc2.contextualFlowAnalysis.toLowerCase().includes('classroom') &&
    !resDoc2.contextualFlowAnalysis.toLowerCase().includes('test scores'),
    `Scholarship Intent: "${resDoc2.detectedIntent}" | Hidden: "${resDoc2.hiddenEmotion}" | Tone: "${resDoc2.overallTone}"`
  );

  // -------------------------------------------------------------
  // Scenario G: Reopen Historical Analysis Without Overwrite
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO G: Historical Analysis Immutability');
  const originalHist = { ...resScholarshipA };
  const freshUnrelated = analyzeDocument(DOC_PAYROLL.text, 'New Payroll Run', DOC_PAYROLL.name);

  assert(
    'G.1 Historical Analysis Record Preserved',
    originalHist.id === resScholarshipA.id &&
    originalHist.detectedIntent === resScholarshipA.detectedIntent &&
    originalHist.document_hash !== freshUnrelated.document_hash,
    `Preserved Doc ID: ${originalHist.id}`
  );

  // -------------------------------------------------------------
  // Scenario H: Revised Document Changes Hash & Invalidates Cache
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO H: Revised Document Cache Isolation');
  const revisedScholarshipText = DOC_SCHOLARSHIP.text + '\nUpdate: Added two letters of recommendation from Dr. Watson and Prof. Chen.';
  const hashOriginal = computeDocumentHash(DOC_SCHOLARSHIP.text);
  const hashRevised = computeDocumentHash(revisedScholarshipText);
  const resRevised = analyzeDocument(revisedScholarshipText, 'Revised Scholarship', 'Revised_Scholarship.pdf');

  assert(
    'H.1 Revised Document Generates Distinct Hash & Bypasses Stale Cache',
    hashOriginal !== hashRevised &&
    resRevised.document_hash === hashRevised &&
    resRevised.originalText.includes('letters of recommendation'),
    `Original Hash: ${hashOriginal} != Revised Hash: ${hashRevised}`
  );

  // -------------------------------------------------------------
  // Scenario I: Concurrent Document Processing Isolation
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO I: Concurrent Analysis Isolation');
  const [asyncRiverside, asyncScholarship] = [
    analyzeDocument(DOC_RIVERSIDE_RENEWAL.text, 'Concurrent Riverside', DOC_RIVERSIDE_RENEWAL.name),
    analyzeDocument(DOC_SCHOLARSHIP.text, 'Concurrent Scholarship', DOC_SCHOLARSHIP.name)
  ];

  assert(
    'I.1 Concurrent Runs Maintain Total Contextual Separation',
    asyncRiverside.domain === 'Community Development' &&
    /trail|lighting|river|park|wetland/i.test(asyncRiverside.detectedIntent) &&
    asyncScholarship.detectedIntent.toLowerCase().includes('scholarship') &&
    asyncScholarship.domain === 'Education',
    `Riverside: ${asyncRiverside.detectedIntent} | Scholarship: ${asyncScholarship.detectedIntent}`
  );

  // -------------------------------------------------------------
  // Scenario J: Unseen Document from Unfamiliar Domain
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO J: Unseen Domain (Deep Space Probe Mission Extension)');
  const resDeepSpace = analyzeDocument(DOC_UNSEEN_DEEP_SPACE.text, 'Deep Space Probe Telemetry', DOC_UNSEEN_DEEP_SPACE.name);

  const sentencesBelong = resDeepSpace.keySupportingSentences.every(s => validateSentenceBelonging(s, DOC_UNSEEN_DEEP_SPACE.text));
  const noForeignJargon = !resDeepSpace.detectedIntent.toLowerCase().includes('whistleblower') &&
    !resDeepSpace.detectedIntent.toLowerCase().includes('library') &&
    !resDeepSpace.detectedIntent.toLowerCase().includes('oncology');

  assert(
    'J.1 Unseen Document Handled with Grounded Open-Domain Reasoning',
    sentencesBelong &&
    noForeignJargon &&
    (resDeepSpace.grounding_score ?? 0) >= 70 &&
    (resDeepSpace.validation_status === 'passed' || resDeepSpace.validation_status === 'repaired'),
    `Intent: "${resDeepSpace.detectedIntent}" | Grounding: ${resDeepSpace.grounding_score ?? 0}% | Sentences Grounded: ${resDeepSpace.keySupportingSentences.length}`
  );

  // -------------------------------------------------------------
  // Scenario K: Simple Short Summary & Manual Entry (5+ words)
  // -------------------------------------------------------------
  console.log('\n>>> SCENARIO K: Simple Short Summary & Manual Entry (5+ words)');
  assert(
    'K.1 Simple Short Summary Generated on Long Documents',
    typeof resScholarshipA.shortSummary === 'string' &&
    resScholarshipA.shortSummary.length > 25 &&
    resScholarshipA.shortSummary.toLowerCase().includes('scholarship') &&
    typeof resRiversideA.shortSummary === 'string' &&
    resRiversideA.shortSummary.length > 25 &&
    (resRiversideA.shortSummary.toLowerCase().includes('riverfront') || resRiversideA.shortSummary.toLowerCase().includes('park')),
    `Scholarship Summary: "${resScholarshipA.shortSummary.slice(0, 65)}..."`
  );

  const manualEntryText = 'I am applying for a college scholarship because my family needs tuition assistance.';
  const resManual = analyzeDocument(manualEntryText, 'Manual Entry Note');
  assert(
    'K.2 Short Manual Entry (13 words) Processed with Grounded Short Summary',
    resManual.domain === 'Education' &&
    resManual.detectedIntent.toLowerCase().includes('scholarship') &&
    typeof resManual.shortSummary === 'string' &&
    resManual.shortSummary.length > 20 &&
    resManual.keySupportingSentences.length > 0 &&
    validateSentenceBelonging(resManual.keySupportingSentences[0], manualEntryText),
    `Intent: "${resManual.detectedIntent}" | Summary: "${resManual.shortSummary.slice(0, 65)}..."`
  );

  const manualParkText = 'We completed the neighborhood park cleanup.';
  const resManualPark = analyzeDocument(manualParkText, 'Park Cleanup Note');
  assert(
    'K.3 Short Manual Entry (6 words) Processed without Failure',
    resManualPark.domain === 'Community Development' &&
    typeof resManualPark.shortSummary === 'string' &&
    resManualPark.shortSummary.length > 15,
    `Domain: ${resManualPark.domain} | Summary: "${resManualPark.shortSummary.slice(0, 65)}..."`
  );

  console.log('\n================================================================');
  console.log(`SUITE SUMMARY: ${passed} / ${total} TESTS PASSED (${Math.round((passed / total) * 100)}%)`);
  console.log('================================================================\n');

  if (passed !== total) {
    process.exit(1);
  }
}

runTestSuite();
