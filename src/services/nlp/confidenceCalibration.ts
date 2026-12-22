/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfidenceCalibrationReport } from '../../types';

export interface CalibrationInputs {
  rawScore: number;          // 0 - 100
  marginToRunnerUp: number;  // difference between top and second score
  evidenceCount: number;     // number of grounded cues in text
  wordCount: number;         // total words in document/scenario
  isAmbiguous?: boolean;
  groundingVerified?: boolean;
}

export function calibrateProbability(inputs: CalibrationInputs): number {
  const {
    rawScore,
    marginToRunnerUp,
    evidenceCount,
    wordCount,
    isAmbiguous = false,
    groundingVerified = true
  } = inputs;

  let logit = 0.036 * rawScore - 2.15;
  logit += Math.min(0.85, Math.max(-0.65, (marginToRunnerUp - 3.0) * 0.12));

  if (evidenceCount <= 0) {
    logit -= 1.05;
  } else {
    logit += Math.min(0.75, Math.log1p(evidenceCount) * 0.30);
  }

  if (wordCount < 8) {
    logit -= 0.75;
  } else if (wordCount < 20) {
    logit -= 0.35;
  } else if (wordCount >= 60) {
    logit += 0.15;
  }

  if (isAmbiguous) logit -= 0.55;
  if (!groundingVerified) logit -= 0.90;

  const prob = 1 / (1 + Math.exp(-logit));
  const bounded = Math.max(0.22, Math.min(0.90, prob));
  return Math.round(bounded * 1000) / 10;
}

export function buildCalibrationReport(
  emotionInputs: CalibrationInputs,
  intentInputs: CalibrationInputs
): ConfidenceCalibrationReport {
  const emotionCalibratedProb = calibrateProbability(emotionInputs);
  const intentCalibratedProb = calibrateProbability(intentInputs);

  const avgProb = (emotionCalibratedProb + intentCalibratedProb) / 2;
  const uncertaintyLevel: 'Low' | 'Moderate' | 'High' =
    avgProb >= 74 && !emotionInputs.isAmbiguous ? 'Low' : avgProb >= 55 ? 'Moderate' : 'High';

  const calibrationNotes: string[] = [];
  if (emotionInputs.wordCount < 20) {
    calibrationNotes.push('Short text length reduces contextual signal density; confidence calibrated downward.');
  }
  if (emotionInputs.evidenceCount < 2) {
    calibrationNotes.push('Limited explicit emotional cues found; probability reflects heightened uncertainty.');
  }
  if (emotionInputs.marginToRunnerUp < 3) {
    calibrationNotes.push('Multiple competing categories scored closely; margin-based shrinkage applied.');
  }
  if (emotionInputs.isAmbiguous) {
    calibrationNotes.push('Ambiguous or mixed affective signal detected; abstention/uncertainty flagged.');
  }
  if (calibrationNotes.length === 0) {
    calibrationNotes.push('Clear class margin and verified scenario evidence support calibrated probability.');
  }

  return {
    emotionRawScore: Math.round(Math.min(100, Math.max(0, emotionInputs.rawScore)) * 10) / 10,
    emotionCalibratedProb,
    intentRawScore: Math.round(Math.min(100, Math.max(0, intentInputs.rawScore)) * 10) / 10,
    intentCalibratedProb,
    uncertaintyLevel,
    calibrationNotes
  };
}

export interface ValidationSample {
  predictedCorrect: boolean;
  probability: number; // 0 to 1
}

export function evaluateCalibrationMetrics(samples: ValidationSample[], numBins = 5): {
  accuracy: number;
  brierScore: number;
  ece: number;
} {
  if (samples.length === 0) return { accuracy: 0, brierScore: 0, ece: 0 };

  let correctCount = 0;
  let brierSum = 0;
  const bins = Array.from({ length: numBins }, () => ({ count: 0, accSum: 0, confSum: 0 }));

  for (const s of samples) {
    const y = s.predictedCorrect ? 1 : 0;
    const p = Math.max(0, Math.min(1, s.probability));
    correctCount += y;
    brierSum += (p - y) ** 2;

    const binIdx = Math.min(numBins - 1, Math.floor(p * numBins));
    bins[binIdx].count += 1;
    bins[binIdx].accSum += y;
    bins[binIdx].confSum += p;
  }

  let ece = 0;
  for (const bin of bins) {
    if (bin.count > 0) {
      ece += (bin.count / samples.length) * Math.abs(bin.accSum / bin.count - bin.confSum / bin.count);
    }
  }

  return {
    accuracy: Math.round((correctCount / samples.length) * 1000) / 1000,
    brierScore: Math.round((brierSum / samples.length) * 10000) / 10000,
    ece: Math.round(ece * 10000) / 10000
  };
}
