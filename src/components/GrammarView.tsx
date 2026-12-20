import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Volume2
} from 'lucide-react';
import type { AppSettings, GrammarItem, UserProgress } from '../types/models';
import { makeProgressKey } from '../utils/storage';
import { playAudioWithFallback } from '../utils/tts';

interface GrammarViewProps {
  grammar: GrammarItem[];
  progressMap: Record<string, UserProgress>;
  settings: AppSettings;
  onCompleteGrammar: (id: string, isCorrect: boolean) => void;
}

const GRAMMAR_CURSOR_KEY = 'opic_app_grammar_cursor_v1';

function readGrammarCursorMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(GRAMMAR_CURSOR_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeGrammarCursor(category: string, id: string): void {
  try {
    const map = readGrammarCursorMap();
    map[category] = id;
    localStorage.setItem(GRAMMAR_CURSOR_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function GrammarView({
  grammar,
  progressMap,
  settings,
  onCompleteGrammar
}: GrammarViewProps) {
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [hideMastered, setHideMastered] = useState(true);
  const [hideExamples, setHideExamples] = useState(false);
  const [hideQuiz, setHideQuiz] = useState(false);
  const [tempRevealIds, setTempRevealIds] = useState<Record<string, boolean>>({});
  const [answersById, setAnswersById] = useState<Record<string, string>>({});
  const [submittedById, setSubmittedById] = useState<Record<string, string>>({});
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const restoredScopeRef = useRef('');

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    grammar.forEach((g) => {
      counts.set(g.category, (counts.get(g.category) ?? 0) + 1);
    });
    return [
      { name: '전체', count: grammar.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count }))
    ];
  }, [grammar]);

  const filtered = useMemo(() => {
    const byCat =
      selectedCategory === '전체'
        ? grammar
        : grammar.filter((g) => g.category === selectedCategory);
    if (!hideMastered) return byCat;
    return byCat.filter(
      (g) => progressMap[makeProgressKey('grammar', g.id)]?.status !== 'mastered'
    );
  }, [grammar, selectedCategory, hideMastered, progressMap]);

  useEffect(() => {
    const scopeKey = `${selectedCategory}|${hideMastered}`;
    if (restoredScopeRef.current === scopeKey) return;
    restoredScopeRef.current = scopeKey;
    const savedId = readGrammarCursorMap()[selectedCategory];
    const foundIdx = savedId ? filtered.findIndex((g) => g.id === savedId) : -1;
    const targetIdx = foundIdx >= 0 ? foundIdx : 0;
    setCurrentIdx(targetIdx);
    requestAnimationFrame(() => {
      const el = carouselRef.current;
      if (el && el.clientWidth > 0) {
        el.scrollTo({ left: targetIdx * (el.clientWidth + 12), behavior: 'auto' });
      }
    });
  }, [selectedCategory, hideMastered, filtered]);

  const safeIdx = filtered.length > 0 ? Math.min(currentIdx, filtered.length - 1) : 0;
  const activeItemId = filtered[safeIdx]?.id;

  useEffect(() => {
    if (activeItemId && restoredScopeRef.current === `${selectedCategory}|${hideMastered}`) {
      writeGrammarCursor(selectedCategory, activeItemId);
    }
  }, [activeItemId, selectedCategory, hideMastered]);

  const scrollToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, filtered.length - 1));
    setCurrentIdx(clamped);
    const el = carouselRef.current;
    if (el) {
      el.scrollTo({ left: clamped * (el.clientWidth + 12), behavior: 'smooth' });
    }
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    setCurrentIdx(0);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  };

  const handleScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / (el.clientWidth + 12));
    if (idx !== currentIdx && idx >= 0 && idx < filtered.length) {
      setCurrentIdx(idx);
    }
  };

  if (grammar.length === 0) {
    return (
      <div className="card">
        <p className="muted">등록된 문법 레슨이 없습니다.</p>
      </div>
    );
  }

  return (
    <>
      <div className="chip-row">
        {categories.map((cat) => (
          <button
            key={cat.name}
            className={`chip ${selectedCategory === cat.name ? 'active' : ''}`}
            onClick={() => handleCategoryChange(cat.name)}
          >
            {cat.name} ({cat.count})
          </button>
        ))}
      </div>

      <div className="swipe-toolbar">
        <div className="swipe-nav-group">
          <button
            className="btn btn-secondary btn-sm"
            disabled={safeIdx <= 0}
            onClick={() => scrollToSlide(safeIdx - 1)}
            aria-label="이전 문법"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="muted" style={{ fontWeight: 700 }}>
            {filtered.length ? `${safeIdx + 1} / ${filtered.length}` : '0 / 0'}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={safeIdx >= filtered.length - 1}
            onClick={() => scrollToSlide(safeIdx + 1)}
            aria-label="다음 문법"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button
            className={`btn btn-sm ${hideMastered ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setHideMastered((v) => !v)}
          >
            {hideMastered ? '완료 제외' : '완료 포함'}
          </button>
          <button
            className={`btn btn-sm ${hideExamples ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setHideExamples((v) => !v);
              setTempRevealIds({});
            }}
          >
            {hideExamples ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideExamples ? '예문 보이기' : '예문 숨기기'}
          </button>
          <button
            className={`btn btn-sm ${hideQuiz ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setHideQuiz((v) => !v)}
          >
            {hideQuiz ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideQuiz ? '퀴즈 보이기' : '퀴즈 숨기기'}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
          <div style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 6 }}>
            🎉 이 분류의 문법을 모두 학습 완료했습니다!
          </div>
          <p className="muted" style={{ marginTop: 0, marginBottom: 14 }}>
            완료한 문법도 다시 보려면 아래 버튼을 눌러 주세요.
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setHideMastered(false)}>
            완료 포함해서 다시 보기
          </button>
        </div>
      ) : (
        <div
          ref={carouselRef}
          className="swipe-carousel"
          onScroll={handleScroll}
        >
        {filtered.map((current) => {
          const done = progressMap[makeProgressKey('grammar', current.id)]?.status === 'mastered';
          const options = current.quiz_options
            ? current.quiz_options.split('|').map((o) => o.trim())
            : [];
          const submittedAnswer = submittedById[current.id] ?? null;
          const answerInput = answersById[current.id] ?? '';
          const isCorrect =
            submittedAnswer !== null &&
            submittedAnswer.trim().toLowerCase() === current.quiz_answer.trim().toLowerCase();
          const showExample = !hideExamples || Boolean(tempRevealIds[current.id]);

          return (
            <div key={current.id} className="swipe-slide" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <section className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="tag tag-blue">{current.category}</span>
                  {done && (
                    <span className="tag" style={{ background: '#dcfce7', color: '#16a34a' }}>
                      <CheckCircle2 size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                      학습 완료
                    </span>
                  )}
                </div>

                <h2 style={{ margin: '8px 0 4px', fontSize: '1.15rem' }}>{current.title}</h2>
                <div className="muted" style={{ marginBottom: 8 }}>
                  🎯 오픽 활용: {current.opic_use_case}
                </div>

                <div className="tip-box" style={{ marginBottom: 10 }}>
                  <BookOpen size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {current.summary_ko}
                </div>

                {showExample ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {current.wrong_example && (
                      <div className="compare-wrong">
                        <strong>❌ 흔한 실수 (콩글리시)</strong>
                        <div style={{ marginTop: 2 }}>{current.wrong_example}</div>
                      </div>
                    )}

                    <div className="compare-right">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>⭕ 자연스러운 영어</strong>
                        <button
                          className="btn btn-soft btn-sm"
                          onClick={() =>
                            playAudioWithFallback(
                              `./audio/grammar/${current.id}.mp3`,
                              current.right_example,
                              settings.ttsRate,
                              settings.ttsLang
                            )
                          }
                        >
                          <Volume2 size={14} /> 듣기
                        </button>
                      </div>
                      <div style={{ marginTop: 4, fontWeight: 700 }}>{current.right_example}</div>
                      <div className="muted" style={{ marginTop: 2 }}>
                        {current.right_example_ko}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="masked-box"
                    onClick={() =>
                      setTempRevealIds((prev) => ({ ...prev, [current.id]: true }))
                    }
                  >
                    🙈 예문이 숨겨져 있습니다 (탭해서 이 카드 예문 확인)
                  </div>
                )}
              </section>

              {!hideQuiz && (
                <section className="card">
                  <h3 className="section-title" style={{ marginBottom: 8 }}>
                    미니 드릴 퀴즈
                  </h3>
                  <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: '0.92rem' }}>
                    {current.quiz_question}
                  </p>

                  {options.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {options.map((opt) => {
                        const chosen = submittedAnswer === opt;
                        const rightOpt =
                          opt.toLowerCase() === current.quiz_answer.trim().toLowerCase();
                        let cls = 'quiz-option';
                        if (submittedAnswer !== null) {
                          if (rightOpt) cls += ' correct';
                          else if (chosen) cls += ' wrong';
                        }
                        return (
                          <button
                            key={opt}
                            className={cls}
                            disabled={submittedAnswer !== null}
                            onClick={() => {
                              setSubmittedById((prev) => ({ ...prev, [current.id]: opt }));
                              onCompleteGrammar(current.id, rightOpt);
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="input-field"
                        placeholder="정답을 입력하세요"
                        value={answerInput}
                        onChange={(e) =>
                          setAnswersById((prev) => ({ ...prev, [current.id]: e.target.value }))
                        }
                      />
                      <button
                        className="btn btn-primary"
                        onClick={() => {
                          setSubmittedById((prev) => ({ ...prev, [current.id]: answerInput }));
                          const ok =
                            answerInput.trim().toLowerCase() ===
                            current.quiz_answer.trim().toLowerCase();
                          onCompleteGrammar(current.id, ok);
                        }}
                      >
                        확인
                      </button>
                    </div>
                  )}

                  {submittedAnswer !== null && (
                    <div
                      className="tip-box"
                      style={{
                        marginTop: 10,
                        background: isCorrect ? '#dcfce7' : '#fee2e2',
                        borderColor: isCorrect ? '#86efac' : '#fca5a5',
                        color: isCorrect ? '#14532d' : '#7f1d1d'
                      }}
                    >
                      <strong>
                        {isCorrect ? '✅ 정답!' : `❌ 정답: ${current.quiz_answer}`}
                      </strong>
                      <div style={{ marginTop: 4 }}>{current.quiz_explanation}</div>
                    </div>
                  )}
                </section>
              )}
            </div>
          );
        })}
        </div>
      )}

      <div className="muted" style={{ textAlign: 'center', fontSize: '0.76rem' }}>
        👈 좌우로 스와이프하거나 화살표로 다음 문법 카드를 넘기세요
      </div>
    </>
  );
}
