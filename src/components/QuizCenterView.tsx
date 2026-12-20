import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  Volume2
} from 'lucide-react';
import type {
  AppSettings,
  ExpressionItem,
  GrammarItem,
  ItemType,
  UserProgress,
  VocabItem
} from '../types/models';
import { makeProgressKey } from '../utils/storage';
import { playAudioWithFallback } from '../utils/tts';

interface QuizCenterViewProps {
  vocab: VocabItem[];
  grammar: GrammarItem[];
  expressions: ExpressionItem[];
  progressMap: Record<string, UserProgress>;
  settings: AppSettings;
  onRecordResult: (itemType: ItemType, itemId: string, isCorrect: boolean) => void;
}

type QuizArea = 'vocab' | 'grammar' | 'expressions' | 'konglish' | 'mixed';
type QuizScope =
  | 'all'
  | 'mastered'
  | 'weak'
  | 'week1'
  | 'week2'
  | 'week3'
  | 'week4'
  | 'week5'
  | 'week6'
  | 'week7'
  | 'topic';

interface QuizQuestion {
  uid: string;
  itemType: ItemType;
  itemId: string;
  badge: string;
  prompt: string;
  subPrompt?: string;
  audioUrl?: string;
  audioFallback: string;
  options: { key: string; label: string; subLabel?: string }[];
  correctKey: string;
  explanation: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cleanTrapLabel(raw: string): string {
  return raw
    .replace(/\s*\((어색|단순|콩글리시|X|직역|길어짐|직설적|공격적|딱딱함|막막함|일반적|한국어 추임새)\)\s*/g, '')
    .trim();
}

function maskWord(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'gi');
  if (regex.test(sentence)) return sentence.replace(regex, '_______');
  return `${sentence} (_______)`;
}

export function QuizCenterView({
  vocab,
  grammar,
  expressions,
  progressMap,
  settings,
  onRecordResult
}: QuizCenterViewProps) {
  const [area, setArea] = useState<QuizArea>('mixed');
  const [scope, setScope] = useState<QuizScope>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('전체');
  const [questionCount, setQuestionCount] = useState<number>(10);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [phase, setPhase] = useState<'setup' | 'running' | 'result'>('setup');

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    if (area === 'vocab' || area === 'mixed') vocab.forEach((v) => set.add(v.opic_topic));
    if (area === 'grammar' || area === 'mixed' || area === 'konglish') {
      grammar.forEach((g) => set.add(g.category));
    }
    if (area === 'expressions' || area === 'mixed' || area === 'konglish') {
      expressions.forEach((e) => set.add(e.opic_topic));
    }
    return ['전체', ...Array.from(set)];
  }, [area, vocab, grammar, expressions]);

  const filterByScope = <T extends { id: string }>(
    items: T[],
    itemType: ItemType,
    getTopic: (item: T) => string,
    indexSlice?: [number, number]
  ): T[] => {
    let list = items;
    if (indexSlice) {
      list = items.slice(indexSlice[0], indexSlice[1]);
    }
    if (scope === 'mastered') {
      list = list.filter((i) => progressMap[makeProgressKey(itemType, i.id)]?.status === 'mastered');
    } else if (scope === 'weak') {
      list = list.filter((i) => {
        const p = progressMap[makeProgressKey(itemType, i.id)];
        return !p || p.status === 'learning' || p.wrong_count > 0;
      });
    } else if (scope === 'topic' && selectedTopic !== '전체') {
      list = list.filter((i) => getTopic(i) === selectedTopic);
    }
    return list;
  };

  const buildQuestions = (): QuizQuestion[] => {
    const pool: QuizQuestion[] = [];
    const weekMap: Record<string, [number, number]> = {
      week1: [0, 100],
      week2: [100, 200],
      week3: [200, 300],
      week4: [300, 400],
      week5: [400, 500],
      week6: [500, 600],
      week7: [600, 700]
    };
    const slice = weekMap[scope];

    if (area === 'vocab' || area === 'mixed') {
      const vList = filterByScope(vocab, 'vocab', (v) => v.opic_topic, slice);
      vList.forEach((v) => {
        const distractors = shuffle(vocab.filter((x) => x.id !== v.id)).slice(0, 3);
        const opts = shuffle([v, ...distractors]).map((o) => ({
          key: o.id,
          label: o.word,
          subLabel: o.meaning_ko
        }));
        pool.push({
          uid: `v:${v.id}`,
          itemType: 'vocab',
          itemId: v.id,
          badge: `단어 · ${v.opic_topic}`,
          prompt: maskWord(v.example_en, v.word),
          subPrompt: v.example_ko,
          audioUrl: `./audio/vocab/${v.id}_ex.mp3`,
          audioFallback: v.example_en,
          options: opts,
          correctKey: v.id,
          explanation: `${v.word} (${v.meaning_ko}): ${v.example_en}`
        });
      });
    }

    if ((area === 'grammar' || area === 'mixed') && !slice) {
      const gList = filterByScope(grammar, 'grammar', (g) => g.category);
      gList.forEach((g) => {
        const rawOpts = (g.quiz_options || '')
          .split('|')
          .map((o) => o.trim())
          .filter(Boolean);
        if (rawOpts.length < 2) return;
        const opts = shuffle(rawOpts).map((o) => ({ key: o, label: o }));
        pool.push({
          uid: `g:${g.id}`,
          itemType: 'grammar',
          itemId: g.id,
          badge: `문법 · ${g.category}`,
          prompt: g.quiz_question,
          subPrompt: g.title,
          audioUrl: `./audio/grammar/${g.id}.mp3`,
          audioFallback: g.right_example,
          options: opts,
          correctKey: g.quiz_answer.trim(),
          explanation: g.quiz_explanation
        });
      });
    }

    if ((area === 'expressions' || area === 'mixed') && !slice) {
      const eList = filterByScope(expressions, 'expression', (e) => e.opic_topic);
      eList.forEach((e) => {
        const distractors = shuffle(expressions.filter((x) => x.id !== e.id)).slice(0, 3);
        const opts = shuffle([e, ...distractors]).map((o) => ({
          key: o.id,
          label: o.pattern_en,
          subLabel: o.meaning_ko
        }));
        pool.push({
          uid: `e:${e.id}`,
          itemType: 'expression',
          itemId: e.id,
          badge: `표현 · ${e.opic_topic}`,
          prompt: e.dialogue_q ? `Q. ${e.dialogue_q}` : '다음 뜻에 맞는 영어식 표현은?',
          subPrompt: `의도: ${e.meaning_ko}`,
          audioUrl: e.is_custom ? undefined : `./audio/expressions/${e.id}.mp3?v=3`,
          audioFallback: e.dialogue_a_en,
          options: opts,
          correctKey: e.id,
          explanation: `${e.dialogue_a_en} (${e.dialogue_a_ko})`
        });
      });
    }

    if (area === 'konglish' && !slice) {
      const gList = filterByScope(grammar, 'grammar', (g) => g.category).filter((g) =>
        Boolean(g.wrong_example)
      );
      gList.forEach((g) => {
        const otherRight = shuffle(
          grammar.filter((x) => x.id !== g.id).map((x) => x.right_example)
        ).slice(0, 2);
        const uniqueLabels = Array.from(
          new Set([g.right_example, g.wrong_example!, ...otherRight])
        );
        if (uniqueLabels.length < 2) return;
        const opts = shuffle(uniqueLabels).map((label) => ({ key: label, label }));
        pool.push({
          uid: `k_g:${g.id}`,
          itemType: 'grammar',
          itemId: g.id,
          badge: `콩글리시 탈출 · ${g.category}`,
          prompt: '콩글리시 없이 가장 자연스러운 영어 문장은?',
          subPrompt: g.right_example_ko,
          audioUrl: `./audio/grammar/${g.id}.mp3`,
          audioFallback: g.right_example,
          options: opts,
          correctKey: g.right_example,
          explanation: `${g.summary_ko} (X: ${g.wrong_example})`
        });
      });

      const eList = filterByScope(expressions, 'expression', (e) => e.opic_topic).filter((e) =>
        Boolean(e.literal_vs_natural && e.literal_vs_natural.includes('→'))
      );
      eList.forEach((e) => {
        const [leftPart] = (e.literal_vs_natural || '').split('→');
        const trap = cleanTrapLabel(leftPart || '');
        const otherPatterns = shuffle(
          expressions.filter((x) => x.id !== e.id).map((x) => x.pattern_en)
        ).slice(0, 2);
        const uniqueLabels = Array.from(
          new Set([e.pattern_en, ...(trap ? [trap] : []), ...otherPatterns])
        );
        if (uniqueLabels.length < 2) return;
        const opts = shuffle(uniqueLabels).map((label) => ({ key: label, label }));
        pool.push({
          uid: `k_e:${e.id}`,
          itemType: 'expression',
          itemId: e.id,
          badge: `콩글리시 탈출 · ${e.opic_topic}`,
          prompt: '다음 한국어 의도를 콩글리시 없이 자연스럽게 말하면?',
          subPrompt: e.meaning_ko,
          audioUrl: e.is_custom ? undefined : `./audio/expressions/${e.id}.mp3?v=3`,
          audioFallback: e.dialogue_a_en,
          options: opts,
          correctKey: e.pattern_en,
          explanation: `${e.literal_vs_natural} | 예문: ${e.dialogue_a_en}`
        });
      });

      const vList = filterByScope(vocab, 'vocab', (v) => v.opic_topic).filter((v) =>
        Boolean(v.konglish_alert && v.konglish_alert.includes('→'))
      );
      vList.forEach((v) => {
        const [leftPart, rightPart] = (v.konglish_alert || '').split('→');
        const trap = cleanTrapLabel(leftPart || '');
        const natural = cleanTrapLabel(rightPart || '');
        if (!trap || !natural || trap === natural) return;
        const otherChunks = shuffle(
          vocab
            .filter((x) => x.id !== v.id && x.collocations)
            .map((x) => x.collocations!.split('|')[0].trim())
        ).slice(0, 2);
        const uniqueLabels = Array.from(new Set([natural, trap, ...otherChunks]));
        if (uniqueLabels.length < 2) return;
        const opts = shuffle(uniqueLabels).map((label) => ({ key: label, label }));
        pool.push({
          uid: `k_v:${v.id}`,
          itemType: 'vocab',
          itemId: v.id,
          badge: `콩글리시 탈출 · ${v.opic_topic}`,
          prompt: '콩글리시 함정을 피해 자연스러운 영어 표현을 고르세요',
          subPrompt: `${v.meaning_ko} (${v.word})`,
          audioUrl: `./audio/vocab/${v.id}_ex.mp3`,
          audioFallback: v.example_en,
          options: opts,
          correctKey: natural,
          explanation: `${v.konglish_alert} | 예문: ${v.example_en}`
        });
      });
    }

    return shuffle(pool).slice(0, questionCount);
  };

  const startQuiz = (customList?: QuizQuestion[]) => {
    const list = customList ?? buildQuestions();
    if (list.length === 0) return;
    setQuestions(list);
    setQIdx(0);
    setSelectedKey(null);
    setWrongIds([]);
    setCorrectCount(0);
    setPhase('running');
  };

  const currentQ = questions[qIdx];

  if (phase === 'setup') {
    const previewCount = buildQuestions().length;

    return (
      <>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="section-title" style={{ margin: 0 }}>
            <Sparkles size={18} color="#2563eb" /> 맞춤 통합 퀴즈 설정
          </h2>

          <div>
            <div className="muted" style={{ marginBottom: 6, fontWeight: 700 }}>
              1. 출제 영역
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(
                [
                  ['mixed', '전체 혼합'],
                  ['konglish', '콩글리시 탈출'],
                  ['vocab', '단어'],
                  ['grammar', '문법'],
                  ['expressions', '표현']
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  className={`btn btn-sm ${area === k ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setArea(k);
                    setSelectedTopic('전체');
                    if ((k === 'grammar' || k === 'expressions' || k === 'konglish') && scope.startsWith('week')) {
                      setScope('all');
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6, fontWeight: 700 }}>
              2. 학습 범위 (과거 암기 · 오답 · 주차 · 주제)
            </div>
            <div className="chip-row">
              {(
                [
                  ['all', '전체'],
                  ['mastered', '과거에 외운 것'],
                  ['weak', '오답·헷갈림'],
                  ['topic', '주제/분류 선택'],
                  ...(area === 'vocab' || area === 'mixed'
                    ? [
                        ['week1', '1주차'],
                        ['week2', '2주차'],
                        ['week3', '3주차'],
                        ['week4', '4주차'],
                        ['week5', '5주차'],
                        ['week6', '6주차'],
                        ['week7', '7주차']
                      ]
                    : [])
                ] as [QuizScope, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  className={`chip ${scope === k ? 'active' : ''}`}
                  onClick={() => setScope(k)}
                >
                  {label}
                </button>
              ))}
            </div>

            {scope === 'topic' && (
              <select
                className="input-field"
                style={{ marginTop: 8 }}
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
              >
                {availableTopics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6, fontWeight: 700 }}>
              3. 문제 수 선택
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {[5, 10, 20, 30].map((cnt) => (
                <button
                  key={cnt}
                  className={`btn btn-sm ${questionCount === cnt ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setQuestionCount(cnt)}
                >
                  {cnt}문제
                </button>
              ))}
            </div>
          </div>

          {previewCount === 0 ? (
            <div className="tip-box" style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}>
              선택하신 범위에 해당하는 항목이 아직 없습니다. 범위를 바꾸거나 먼저 학습해 주세요!
            </div>
          ) : (
            <button className="btn btn-primary btn-block" onClick={() => startQuiz()}>
              <Play size={16} /> {previewCount}문제 퀴즈 시작하기
            </button>
          )}
        </section>
      </>
    );
  }

  if (phase === 'result') {
    const pct = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
    const wrongQuestions = questions.filter((q) => wrongIds.includes(q.uid));

    return (
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center' }}>
        <CheckCircle2 size={44} color="#16a34a" style={{ margin: '0 auto' }} />
        <h2 style={{ margin: 0 }}>퀴즈 완료!</h2>
        <div style={{ fontSize: '2rem', fontWeight: 800, color: '#2563eb' }}>
          {correctCount} / {questions.length} ({pct}%)
        </div>
        <div className="muted">
          맞힌 문제와 틀린 문제는 자동으로 복습 스케줄에 반영되었습니다.
        </div>

        {wrongQuestions.length > 0 && (
          <button
            className="btn btn-warning btn-block"
            onClick={() => startQuiz(shuffle(wrongQuestions))}
          >
            <RotateCcw size={16} /> 틀린 {wrongQuestions.length}문제만 다시 풀기
          </button>
        )}

        <button className="btn btn-primary btn-block" onClick={() => setPhase('setup')}>
          새 퀴즈 설정하기
        </button>
      </section>
    );
  }

  if (!currentQ) return null;

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="tag tag-blue">{currentQ.badge}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="muted" style={{ fontWeight: 700 }}>
            {qIdx + 1} / {questions.length}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            style={{ padding: '3px 8px', fontSize: '0.74rem' }}
            onClick={() => setPhase('setup')}
          >
            중단
          </button>
        </div>
      </div>

      <div className="example-box">
        <div style={{ fontWeight: 700 }}>{currentQ.prompt}</div>
        {currentQ.subPrompt && (
          <div className="muted" style={{ marginTop: 4, fontSize: '0.82rem' }}>
            {currentQ.subPrompt}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {currentQ.options.map((opt) => {
          const isSelected = selectedKey === opt.key;
          const isCorrect = opt.key === currentQ.correctKey;
          let cls = 'quiz-option';
          if (selectedKey !== null) {
            if (isCorrect) cls += ' correct';
            else if (isSelected) cls += ' wrong';
          }
          return (
            <button
              key={opt.key}
              className={cls}
              disabled={selectedKey !== null}
              onClick={() => {
                setSelectedKey(opt.key);
                if (isCorrect) {
                  setCorrectCount((c) => c + 1);
                } else {
                  setWrongIds((prev) => [...prev, currentQ.uid]);
                }
                onRecordResult(currentQ.itemType, currentQ.itemId, isCorrect);
                playAudioWithFallback(
                  currentQ.audioUrl,
                  currentQ.audioFallback,
                  settings.ttsRate,
                  settings.ttsLang
                );
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong>{opt.label}</strong>
                {opt.subLabel && (
                  <span className="muted" style={{ fontSize: '0.8rem', textAlign: 'right' }}>
                    {opt.subLabel}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {selectedKey !== null && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="tip-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <strong>{selectedKey === currentQ.correctKey ? '✅ 정답!' : '❌ 오답'}</strong>
              <button
                className="btn btn-soft btn-sm"
                onClick={() =>
                  playAudioWithFallback(
                    currentQ.audioUrl,
                    currentQ.audioFallback,
                    settings.ttsRate,
                    settings.ttsLang
                  )
                }
              >
                <Volume2 size={14} /> 듣기
              </button>
            </div>
            <div>{currentQ.explanation}</div>
          </div>

          <button
            className="btn btn-primary btn-block"
            onClick={() => {
              if (qIdx + 1 >= questions.length) {
                setPhase('result');
              } else {
                setQIdx((i) => i + 1);
                setSelectedKey(null);
              }
            }}
          >
            {qIdx + 1 >= questions.length ? '결과 보기 →' : '다음 문제 →'}
          </button>
        </div>
      )}
    </section>
  );
}
