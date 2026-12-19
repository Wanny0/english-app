import { useMemo, useState } from 'react';
import { Check, Plus, Trash2, Volume2 } from 'lucide-react';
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

export function ExpressionsView({
  expressions,
  progressMap,
  settings,
  onToggleMastered,
  onAddExpression,
  onDeleteExpression
}: ExpressionsViewProps) {
  const [topicFilter, setTopicFilter] = useState('전체');
  const [showForm, setShowForm] = useState(false);

  const [topic, setTopic] = useState('나만의 표현');
  const [patternEn, setPatternEn] = useState('');
  const [meaningKo, setMeaningKo] = useState('');
  const [dialogueQ, setDialogueQ] = useState('');
  const [dialogueAEn, setDialogueAEn] = useState('');
  const [dialogueAKo, setDialogueAKo] = useState('');
  const [usageTip, setUsageTip] = useState('');

  const topics = useMemo(() => {
    const unique = Array.from(new Set(expressions.map((e) => e.opic_topic)));
    return ['전체', ...unique];
  }, [expressions]);

  const filtered = useMemo(() => {
    if (topicFilter === '전체') return expressions;
    return expressions.filter((e) => e.opic_topic === topicFilter);
  }, [expressions, topicFilter]);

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
    setTopicFilter('전체');
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="muted">총 {filtered.length}개 표현</span>
        <button className="btn btn-primary btn-sm" onClick={() => setShowForm((s) => !s)}>
          <Plus size={15} /> {showForm ? '닫기' : '나만의 표현 추가'}
        </button>
      </div>

      {showForm && (
        <form className="card" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 className="section-title" style={{ margin: 0 }}>
            새 영어식 표현 추가
          </h3>
          <input
            className="input-field"
            placeholder="주제 (예: 필러/말문트기, 여가, 직장)"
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
            key={t}
            className={`chip ${topicFilter === t ? 'active' : ''}`}
            onClick={() => setTopicFilter(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.map((item) => {
        const mastered = progressMap[makeProgressKey('expression', item.id)]?.status === 'mastered';
        return (
          <article key={item.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="tag tag-blue">{item.opic_topic}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="btn btn-soft btn-sm"
                  onClick={() =>
                    playAudioWithFallback(
                      item.is_custom ? undefined : `./audio/expressions/${item.id}.mp3`,
                      item.dialogue_a_en,
                      settings.ttsRate,
                      settings.ttsLang
                    )
                  }
                >
                  <Volume2 size={14} /> 듣기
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

            <h3 style={{ margin: '10px 0 4px', fontSize: '1.1rem', color: '#1d4ed8' }}>
              {item.pattern_en}
            </h3>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>{item.meaning_ko}</div>

            {item.literal_vs_natural && (
              <div className="tip-box" style={{ marginBottom: 8 }}>
                🔄 {item.literal_vs_natural}
              </div>
            )}

            <div className="example-box">
              {item.dialogue_q && (
                <div className="muted" style={{ fontSize: '0.82rem', marginBottom: 4 }}>
                  Q. {item.dialogue_q}
                </div>
              )}
              <div style={{ fontWeight: 700 }}>A. {item.dialogue_a_en}</div>
              <div className="muted" style={{ marginTop: 3 }}>
                {item.dialogue_a_ko}
              </div>
            </div>

            {item.usage_tip && (
              <div className="muted" style={{ marginTop: 8, fontSize: '0.82rem' }}>
                💡 {item.usage_tip}
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}
