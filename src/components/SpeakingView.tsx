import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Timer,
  Volume2
} from 'lucide-react';
import dialoguesJson from '../../data/samples/dialogues_sample.json';
import type { AppSettings, ExpressionItem } from '../types/models';
import {
  isRecordingSupported,
  startVoiceRecording,
  type VoiceRecorderSession
} from '../utils/recorder';
import { playAudioWithFallback } from '../utils/tts';

interface DialogueTurn {
  speaker: 'A' | 'B';
  en: string;
  ko: string;
}

interface DialogueScenario {
  id: string;
  topic: string;
  title: string;
  summary_ko: string;
  turns: DialogueTurn[];
}

interface SpeakingViewProps {
  expressions: ExpressionItem[];
  settings: AppSettings;
}

const DIALOGUES = dialoguesJson as DialogueScenario[];

export function SpeakingView({ expressions, settings }: SpeakingViewProps) {
  const [subMode, setSubMode] = useState<'dialogue' | 'shadowing' | 'opic'>('dialogue');
  const [selectedDialogueId, setSelectedDialogueId] = useState<string>(DIALOGUES[0]?.id ?? '');
  const [hideMyLines, setHideMyLines] = useState(false);

  // 따라 말하기(섀도잉) 상태
  const [shadowIdx, setShadowIdx] = useState(0);

  // 오픽 1분 말하기 타이머 상태
  const opicQuestions = useMemo(
    () => expressions.filter((e) => Boolean(e.dialogue_q)).slice(0, 20),
    [expressions]
  );
  const [opicIdx, setOpicIdx] = useState(0);
  const [timerDuration, setTimerDuration] = useState<60 | 90>(60);
  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState(false);

  // 마이크 녹음 상태 (공통)
  const [recordingKey, setRecordingKey] = useState<string | null>(null);
  const [recordedUrls, setRecordedUrls] = useState<Record<string, string>>({});
  const [recError, setRecError] = useState('');
  const recorderRef = useRef<VoiceRecorderSession | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const toggleRecording = async (key: string) => {
    setRecError('');
    if (recordingKey === key && recorderRef.current) {
      const url = await recorderRef.current.stop();
      recorderRef.current = null;
      setRecordingKey(null);
      setRecordedUrls((prev) => ({ ...prev, [key]: url }));
      return;
    }

    if (recorderRef.current) {
      await recorderRef.current.stop();
      recorderRef.current = null;
    }

    try {
      const session = await startVoiceRecording();
      recorderRef.current = session;
      setRecordingKey(key);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : '녹음을 시작할 수 없습니다.');
    }
  };

  const playRecorded = (url: string) => {
    const audio = new Audio(url);
    audio.play().catch(() => {
      setRecError('녹음된 음성을 재생할 수 없습니다.');
    });
  };

  const currentDialogue =
    DIALOGUES.find((d) => d.id === selectedDialogueId) ?? DIALOGUES[0];
  const currentShadow = expressions[shadowIdx % Math.max(1, expressions.length)];
  const currentOpic = opicQuestions[opicIdx % Math.max(1, opicQuestions.length)];

  return (
    <>
      <div className="segmented">
        <button
          className={subMode === 'dialogue' ? 'active' : ''}
          onClick={() => setSubMode('dialogue')}
        >
          티키타카 대화
        </button>
        <button
          className={subMode === 'shadowing' ? 'active' : ''}
          onClick={() => setSubMode('shadowing')}
        >
          따라 말하기
        </button>
        <button
          className={subMode === 'opic' ? 'active' : ''}
          onClick={() => setSubMode('opic')}
        >
          오픽 1분 타이머
        </button>
      </div>

      {recError && (
        <div
          className="tip-box"
          style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}
        >
          ⚠️ {recError}
        </div>
      )}

      {!isRecordingSupported() && (
        <div className="tip-box">
          ℹ️ 현재 브라우저는 마이크 녹음을 지원하지 않아 원어민 듣기 연습만 가능합니다.
        </div>
      )}

      {subMode === 'dialogue' && currentDialogue && (
        <>
          <div className="chip-row">
            {DIALOGUES.map((dlg) => (
              <button
                key={dlg.id}
                className={`chip ${dlg.id === currentDialogue.id ? 'active' : ''}`}
                onClick={() => setSelectedDialogueId(dlg.id)}
              >
                {dlg.topic}
              </button>
            ))}
          </div>

          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{currentDialogue.title}</h3>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {currentDialogue.summary_ko}
                </div>
              </div>
              <button
                className={`btn btn-sm ${hideMyLines ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setHideMyLines((v) => !v)}
              >
                {hideMyLines ? <Eye size={14} /> : <EyeOff size={14} />}
                {hideMyLines ? '내 대사 보기' : '내 대사 숨김'}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {currentDialogue.turns.map((turn, idx) => {
                const isMe = turn.speaker === 'B';
                const recKey = `${currentDialogue.id}_${idx}`;
                const isRec = recordingKey === recKey;
                const audioUrl = `./audio/dialogues/${currentDialogue.id}_${idx}.mp3`;

                return (
                  <div
                    key={recKey}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: isMe ? '#eff6ff' : '#f8fafc',
                      border: `1px solid ${isMe ? '#bfdbfe' : '#e2e8f0'}`
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 4
                      }}
                    >
                      <span className={`tag ${isMe ? 'tag-blue' : ''}`}>
                        {isMe ? '나 (B)' : '상대방 (A)'}
                      </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="btn btn-soft btn-sm"
                          style={{ padding: '3px 8px', fontSize: '0.74rem' }}
                          onClick={() =>
                            playAudioWithFallback(audioUrl, turn.en, settings.ttsRate, settings.ttsLang)
                          }
                        >
                          <Volume2 size={13} /> 듣기
                        </button>
                        {isMe && isRecordingSupported() && (
                          <button
                            className={`btn btn-sm ${isRec ? 'btn-danger' : 'btn-secondary'}`}
                            style={{ padding: '3px 8px', fontSize: '0.74rem' }}
                            onClick={() => toggleRecording(recKey)}
                          >
                            {isRec ? <Square size={12} /> : <Mic size={12} />}
                            {isRec ? '정지' : '녹음'}
                          </button>
                        )}
                        {isMe && recordedUrls[recKey] && (
                          <button
                            className="btn btn-success btn-sm"
                            style={{ padding: '3px 8px', fontSize: '0.74rem' }}
                            onClick={() => playRecorded(recordedUrls[recKey])}
                          >
                            내 음성
                          </button>
                        )}
                      </div>
                    </div>

                    {isMe && hideMyLines ? (
                      <div className="muted" style={{ fontSize: '0.84rem' }}>
                        (한글 뜻을 보고 영어로 말해 보세요)
                      </div>
                    ) : (
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{turn.en}</div>
                    )}
                    <div className="muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                      {turn.ko}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {subMode === 'shadowing' && currentShadow && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="tag tag-blue">{currentShadow.opic_topic}</span>
            <span className="muted">
              {(shadowIdx % expressions.length) + 1} / {expressions.length}
            </span>
          </div>

          <div className="example-box">
            <div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#1d4ed8' }}>
              {currentShadow.dialogue_a_en}
            </div>
            <div className="muted" style={{ marginTop: 4 }}>
              {currentShadow.dialogue_a_ko}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              className="btn btn-soft"
              onClick={() =>
                playAudioWithFallback(
                  currentShadow.is_custom ? undefined : `./audio/expressions/${currentShadow.id}.mp3`,
                  currentShadow.dialogue_a_en,
                  settings.ttsRate,
                  settings.ttsLang
                )
              }
            >
              <Volume2 size={16} /> 원어민 1.0x
            </button>
            <button
              className="btn btn-secondary"
              onClick={() =>
                playAudioWithFallback(
                  currentShadow.is_custom ? undefined : `./audio/expressions/${currentShadow.id}.mp3`,
                  currentShadow.dialogue_a_en,
                  0.75,
                  settings.ttsLang
                )
              }
            >
              천천히 0.75x
            </button>
          </div>

          {isRecordingSupported() && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className={`btn ${recordingKey === `shadow_${currentShadow.id}` ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => toggleRecording(`shadow_${currentShadow.id}`)}
              >
                {recordingKey === `shadow_${currentShadow.id}` ? (
                  <>
                    <Square size={16} /> 녹음 정지
                  </>
                ) : (
                  <>
                    <Mic size={16} /> 따라 말하기 녹음
                  </>
                )}
              </button>
              <button
                className="btn btn-success"
                disabled={!recordedUrls[`shadow_${currentShadow.id}`]}
                onClick={() => playRecorded(recordedUrls[`shadow_${currentShadow.id}`])}
              >
                내 목소리 듣기
              </button>
            </div>
          )}

          <button
            className="btn btn-secondary btn-block"
            onClick={() => setShadowIdx((i) => (i + 1) % expressions.length)}
          >
            다음 문장 연습 →
          </button>
        </section>
      )}

      {subMode === 'opic' && currentOpic && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="tag tag-blue">오픽 실전 · {currentOpic.opic_topic}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {([60, 90] as const).map((sec) => (
                <button
                  key={sec}
                  className={`btn btn-sm ${timerDuration === sec ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setTimerDuration(sec);
                    setSecondsLeft(sec);
                    setTimerRunning(false);
                  }}
                >
                  {sec}초
                </button>
              ))}
            </div>
          </div>

          <div className="example-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>Q. {currentOpic.dialogue_q}</strong>
              <button
                className="btn btn-soft btn-sm"
                style={{ flexShrink: 0 }}
                onClick={() =>
                  playAudioWithFallback(
                    `./audio/expressions/${currentOpic.id}_q.mp3`,
                    currentOpic.dialogue_q || '',
                    settings.ttsRate,
                    settings.ttsLang
                  )
                }
              >
                <Volume2 size={14} /> 질문 듣기
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '10px 14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.4rem', fontWeight: 800 }}>
              <Timer size={22} color={secondsLeft <= 10 ? '#dc2626' : '#2563eb'} />
              <span style={{ color: secondsLeft <= 10 ? '#dc2626' : '#0f172a' }}>
                {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:
                {String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setTimerRunning((r) => !r)}
              >
                {timerRunning ? <Pause size={14} /> : <Play size={14} />}
                {timerRunning ? '일시정지' : '시작'}
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(timerDuration);
                }}
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          <div className="tip-box">
            <strong>3단 답변 뼈대 힌트</strong>
            <div style={{ marginTop: 4 }}>
              1) 말문 트기: <em>To be honest, / You know what, ...</em>
              <br />
              2) 핵심 패턴: <strong>{currentOpic.pattern_en}</strong> ({currentOpic.meaning_ko})
              <br />
              3) 마무리: <em>All in all, it was totally worth it!</em>
            </div>
          </div>

          {isRecordingSupported() && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className={`btn ${recordingKey === `opic_${currentOpic.id}` ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => toggleRecording(`opic_${currentOpic.id}`)}
              >
                {recordingKey === `opic_${currentOpic.id}` ? (
                  <>
                    <Square size={15} /> 녹음 정지
                  </>
                ) : (
                  <>
                    <Mic size={15} /> 내 답변 녹음
                  </>
                )}
              </button>
              <button
                className="btn btn-success"
                disabled={!recordedUrls[`opic_${currentOpic.id}`]}
                onClick={() => playRecorded(recordedUrls[`opic_${currentOpic.id}`])}
              >
                내 답변 다시 듣기
              </button>
            </div>
          )}

          <button
            className="btn btn-secondary btn-block"
            onClick={() => {
              setOpicIdx((i) => (i + 1) % opicQuestions.length);
              setTimerRunning(false);
              setSecondsLeft(timerDuration);
            }}
          >
            다음 오픽 질문 →
          </button>
        </section>
      )}
    </>
  );
}
