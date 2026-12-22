import { AnalysisResult } from '../types';
import { getCurrentSession } from './authService';
import { validateSentenceBelonging } from './nlp/documentIsolation';

const API_URL = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL) || '/api';

function authorizationHeader(): HeadersInit {
  const token = getCurrentSession()?.token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function toAnalysisResult(payload: any, fallbackText?: string, fallbackTitle?: string): AnalysisResult {
  const sourceText = payload.originalText || fallbackText || '';

  const rawSentences: string[] = Array.isArray(payload.keySupportingSentences)
    ? payload.keySupportingSentences
    : Array.isArray(payload.supporting_evidence)
    ? payload.supporting_evidence
    : [];

  const verifiedSentences = sourceText
    ? rawSentences.filter((s: string) => validateSentenceBelonging(s, sourceText))
    : rawSentences;

  const recMap: Record<string, any> = Object.fromEntries(
    (payload.responseRecommendations?.recommendations || []).map((r: any) => [r.category, r])
  );

  const empatheticResponse = payload.empatheticResponse || {
    empathetic: recMap['Empathetic']?.responseScript || 'We have reviewed the documented context carefully.',
    diplomatic: recMap['Professional']?.responseScript || 'We acknowledge receipt of this communication.',
    executive: recMap['Escalation']?.responseScript || 'Appropriate stakeholder review is recommended.',
    recommendedNextStep: recMap['Conflict Resolution']?.suggestedAction || recMap['Professional']?.suggestedAction || 'Review scenario evidence and follow up.'
  };

  return {
    ...payload,
    id: payload.id || payload.document_id,
    document_id: payload.document_id || payload.id,
    title: payload.title || fallbackTitle || 'Analyzed Document',
    fileName: payload.fileName,
    domain: payload.domain || payload.detected_domain || 'Other / Unknown',
    detected_domain: payload.detected_domain || payload.domain || 'Other / Unknown',
    detected_domains: payload.detected_domains || [payload.domain || 'Other / Unknown'],
    scenario_count: payload.scenario_count || (Array.isArray(payload.scenarios) ? payload.scenarios.length : 1),
    scenarios: payload.scenarios || [],
    synthesis: payload.synthesis,
    wordCount: payload.wordCount || (sourceText ? sourceText.trim().split(/\s+/).filter(Boolean).length : 0),
    originalText: sourceText,
    shortSummary: payload.shortSummary || payload.synthesis?.whole_document_summary || '',
    detectedEmotion: payload.detectedEmotion || payload.dominant_emotion || 'Neutral & Informational',
    emotionConfidence: payload.emotionConfidence ?? payload.emotion_confidence ?? 50,
    hiddenEmotion: payload.hiddenEmotion || payload.hidden_emotion || 'Uncertain — insufficient contextual evidence',
    overallTone: payload.overallTone || payload.overall_tone || 'Neutral & Informational',
    overallToneDesc: payload.overallToneDesc || `Analyzed ${payload.scenario_count || 1} scenario(s).`,
    sentimentSplit: payload.sentimentSplit || { positive: 15, neutral: 70, negative: 15 },
    detectedIntent: payload.detectedIntent || payload.global_intent || 'General Communication',
    intentConfidence: payload.intentConfidence ?? payload.intent_confidence ?? 50,
    contextualFlowAnalysis: payload.contextualFlowAnalysis || payload.synthesis?.whole_document_summary || '',
    keySupportingSentences: verifiedSentences,
    supporting_evidence: verifiedSentences,
    trajectory: payload.trajectory || payload.emotion_trajectory || [],
    empatheticResponse,
    processingTimeMs: payload.processingTimeMs || 150,
    analyzedAt: payload.analyzedAt || new Date().toISOString().replace('T', ' ').slice(0, 16)
  };
}

async function request(path: string, init: RequestInit): Promise<any> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...authorizationHeader(), ...init.headers }
  });
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.detail || `Backend request failed (${response.status})`;
    throw new Error(message);
  }
  return response.json();
}

export async function analyzeTextWithBackend(text: string, title?: string): Promise<AnalysisResult> {
  const payload = await request('/analyses/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, title })
  });
  return toAnalysisResult(payload, text, title);
}

export async function analyzeFileWithBackend(file: File, title?: string): Promise<AnalysisResult> {
  const form = new FormData();
  form.append('file', file);
  if (title) form.append('title', title);
  const payload = await request('/analyses/upload', { method: 'POST', body: form });
  return toAnalysisResult(payload, payload.originalText, title || file.name);
}

export async function getBackendHistory(): Promise<AnalysisResult[]> {
  return (await request('/analyses', { method: 'GET' })).map((p: any) => toAnalysisResult(p));
}

export async function downloadBackendExport(analysisId: string, format: 'pdf' | 'csv' | 'json'): Promise<void> {
  const response = await fetch(`${API_URL}/analyses/${analysisId}/export/${format}`, {
    headers: { ...authorizationHeader() }
  });
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.detail || 'Export failed';
    throw new Error(message);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${analysisId}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
