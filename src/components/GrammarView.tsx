import { useState } from 'react';
import { BookOpen, CheckCircle2, Volume2 } from 'lucide-react';
import type { AppSettings, GrammarItem, UserProgress } from '../types/models';
import { makeProgressKey } from '../utils/storage';
import { playAudioWithFallback } from '../utils/tts';

interface GrammarViewProps {
  grammar: GrammarItem[];
  progressMap: Record<string, UserProgress>;
  settings: AppSettings;
  onCompleteGrammar: (id: string, isCorrect: boolean) => void;
}

export function GrammarView({
  grammar,
  progressMap,
  settings,
  onCompleteGrammar
}: GrammarViewProps) {
  const [selectedId, setSelectedId] = useState<string>(grammar[0]?.id ?? '');
  const [answerInput, setAnswerInput] = useState('');
  const [submittedAnswer, setSubmittedAnswer] = useState<string | null>(null);

  const current = grammar.find((g) => g.id === selectedId) ?? grammar[0];

  if (!current) {
    return (
      <div className="card">
        <p className="muted">등록된 문법 레슨이 없습니다.</p>
      </div>
    );
  }

  const options = current.quiz_options
    ? current.quiz_options.split('|').map((o) => o.trim())
    : [];
  const isCorrect =
    submittedAnswer !== null &&
    submittedAnswer.trim().toLowerCase() === current.quiz_answer.trim().toLowerCase();

  const selectLesson = (id: string) => {
    setSelectedId(id);
    setAnswerInput('');
    setSubmittedAnswer(null);
  };

  return (
    <>
      <div className="chip-row">
        {grammar.map((item) => {
          const done = progressMap[makeProgressKey('grammar', item.id)]?.status === 'mastered';
          return (
            <button
              key={item.id}
              className={`chip ${item.id === current.id ? 'active' : ''}`}
              onClick={() => selectLesson(item.id)}
            >
              {done ? '✓ ' : ''}
              {item.title}
            </button>
          );
        })}
      </div>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="tag tag-blue">{current.category}</span>
          {progressMap[makeProgressKey('grammar', current.id)]?.status === 'mastered' && (
            <span className="tag" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <CheckCircle2 size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
              학습 완료
            </span>
          )}
        </div>

        <h2 style={{ margin: '10px 0 4px', fontSize: '1.2rem' }}>{current.title}</h2>
        <div className="muted" style={{ marginBottom: 10 }}>
          🎯 오픽 활용: {current.opic_use_case}
        </div>

        <div className="tip-box" style={{ marginBottom: 12 }}>
          <BookOpen size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {current.summary_ko}
        </div>

        {current.wrong_example && (
          <div className="compare-wrong" style={{ marginBottom: 8 }}>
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
      </section>

      <section className="card">
        <h3 className="section-title">미니 드릴 퀴즈</h3>
        <p style={{ margin: '0 0 12px', fontWeight: 600 }}>{current.quiz_question}</p>

        {options.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {options.map((opt) => {
              const chosen = submittedAnswer === opt;
              const rightOpt = opt.toLowerCase() === current.quiz_answer.trim().toLowerCase();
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
                    setSubmittedAnswer(opt);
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
              onChange={(e) => setAnswerInput(e.target.value)}
            />
            <button
              className="btn btn-primary"
              onClick={() => {
                setSubmittedAnswer(answerInput);
                const ok =
                  answerInput.trim().toLowerCase() === current.quiz_answer.trim().toLowerCase();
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
              marginTop: 12,
              background: isCorrect ? '#dcfce7' : '#fee2e2',
              borderColor: isCorrect ? '#86efac' : '#fca5a5',
              color: isCorrect ? '#14532d' : '#7f1d1d'
            }}
          >
            <strong>{isCorrect ? '✅ 정답!' : `❌ 정답: ${current.quiz_answer}`}</strong>
            <div style={{ marginTop: 4 }}>{current.quiz_explanation}</div>
          </div>
        )}
      </section>
    </>
  );
}
