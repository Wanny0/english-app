import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Volume2
} from 'lucide-react';
import type { AppSettings, ExpressionItem, UserProgress } from '../types/models';
import { makeProgressKey } from '../utils/storage';
import { playAudioWithFallback } from '../utils/tts';

interface ExpressionsViewProps {
  expressions: ExpressionItem[];
  progressMap: Record<string, UserProgress>;
  settings: AppSettings;
  onToggleMastered: (id: string) => void;
  onAddExpression: (item: ExpressionItem) => void;
  onDeleteExpression: (id: string) => void;
}

const EXPR_CURSOR_KEY = 'opic_app_expr_cursor_v1';

function readExprCursorMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(EXPR_CURSOR_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeExprCursor(topic: string, id: string): void {
  try {
    const map = readExprCursorMap();
    map[topic] = id;
    localStorage.setItem(EXPR_CURSOR_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function ExpressionsView({
  expressions,
  progressMap,
  settings,
  onToggleMastered,
  onAddExpression,
  onDeleteExpression
}: ExpressionsViewProps) {
  const [topicFilter, setTopicFilter] = useState('전체');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [hideMastered, setHideMastered] = useState(true);
  const [hideEnglish, setHideEnglish] = useState(false);
  const [hideKorean, setHideKorean] = useState(false);
  const [tempRevealIds, setTempRevealIds] = useState<Record<string, boolean>>({});
  const [showForm, setShowForm] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const restoredScopeRef = useRef('');

  const [topic, setTopic] = useState('나만의 표현');
  const [patternEn, setPatternEn] = useState('');
  const [meaningKo, setMeaningKo] = useState('');
  const [dialogueQ, setDialogueQ] = useState('');
  const [dialogueAEn, setDialogueAEn] = useState('');
  const [dialogueAKo, setDialogueAKo] = useState('');
  const [usageTip, setUsageTip] = useState('');

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    expressions.forEach((e) => {
      counts.set(e.opic_topic, (counts.get(e.opic_topic) ?? 0) + 1);
    });
    return [
      { name: '전체', count: expressions.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count }))
    ];
  }, [expressions]);

  const filtered = useMemo(() => {
    const byTopic =
      topicFilter === '전체'
        ? expressions
        : expressions.filter((e) => e.opic_topic === topicFilter);
    if (!hideMastered) return byTopic;
    return byTopic.filter(
      (e) => progressMap[makeProgressKey('expression', e.id)]?.status !== 'mastered'
    );
  }, [expressions, topicFilter, hideMastered, progressMap]);

  useEffect(() => {
    const scopeKey = `${topicFilter}|${hideMastered}`;
    if (restoredScopeRef.current === scopeKey) return;
    restoredScopeRef.current = scopeKey;
    const savedId = readExprCursorMap()[topicFilter];
    const foundIdx = savedId ? filtered.findIndex((e) => e.id === savedId) : -1;
    const targetIdx = foundIdx >= 0 ? foundIdx : 0;
    setCurrentIdx(targetIdx);
    requestAnimationFrame(() => {
      const el = carouselRef.current;
      if (el && el.clientWidth > 0) {
        el.scrollTo({ left: targetIdx * (el.clientWidth + 12), behavior: 'auto' });
      }
    });
  }, [topicFilter, hideMastered, filtered]);

  const safeIdx = filtered.length > 0 ? Math.min(currentIdx, filtered.length - 1) : 0;
  const activeItemId = filtered[safeIdx]?.id;

  useEffect(() => {
    if (activeItemId && restoredScopeRef.current === `${topicFilter}|${hideMastered}`) {
      writeExprCursor(topicFilter, activeItemId);
    }
  }, [activeItemId, topicFilter, hideMastered]);

  const scrollToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, filtered.length - 1));
    setCurrentIdx(clamped);
    const el = carouselRef.current;
    if (el) {
      el.scrollTo({ left: clamped * (el.clientWidth + 12), behavior: 'smooth' });
    }
  };

  const handleTopicChange = (t: string) => {
    setTopicFilter(t);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patternEn.trim() || !meaningKo.trim() || !dialogueAEn.trim()) return;

    const newItem: ExpressionItem = {
      id: `custom_${Date.now()}`,
      opic_topic: topic.trim() || '나만의 표현',
      pattern_en: patternEn.trim(),
      meaning_ko: meaningKo.trim(),
      dialogue_q: dialogueQ.trim(),
      dialogue_a_en: dialogueAEn.trim(),
      dialogue_a_ko: dialogueAKo.trim() || meaningKo.trim(),
      usage_tip: usageTip.trim(),
      is_custom: true
    };

    onAddExpression(newItem);
    setPatternEn('');
    setMeaningKo('');
    setDialogueQ('');
    setDialogueAEn('');
    setDialogueAKo('');
    setUsageTip('');
    setShowForm(false);
    handleTopicChange('전체');
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="muted">분류별 총 {filtered.length}개 표현</span>
        <button className="btn btn-primary btn-sm" onClick={() => setShowForm((s) => !s)}>
          <Plus size={15} /> {showForm ? '닫기' : '나만의 표현 추가'}
        </button>
      </div>

      {showForm && (
        <form
          className="card"
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <h3 className="section-title" style={{ margin: 0 }}>
            새 영어식 표현 추가
          </h3>
          <input
            className="input-field"
            placeholder="주제 (예: 필러/말문트기, 여가/취미)"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <input
            className="input-field"
            placeholder="핵심 영어 표현 * (예: It depends on the day.)"
            value={patternEn}
            onChange={(e) => setPatternEn(e.target.value)}
            required
          />
          <input
            className="input-field"
            placeholder="한국어 뜻 * (예: 그날그날 달라요.)"
            value={meaningKo}
            onChange={(e) => setMeaningKo(e.target.value)}
            required
          />
          <input
            className="input-field"
            placeholder="예상 질문 (선택)"
            value={dialogueQ}
            onChange={(e) => setDialogueQ(e.target.value)}
          />
          <textarea
            className="input-field"
            rows={2}
            placeholder="실전 영어 예문 *"
            value={dialogueAEn}
            onChange={(e) => setDialogueAEn(e.target.value)}
            required
          />
          <input
            className="input-field"
            placeholder="예문 한국어 해석"
            value={dialogueAKo}
            onChange={(e) => setDialogueAKo(e.target.value)}
          />
          <input
            className="input-field"
            placeholder="사용 팁 (선택)"
            value={usageTip}
            onChange={(e) => setUsageTip(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-block">
            저장하기
          </button>
        </form>
      )}

      <div className="chip-row">
        {topics.map((t) => (
          <button
            key={t.name}
            className={`chip ${topicFilter === t.name ? 'active' : ''}`}
            onClick={() => handleTopicChange(t.name)}
          >
            {t.name} ({t.count})
          </button>
        ))}
      </div>

      <div className="swipe-toolbar">
        <div className="swipe-nav-group">
          <button
            className="btn btn-secondary btn-sm"
            disabled={safeIdx <= 0}
            onClick={() => scrollToSlide(safeIdx - 1)}
            aria-label="이전 표현"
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
            aria-label="다음 표현"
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
            className={`btn btn-sm ${hideEnglish ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setHideEnglish((v) => !v);
              setTempRevealIds({});
            }}
          >
            {hideEnglish ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideEnglish ? '영어 보이기' : '영어 숨기기'}
          </button>
          <button
            className={`btn btn-sm ${hideKorean ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setHideKorean((v) => !v);
              setTempRevealIds({});
            }}
          >
            {hideKorean ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideKorean ? '해석 보이기' : '해석 숨기기'}
          </button>
        </div>
      </div>

      {filtered.length === 0 && expressions.length > 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
          <div style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 6 }}>
            🎉 이 주제의 표현을 모두 암기 완료했습니다!
          </div>
          <p className="muted" style={{ marginTop: 0, marginBottom: 14 }}>
            암기 완료한 표현도 다시 보려면 아래 버튼을 눌러 주세요.
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setHideMastered(false)}>
            완료 포함해서 다시 보기
          </button>
        </div>
      ) : (
        <div ref={carouselRef} className="swipe-carousel" onScroll={handleScroll}>
        {filtered.map((item) => {
          const mastered =
            progressMap[makeProgressKey('expression', item.id)]?.status === 'mastered';
          const revealed = Boolean(tempRevealIds[item.id]);
          const showEng = !hideEnglish || revealed;
          const showKor = !hideKorean || revealed;

          return (
            <article key={item.id} className="card swipe-slide">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <span className="tag tag-blue">{item.opic_topic}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-soft btn-sm"
                    onClick={() =>
                      playAudioWithFallback(
                        item.is_custom ? undefined : `./audio/expressions/${item.id}_p.mp3?v=3`,
                        item.pattern_en.replace(/\.{3}/g, '').replace(/\s+/g, ' ').trim(),
                        settings.ttsRate,
                        settings.ttsLang
                      )
                    }
                  >
                    <Volume2 size={14} /> 패턴 듣기
                  </button>
                  <button
                    className={`btn btn-sm ${mastered ? 'btn-success' : 'btn-secondary'}`}
                    onClick={() => onToggleMastered(item.id)}
                  >
                    <Check size={14} /> {mastered ? '암기됨' : '체크'}
                  </button>
                  {item.is_custom && (
                    <button
                      className="btn btn-danger btn-sm"
                      aria-label="삭제"
                      onClick={() => onDeleteExpression(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {showEng ? (
                <h3 style={{ margin: '10px 0 4px', fontSize: '1.12rem', color: '#1d4ed8' }}>
                  {item.pattern_en}
                </h3>
              ) : (
                <div
                  className="masked-box"
                  style={{ margin: '10px 0 6px' }}
                  onClick={() => setTempRevealIds((prev) => ({ ...prev, [item.id]: true }))}
                >
                  🙈 영어 패턴 숨김 (탭해서 확인)
                </div>
              )}

              {showKor ? (
                <div style={{ fontWeight: 700, marginBottom: 8 }}>{item.meaning_ko}</div>
              ) : (
                <div
                  className="masked-box"
                  style={{ marginBottom: 8, padding: 8 }}
                  onClick={() => setTempRevealIds((prev) => ({ ...prev, [item.id]: true }))}
                >
                  🙈 한국어 뜻 숨김 (탭해서 확인)
                </div>
              )}

              {item.literal_vs_natural && (
                <div className="tip-box" style={{ marginBottom: 8 }}>
                  🔄 {item.literal_vs_natural}
                </div>
              )}

              <div className="example-box">
                {item.dialogue_q && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 4
                    }}
                  >
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      Q. {item.dialogue_q}
                    </span>
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '2px 7px', fontSize: '0.72rem', flexShrink: 0 }}
                      onClick={() =>
                        playAudioWithFallback(
                          item.is_custom ? undefined : `./audio/expressions/${item.id}_q.mp3?v=3`,
                          item.dialogue_q || '',
                          settings.ttsRate,
                          settings.ttsLang
                        )
                      }
                    >
                      <Volume2 size={12} /> Q 듣기
                    </button>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 6,
                    marginTop: 4
                  }}
                >
                  <div style={{ flex: 1 }}>
                    {showEng ? (
                      <div style={{ fontWeight: 700 }}>A. {item.dialogue_a_en}</div>
                    ) : (
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        A. (영어 예문 숨김 — 위 박스를 탭하면 보입니다)
                      </div>
                    )}
                  </div>
                  <button
                    className="btn btn-soft btn-sm"
                    style={{ padding: '2px 7px', fontSize: '0.72rem', flexShrink: 0 }}
                    onClick={() =>
                      playAudioWithFallback(
                        item.is_custom ? undefined : `./audio/expressions/${item.id}.mp3?v=3`,
                        item.dialogue_a_en,
                        settings.ttsRate,
                        settings.ttsLang
                      )
                    }
                  >
                    <Volume2 size={12} /> A 듣기
                  </button>
                </div>
                {showKor && (
                  <div className="muted" style={{ marginTop: 3 }}>
                    {item.dialogue_a_ko}
                  </div>
                )}
              </div>

              {item.usage_tip && (
                <div className="muted" style={{ marginTop: 8, fontSize: '0.82rem' }}>
                  💡 {item.usage_tip}
                </div>
              )}
            </article>
          );
        })}
        </div>
      )}

      <div className="muted" style={{ textAlign: 'center', fontSize: '0.76rem' }}>
        👈 좌우로 스와이프하거나 화살표로 표현 카드를 넘기며 말하기 연습을 해보세요
      </div>
    </>
  );
}
