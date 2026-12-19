import {
  DEFAULT_EXPRESSIONS,
  DEFAULT_GRAMMAR,
  DEFAULT_VOCAB
} from '../data/defaultData';
import type {
  AppSettings,
  ExpressionItem,
  GrammarItem,
  ItemType,
  StudyStats,
  UserProgress,
  VocabItem
} from '../types/models';

const KEYS = {
  vocab: 'opic_app_vocab_v1',
  grammar: 'opic_app_grammar_v1',
  expressions: 'opic_app_expressions_v1',
  progress: 'opic_app_progress_v1',
  settings: 'opic_app_settings_v1',
  stats: 'opic_app_stats_v1'
} as const;

export function makeProgressKey(itemType: ItemType, itemId: string): string {
  return `${itemType}:${itemId}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadVocab(): VocabItem[] {
  return readJson<VocabItem[]>(KEYS.vocab, DEFAULT_VOCAB);
}
export function saveVocab(items: VocabItem[]): void {
  writeJson(KEYS.vocab, items);
}

export function loadGrammar(): GrammarItem[] {
  return readJson<GrammarItem[]>(KEYS.grammar, DEFAULT_GRAMMAR);
}
export function saveGrammar(items: GrammarItem[]): void {
  writeJson(KEYS.grammar, items);
}

export function loadExpressions(): ExpressionItem[] {
  return readJson<ExpressionItem[]>(KEYS.expressions, DEFAULT_EXPRESSIONS);
}
export function saveExpressions(items: ExpressionItem[]): void {
  writeJson(KEYS.expressions, items);
}

export function loadProgressMap(): Record<string, UserProgress> {
  return readJson<Record<string, UserProgress>>(KEYS.progress, {});
}
export function saveProgressMap(map: Record<string, UserProgress>): void {
  writeJson(KEYS.progress, map);
}

export function loadSettings(): AppSettings {
  return readJson<AppSettings>(KEYS.settings, {
    ttsLang: 'en-US',
    ttsRate: 0.95
  });
}
export function saveSettings(settings: AppSettings): void {
  writeJson(KEYS.settings, settings);
}

export function loadStats(): StudyStats {
  return readJson<StudyStats>(KEYS.stats, {
    streakDays: 0,
    lastStudyDate: ''
  });
}

export function recordStudyToday(prev: StudyStats): StudyStats {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  if (prev.lastStudyDate === todayStr) return prev;

  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const nextStreak = prev.lastStudyDate === yesterday ? prev.streakDays + 1 : 1;
  const updated: StudyStats = {
    streakDays: nextStreak,
    lastStudyDate: todayStr
  };
  writeJson(KEYS.stats, updated);
  return updated;
}

export function resetProgressOnly(): void {
  localStorage.removeItem(KEYS.progress);
  localStorage.removeItem(KEYS.stats);
}

export function resetAllToSamples(): void {
  localStorage.removeItem(KEYS.vocab);
  localStorage.removeItem(KEYS.grammar);
  localStorage.removeItem(KEYS.expressions);
  localStorage.removeItem(KEYS.progress);
  localStorage.removeItem(KEYS.stats);
}
