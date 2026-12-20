import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  History,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Timer,
  Trash2,
  Volume2
} from 'lucide-react';
import dialoguesJson from '../../data/samples/dialogues_sample.json';
import opicExamHistoryJson from '../../data/samples/opic_exam_history_sample.json';
import opicSpeakingJson from '../../data/samples/opic_speaking_sample.json';
import type {
  AppSettings,
  ExpressionItem,
  OpicExamRecord,
  OpicQuestionItem
} from '../types/models';
import {
  isRecordingSupported,
  startVoiceRecording,
  type VoiceRecorderSession
} from '../utils/recorder';
import {
  loadExamHistory,
  loadUserOpicAnswers,
  saveExamHistory,
  saveUserOpicAnswer
} from '../utils/storage';
import { playAudioWithFallback, speakCustomTextWithAi } from '../utils/tts';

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
const DEFAULT_EXAM_RECORDS: OpicExamRecord[] = [
  ...(opicExamHistoryJson as OpicExamRecord[]),
  {
    id: 'exam_master_4_4',
    date: '맞춤 서베이',
    level: '4-4',
    title: '맞춤 서베이 마스터 세트 (4-4)',
    summary_ko: '내 서베이 12개 주제(공원·헬스·OOTP·야구·여행·카페) & 15문항 만능 세트',
    notes: '서베이 선택 주제 및 롤플레이·AI 이슈 대비 세트',
    is_custom: false,
    questions: opicSpeakingJson as OpicQuestionItem[]
  }
];

export function SpeakingView({ expressions, settings }: SpeakingViewProps) {
  const [subMode, setSubMode] = useState<'dialogue' | 'shadowing' | 'opic'>('dialogue');
  const [selectedDialogueId, setSelectedDialogueId] = useState<string>(DIALOGUES[0]?.id ?? '');
  const [hideMyLines, setHideMyLines] = useState(false);

  // 따라 말하기(섀도잉) 상태
  const [shadowIdx, setShadowIdx] = useState(0);

  // 오픽 실전 기출 & 과거 이력 상태
  const [examRecords, setExamRecords] = useState<OpicExamRecord[]>(() =>
    loadExamHistory(DEFAULT_EXAM_RECORDS)
  );
  const [selectedExamId, setSelectedExamId] = useState<string>('exam_20261220');
  const [showNewExamForm, setShowNewExamForm] = useState(false);
  const [newExamDate, setNewExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newExamLevel, setNewExamLevel] = useState('4-4');
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamSummary, setNewExamSummary] = useState('');
  const [newExamQuestionsRaw, setNewExamQuestionsRaw] = useState('');
  const [newExamNotes, setNewExamNotes] = useState('');

  // 오픽 실전 말하기 상태
  const [opicIdx, setOpicIdx] = useState(0);
  const [showOpicQuestionText, setShowOpicQuestionText] = useState(true);
  const [opicAnswerTab, setOpicAnswerTab] = useState<'ai' | 'mine'>('ai');
  const [showOpicAnswerKo, setShowOpicAnswerKo] = useState(false);
  const [userOpicAnswers, setUserOpicAnswers] = useState<Record<string, string>>(() =>
    loadUserOpicAnswers()
  );
  const [aiSpeakingLoading, setAiSpeakingLoading] = useState(false);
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
  const currentExam =
    examRecords.find((r) => r.id === selectedExamId) ?? examRecords[0];
  const currentExamQuestions = currentExam?.questions ?? [];
  const currentOpic =
    currentExamQuestions[opicIdx % Math.max(1, currentExamQuestions.length)];

  const handleUpdateExamNotes = (examId: string, notes: string) => {
    const next = examRecords.map((r) => (r.id === examId ? { ...r, notes } : r));
    setExamRecords(next);
    saveExamHistory(next);
  };

  const handleCreateExamRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = newExamQuestionsRaw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!newExamTitle.trim() || lines.length === 0) return;

    const recordId = `custom_exam_${Date.now()}`;
    const newQuestions: OpicQuestionItem[] = lines.map((line, idx) => ({
      id: `${recordId}_q${idx + 1}`,
      topic: `${idx + 1}번 기출`,
      question_en: line,
      question_ko: '직접 등록한 기출 질문',
      model_answer_en: '',
      model_answer_ko: '',
      key_expressions: []
    }));

    const created: OpicExamRecord = {
      id: recordId,
      date: newExamDate || new Date().toISOString().slice(0, 10),
      level: newExamLevel.trim() || '4-4',
      title: newExamTitle.trim(),
      summary_ko: newExamSummary.trim() || `${newQuestions.length}문항 기출 복원`,
      notes: newExamNotes.trim(),
      is_custom: true,
      questions: newQuestions
    };

    const next = [created, ...examRecords];
    setExamRecords(next);
    saveExamHistory(next);
    setSelectedExamId(recordId);
    setOpicIdx(0);
    setShowNewExamForm(false);
    setNewExamTitle('');
    setNewExamSummary('');
    setNewExamQuestionsRaw('');
    setNewExamNotes('');
  };

  const handleDeleteExamRecord = (examId: string) => {
    const next = examRecords.filter((r) => r.id !== examId);
    setExamRecords(next);
    saveExamHistory(next);
    if (selectedExamId === examId && next[0]) {
      setSelectedExamId(next[0].id);
      setOpicIdx(0);
    }
  };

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

      {subMode === 'opic' && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
              <History size={17} color="#2563eb" /> 오픽 기출 · 응시 이력
            </div>
            <button
              className="btn btn-soft btn-sm"
              onClick={() => setShowNewExamForm((v) => !v)}
            >
              <Plus size={14} /> {showNewExamForm ? '닫기' : '새 기출 기록'}
            </button>
          </div>

          <div className="chip-row" style={{ paddingBottom: 2 }}>
            {examRecords.map((rec) => (
              <button
                key={rec.id}
                className={`chip ${currentExam?.id === rec.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedExamId(rec.id);
                  setOpicIdx(0);
                  setTimerRunning(false);
                  setSecondsLeft(timerDuration);
                }}
              >
                {rec.title}
              </button>
            ))}
          </div>

          {currentExam && (
            <div className="tip-box" style={{ fontSize: '0.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <strong>
                  {currentExam.date} · 난이도 {currentExam.level} ({currentExamQuestions.length}문항)
                </strong>
                {currentExam.is_custom && (
                  <button
                    className="btn btn-danger btn-sm"
                    style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                    onClick={() => handleDeleteExamRecord(currentExam.id)}
                  >
                    <Trash2 size={12} /> 삭제
                  </button>
                )}
              </div>
              <div style={{ marginTop: 3 }}>{currentExam.summary_ko}</div>
              <input
                type="text"
                className="input-field"
                style={{ marginTop: 6, padding: '6px 10px', fontSize: '0.78rem' }}
                placeholder="응시 후기·목표 등급·실수 메모 (자동 저장)"
                value={currentExam.notes || ''}
                onChange={(e) => handleUpdateExamNotes(currentExam.id, e.target.value)}
              />
            </div>
          )}

          {showNewExamForm && (
            <form
              onSubmit={handleCreateExamRecord}
              className="example-box"
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <strong style={{ fontSize: '0.86rem' }}>새 오픽 응시 이력 추가 (로컬 저장)</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <input
                  type="date"
                  className="input-field"
                  value={newExamDate}
                  onChange={(e) => setNewExamDate(e.target.value)}
                />
                <input
                  type="text"
                  className="input-field"
                  placeholder="난이도 (예: 4-4, 5-5)"
                  value={newExamLevel}
                  onChange={(e) => setNewExamLevel(e.target.value)}
                />
              </div>
              <input
                type="text"
                className="input-field"
                placeholder="제목 (예: 2026-12-28 2차 응시 기출)"
                value={newExamTitle}
                onChange={(e) => setNewExamTitle(e.target.value)}
                required
              />
              <input
                type="text"
                className="input-field"
                placeholder="출제 주제 요약 (예: 공원·은행·집 파손·음악)"
                value={newExamSummary}
                onChange={(e) => setNewExamSummary(e.target.value)}
              />
              <textarea
                className="input-field"
                rows={4}
                placeholder="기억나는 영어 질문을 한 줄에 하나씩 입력하세요."
                value={newExamQuestionsRaw}
                onChange={(e) => setNewExamQuestionsRaw(e.target.value)}
                required
              />
              <input
                type="text"
                className="input-field"
                placeholder="시험 후기 / 점수 메모 (선택)"
                value={newExamNotes}
                onChange={(e) => setNewExamNotes(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                기출 이력 저장하기
              </button>
            </form>
          )}
        </section>
      )}

      {subMode === 'opic' && currentOpic && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="tag tag-blue">
              오픽 실전 {opicIdx + 1}/{currentExamQuestions.length} · {currentOpic.topic}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowOpicQuestionText((v) => !v)}
              >
                {showOpicQuestionText ? <EyeOff size={13} /> : <Eye size={13} />}
                {showOpicQuestionText ? '질문 숨김' : '질문 보기'}
              </button>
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
            {showOpicQuestionText ? (
              <>
                <div style={{ fontWeight: 700, lineHeight: 1.5 }}>
                  Q. {currentOpic.question_en}
                </div>
                <div className="muted" style={{ marginTop: 4, fontSize: '0.84rem' }}>
                  {currentOpic.question_ko}
                </div>
              </>
            ) : (
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                질문 텍스트 숨김 — 먼저 원어민 질문을 귀로 듣고 바로 대답해 보세요.
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
              <button
                className="btn btn-soft btn-sm"
                onClick={() =>
                  playAudioWithFallback(
                    currentExam?.is_custom ? undefined : `./audio/opic/${currentOpic.id}_q.mp3?v=4`,
                    currentOpic.question_en,
                    settings.ttsRate,
                    settings.ttsLang
                  )
                }
              >
                <Volume2 size={14} /> 질문 듣기 1.0x
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  playAudioWithFallback(
                    currentExam?.is_custom ? undefined : `./audio/opic/${currentOpic.id}_q.mp3?v=4`,
                    currentOpic.question_en,
                    0.8,
                    settings.ttsLang
                  )
                }
              >
                천천히 0.8x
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              className={`btn btn-sm ${opicAnswerTab === 'ai' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setOpicAnswerTab('ai')}
            >
              AI 모범 답변
            </button>
            <button
              className={`btn btn-sm ${opicAnswerTab === 'mine' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setOpicAnswerTab('mine')}
            >
              내 답변 작성
            </button>
          </div>

          {opicAnswerTab === 'ai' ? (
            <div className="tip-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>AI 원어민 모범 답변</strong>
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                  onClick={() => setShowOpicAnswerKo((v) => !v)}
                >
                  {showOpicAnswerKo ? '해석 숨김' : '해석 보기'}
                </button>
              </div>
              <div style={{ lineHeight: 1.55, color: '#0f172a' }}>
                {currentOpic.model_answer_en || '등록된 AI 모범 답변이 없습니다. 내 답변 작성 탭에서 직접 스크립트를 작성해 보세요.'}
              </div>
              {showOpicAnswerKo && currentOpic.model_answer_ko && (
                <div className="muted" style={{ fontSize: '0.84rem', lineHeight: 1.5 }}>
                  {currentOpic.model_answer_ko}
                </div>
              )}
              {currentOpic.key_expressions.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {currentOpic.key_expressions.map((expr) => (
                    <span key={expr} className="tag tag-green">
                      {expr}
                    </span>
                  ))}
                </div>
              )}
              {currentOpic.model_answer_en && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    className="btn btn-soft btn-sm"
                    onClick={() =>
                      playAudioWithFallback(
                        currentExam?.is_custom ? undefined : `./audio/opic/${currentOpic.id}_a.mp3?v=4`,
                        currentOpic.model_answer_en,
                        settings.ttsRate,
                        settings.ttsLang
                      )
                    }
                  >
                    <Volume2 size={14} /> AI 답변 듣기 1.0x
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      playAudioWithFallback(
                        currentExam?.is_custom ? undefined : `./audio/opic/${currentOpic.id}_a.mp3?v=4`,
                        currentOpic.model_answer_en,
                        0.8,
                        settings.ttsLang
                      )
                    }
                  >
                    천천히 0.8x
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="example-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                내가 작성한 영어 답변 (자동 저장)
              </div>
              <textarea
                className="input-field"
                rows={5}
                placeholder="여기에 나만의 영어 답변을 작성해 보세요. 작성한 문장을 AI 음성으로 들으며 억양과 발음을 따라 연습할 수 있습니다."
                value={userOpicAnswers[currentOpic.id] || ''}
                onChange={(e) => {
                  const updated = saveUserOpicAnswer(currentOpic.id, e.target.value);
                  setUserOpicAnswers(updated);
                }}
              />
              <button
                className="btn btn-soft btn-sm"
                disabled={aiSpeakingLoading}
                onClick={() => {
                  setAiSpeakingLoading(true);
                  void speakCustomTextWithAi(
                    userOpicAnswers[currentOpic.id] || '',
                    settings.ttsRate,
                    settings.ttsLang,
                    settings.openaiApiKey,
                    {
                      onStart: () => setAiSpeakingLoading(false),
                      onEnd: () => setAiSpeakingLoading(false),
                      onError: (msg) => {
                        setAiSpeakingLoading(false);
                        setRecError(msg);
                      }
                    }
                  );
                }}
              >
                <Volume2 size={14} />{' '}
                {aiSpeakingLoading
                  ? 'AI 음성 생성 중...'
                  : settings.openaiApiKey
                    ? '내 답변 최신 AI 음성으로 듣기'
                    : '내 답변 영어로 듣기'}
              </button>
              <div className="muted" style={{ fontSize: '0.75rem' }}>
                {settings.openaiApiKey
                  ? 'OpenAI 최신 AI 음성(gpt-4o-mini-tts)이 활성화되어 있습니다.'
                  : '설정/관리 탭에서 OpenAI API 키를 입력하면 내가 쓴 답변도 최신 AI 발음으로 들을 수 있습니다. (미입력 시 기기 기본 영어 음성 사용)'}
              </div>
            </div>
          )}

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
              setOpicIdx((i) => (i + 1) % Math.max(1, currentExamQuestions.length));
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
