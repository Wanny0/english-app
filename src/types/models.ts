export type TabKey =
  | 'home'
  | 'vocab'
  | 'grammar'
  | 'expressions'
  | 'quiz'
  | 'speaking'
  | 'data';

export interface VocabItem {
  id: string;
  word: string;
  part_of_speech: string;
  phonetic?: string;
  meaning_ko: string;
  opic_topic: string;
  level?: string;
  image_keyword?: string;
  image_url?: string;
  memory_tip?: string;
  example_en: string;
  example_ko: string;
  nuance_note?: string;
  synonyms?: string;
  collocations?: string;
  word_forms?: string;
  konglish_alert?: string;
}

export type GrammarQuizType = 'choice' | 'blank' | 'order';

export interface GrammarItem {
  id: string;
  category: string;
  title: string;
  opic_use_case: string;
  summary_ko: string;
  wrong_example?: string;
  right_example: string;
  right_example_ko: string;
  quiz_type: GrammarQuizType;
  quiz_question: string;
  quiz_options?: string;
  quiz_answer: string;
  quiz_explanation: string;
}

export interface ExpressionItem {
  id: string;
  opic_topic: string;
  pattern_en: string;
  meaning_ko: string;
  literal_vs_natural?: string;
  dialogue_q?: string;
  dialogue_a_en: string;
  dialogue_a_ko: string;
  usage_tip?: string;
  is_custom?: boolean;
}

export type LearningStatus = 'new' | 'learning' | 'mastered';
export type ItemType = 'vocab' | 'grammar' | 'expression';

export interface UserProgress {
  item_type: ItemType;
  item_id: string;
  status: LearningStatus;
  ease_factor: number;
  interval_days: number;
  next_review_at: string;
  wrong_count: number;
  last_studied_at: string;
}

export interface AppSettings {
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  openaiApiKey?: string;
}

export interface StudyStats {
  streakDays: number;
  lastStudyDate: string; // YYYY-MM-DD
}

export interface OpicQuestionItem {
  id: string;
  topic: string;
  question_en: string;
  question_ko: string;
  model_answer_en: string;
  model_answer_ko: string;
  key_expressions: string[];
}

export interface OpicExamRecord {
  id: string;
  date: string;
  level: string;
  title: string;
  summary_ko: string;
  notes?: string;
  is_custom?: boolean;
  questions: OpicQuestionItem[];
}
