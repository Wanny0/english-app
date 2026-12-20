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
  OpicExamRecord,
  StudyStats,
  UserProgress,
  VocabItem
} from '../types/models';

const DATA_PACK_VERSION = 10;

const KEYS = {
  vocab: 'opic_app_vocab_v1',
  grammar: 'opic_app_grammar_v1',
  expressions: 'opic_app_expressions_v1',
  progress: 'opic_app_progress_v1',
  settings: 'opic_app_settings_v1',
  stats: 'opic_app_stats_v1',
  opicAnswers: 'opic_app_user_opic_answers_v1',
  examHistory: 'opic_app_exam_history_v1',
  packVersion: 'opic_app_pack_version'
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

function mergeSampleDefaults<T extends { id: string }>(
  stored: T[] | null,
  defaults: T[]
): T[] {
  if (!stored || stored.length === 0) return defaults;
  const defaultMap = new Map(defaults.map((d) => [d.id, d]));
  const result = new Map<string, T>();

  // 기본 샘플을 먼저 깔고(신규 단어 + image_url 반영), 사용자 커스텀 항목은 보존
  defaults.forEach((d) => result.set(d.id, d));
  stored.forEach((item) => {
    if (!defaultMap.has(item.id)) {
      result.set(item.id, item);
    }
  });
  return Array.from(result.values());
}

/**
 * 기존 사용자(v1: 20단어)가 접속해도 학습 진도와 커스텀 표현을 유지하면서
 * 100단어·15문법·30표현 및 image_url을 자동 병합한다.
 */
export function ensureDataPackMigrated(): void {
  const currentVersion = Number(localStorage.getItem(KEYS.packVersion) || '1');
  if (currentVersion >= DATA_PACK_VERSION) return;

  const storedVocab = readJson<VocabItem[] | null>(KEYS.vocab, null);
  const storedGrammar = readJson<GrammarItem[] | null>(KEYS.grammar, null);
  const storedExpressions = readJson<ExpressionItem[] | null>(KEYS.expressions, null);

  if (storedVocab) {
    writeJson(KEYS.vocab, mergeSampleDefaults(storedVocab, DEFAULT_VOCAB));
  }
  if (storedGrammar) {
    writeJson(KEYS.grammar, mergeSampleDefaults(storedGrammar, DEFAULT_GRAMMAR));
  }
  if (storedExpressions) {
    writeJson(KEYS.expressions, mergeSampleDefaults(storedExpressions, DEFAULT_EXPRESSIONS));
  }

  localStorage.setItem(KEYS.packVersion, String(DATA_PACK_VERSION));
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

export function loadUserOpicAnswers(): Record<string, string> {
  return readJson<Record<string, string>>(KEYS.opicAnswers, {});
}

export function saveUserOpicAnswer(questionId: string, text: string): Record<string, string> {
  const prev = loadUserOpicAnswers();
  const next = { ...prev, [questionId]: text };
  writeJson(KEYS.opicAnswers, next);
  return next;
}

export function loadExamHistory(defaults: OpicExamRecord[]): OpicExamRecord[] {
  const saved = readJson<OpicExamRecord[]>(KEYS.examHistory, []);
  const savedById = new Map(saved.map((item) => [item.id, item]));
  const mergedDefaults = defaults.map((def) => {
    const existing = savedById.get(def.id);
    if (!existing) return def;
    return {
      ...def,
      notes: existing.notes ?? def.notes
    };
  });
  const defaultIds = new Set(defaults.map((d) => d.id));
  const customRecords = saved.filter((item) => !defaultIds.has(item.id));
  return [...customRecords, ...mergedDefaults];
}

export function saveExamHistory(records: OpicExamRecord[]): void {
  writeJson(KEYS.examHistory, records);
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
  localStorage.setItem(KEYS.packVersion, String(DATA_PACK_VERSION));
}
