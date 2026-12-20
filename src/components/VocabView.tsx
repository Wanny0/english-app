import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  HelpCircle,
  Image as ImageIcon,
  RotateCcw,
  Shuffle,
  Volume2
} from 'lucide-react';
import type { AppSettings, UserProgress, VocabItem } from '../types/models';
import { isDueForReview, type SrsRating } from '../utils/srs';
import { makeProgressKey } from '../utils/storage';
import { playAudioWithFallback } from '../utils/tts';

interface VocabViewProps {
  vocab: VocabItem[];
  progressMap: Record<string, UserProgress>;
  settings: AppSettings;
  mode: 'card' | 'recall' | 'quiz';
  topicFilter: string;
  onModeChange: (mode: 'card' | 'recall' | 'quiz') => void;
  onTopicFilterChange: (topic: string) => void;
  onRateVocab: (itemId: string, rating: SrsRating) => void;
}

const VOCAB_CURSOR_KEY = 'opic_app_vocab_cursor_v1';

function readCursorMap(key: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeCursorValue(key: string, scope: string, id: string): void {
  try {
    const map = readCursorMap(key);
    map[scope] = id;
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function getTopicVisualClass(topic: string): string {
  if (topic.includes('집') || topic.includes('동네')) return 'visual-home';
  if (topic.includes('여가')) return 'visual-leisure';
  if (topic.includes('여행')) return 'visual-travel';
  return 'visual-work';
}

function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'gi');
  if (regex.test(sentence)) {
    return sentence.replace(regex, '_______');
  }
  return `${sentence} (핵심 단어: _______)`;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function VocabView({
  vocab,
  progressMap,
  settings,
  mode,
  topicFilter,
  onModeChange,
  onTopicFilterChange,
  onRateVocab
}: VocabViewProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [recallRevealed, setRecallRevealed] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsNotice, setTtsNotice] = useState('');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [hideMastered, setHideMastered] = useState(true);
  const restoredScopeRef = useRef('');

  const topics = useMemo(() => {
    const unique = Array.from(new Set(vocab.map((v) => v.opic_topic))).filter(
      (t) => t !== '내 오픽 맞춤'
    );
    const weekCount = Math.max(1, Math.ceil(vocab.length / 100));
    const weekLabels = Array.from({ length: weekCount }, (_, idx) => `${idx + 1}주차`);
    const hasCustomTopic = vocab.some((v) => v.opic_topic === '내 오픽 맞춤');
    return [
      '전체',
      '복습 필요',
      ...(hasCustomTopic ? ['내 오픽 맞춤'] : []),
      ...weekLabels,
      ...unique
    ];
  }, [vocab]);

  const topicBase = useMemo(() => {
    if (topicFilter === '전체') return vocab;
    if (topicFilter === '복습 필요') {
      const due = vocab.filter((v) =>
        isDueForReview(progressMap[makeProgressKey('vocab', v.id)])
      );
      return due.length > 0 ? due : vocab;
    }
    const weekMatch = topicFilter.match(/^(\d+)주차$/);
    if (weekMatch) {
      const weekNum = Number(weekMatch[1]);
      return vocab.slice((weekNum - 1) * 100, weekNum * 100);
    }
    return vocab.filter((v) => v.opic_topic === topicFilter);
  }, [vocab, topicFilter, progressMap]);

  const baseFiltered = useMemo(() => {
    if (!hideMastered) return topicBase;
    return topicBase.filter(
      (v) => progressMap[makeProgressKey('vocab', v.id)]?.status !== 'mastered'
    );
  }, [topicBase, hideMastered, progressMap]);

  // 리콜·퀴즈 모드에서는 무작위 순서로 출제
  const filtered = useMemo(() => {
    if (mode === 'recall' || mode === 'quiz') {
      return shuffleArray(baseFiltered);
    }
    return baseFiltered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseFiltered, mode, shuffleSeed]);

  useEffect(() => {
    const scopeKey = `${topicFilter}|${hideMastered}`;
    if (restoredScopeRef.current === scopeKey) return;
    restoredScopeRef.current = scopeKey;
    const savedId = readCursorMap(VOCAB_CURSOR_KEY)[topicFilter];
    if (savedId) {
      const foundIdx = filtered.findIndex((item) => item.id === savedId);
      setIndex(foundIdx >= 0 ? foundIdx : 0);
    } else {
      setIndex(0);
    }
  }, [topicFilter, hideMastered, filtered]);

  const safeIndex = filtered.length > 0 ? Math.min(index, filtered.length - 1) : 0;
  const current = filtered[safeIndex];

  useEffect(() => {
    setImgError(false);
    if (current?.id) {
      writeCursorValue(VOCAB_CURSOR_KEY, topicFilter, current.id);
    }
  }, [current?.id, topicFilter]);

  const playVocabAudio = (
    audioPath: string | undefined,
    fallbackText: string,
    rate = settings.ttsRate
  ) => {
    setTtsNotice('');
    playAudioWithFallback(audioPath, fallbackText, rate, settings.ttsLang, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setIsSpeaking(false);
        setTtsNotice(msg);
      }
    });
  };

  // 실전 퀴즈: 영어 + 한글 뜻이 함께 나오는 4지선다 보기 무작위 생성
  const quizOptions = useMemo(() => {
    if (!current || vocab.length === 0) return [];
    const others = shuffleArray(vocab.filter((v) => v.id !== current.id));
    const distractors = others.slice(0, 3);
    return shuffleArray([current, ...distractors]);
  }, [current, vocab]);

  const goNext = () => {
    setFlipped(false);
    setShowTip(false);
    setRecallRevealed(false);
    setSelectedChoice(null);
    setTtsNotice('');
    setIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
  };

  const handleRate = (rating: SrsRating) => {
    if (!current) return;
    onRateVocab(current.id, rating);
    if (rating === 'good' && hideMastered) {
      setFlipped(false);
      setShowTip(false);
      setRecallRevealed(false);
      setSelectedChoice(null);
      setTtsNotice('');
      return;
    }
    goNext();
  };

  if (vocab.length === 0) {
    return (
      <div className="card">
        <p className="muted">표시할 단어가 없습니다. 관리 탭에서 단어를 추가해 주세요.</p>
      </div>
    );
  }

  if (!current) {
    return (
      <>
        <div className="segmented">
          <button className={mode === 'card' ? 'active' : ''} onClick={() => onModeChange('card')}>
            암기 카드
          </button>
          <button className={mode === 'recall' ? 'active' : ''} onClick={() => onModeChange('recall')}>
            연상 리콜
          </button>
          <button className={mode === 'quiz' ? 'active' : ''} onClick={() => onModeChange('quiz')}>
            실전 퀴즈
          </button>
        </div>

        <div className="chip-row">
          {topics.map((topic) => (
            <button
              key={topic}
              className={`chip ${topicFilter === topic ? 'active' : ''}`}
              onClick={() => {
                onTopicFilterChange(topic);
                setFlipped(false);
                setRecallRevealed(false);
                setSelectedChoice(null);
                setTtsNotice('');
              }}
            >
              {topic}
            </button>
          ))}
        </div>

        <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
          <div style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 6 }}>
            🎉 이 범위의 단어를 모두 암기 완료했습니다!
          </div>
          <p className="muted" style={{ marginTop: 0, marginBottom: 14 }}>
            완료된 단어도 다시 복습하려면 아래 버튼을 눌러 주세요.
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setHideMastered(false)}>
            암기 완료 포함해서 다시 보기
          </button>
        </div>
      </>
    );
  }

  const progress = progressMap[makeProgressKey('vocab', current.id)];
  const showImage = Boolean(current.image_url) && !imgError;
  const wordAudioUrl = `./audio/vocab/${current.id}.mp3`;
  const exampleAudioUrl = `./audio/vocab/${current.id}_ex.mp3`;

  return (
    <>
      <div className="segmented">
        <button className={mode === 'card' ? 'active' : ''} onClick={() => onModeChange('card')}>
          암기 카드
        </button>
        <button className={mode === 'recall' ? 'active' : ''} onClick={() => onModeChange('recall')}>
          연상 리콜
        </button>
        <button className={mode === 'quiz' ? 'active' : ''} onClick={() => onModeChange('quiz')}>
          실전 퀴즈
        </button>
      </div>

      <div className="chip-row">
        {topics.map((topic) => (
          <button
            key={topic}
            className={`chip ${topicFilter === topic ? 'active' : ''}`}
            onClick={() => {
              onTopicFilterChange(topic);
              setIndex(0);
              setFlipped(false);
              setRecallRevealed(false);
              setSelectedChoice(null);
              setTtsNotice('');
            }}
          >
            {topic}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
        <span className="muted">
          {safeIndex + 1} / {filtered.length} ({current.opic_topic})
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className={`btn btn-sm ${hideMastered ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '3px 8px', fontSize: '0.75rem' }}
            onClick={() => {
              setHideMastered((v) => !v);
              setFlipped(false);
              setRecallRevealed(false);
              setSelectedChoice(null);
            }}
          >
            {hideMastered ? '완료 제외' : '완료 포함'}
          </button>
          {(mode === 'recall' || mode === 'quiz') && (
            <button
              className="btn btn-secondary btn-sm"
              style={{ padding: '3px 8px', fontSize: '0.75rem' }}
              onClick={() => {
                setShuffleSeed((s) => s + 1);
                setIndex(0);
                setRecallRevealed(false);
                setSelectedChoice(null);
              }}
            >
              <Shuffle size={12} /> 순서 섞기
            </button>
          )}
          <span className="tag">
            {progress?.status === 'mastered'
              ? '암기 완료'
              : progress?.status === 'learning'
                ? '복습중'
                : '새 단어'}
          </span>
        </div>
      </div>

      {ttsNotice && (
        <div
          className="tip-box"
          style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}
        >
          ⚠️ {ttsNotice}
        </div>
      )}

      {mode === 'card' && (
        <>
          <div className="flashcard-scene" onClick={() => setFlipped((f) => !f)}>
            <div className={`flashcard-inner ${flipped ? 'flipped' : ''}`}>
              {/* 앞면 */}
              <div className="flashcard-face">
                {showImage ? (
                  <img
                    src={current.image_url}
                    alt={current.image_keyword || current.word}
                    className="vocab-image"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <div className={`visual-banner ${getTopicVisualClass(current.opic_topic)}`}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.74rem',
                        opacity: 0.92
                      }}
                    >
                      <span>
                        <ImageIcon size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        연상 장면
                      </span>
                      <span>{current.level || 'IM'}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                      {current.image_keyword || current.opic_topic}
                    </div>
                  </div>
                )}

                <div>
                  <div style={{ textAlign: 'center' }}>
                    <span className="tag tag-blue">{current.part_of_speech}</span>
                  </div>
                  <div className="word-title">{current.word}</div>
                  {current.phonetic && <div className="word-phonetic">{current.phonetic}</div>}

                  <div className="tts-row" onClick={(e) => e.stopPropagation()}>
                    <button
                      className="btn btn-soft btn-sm"
                      onClick={() => playVocabAudio(wordAudioUrl, current.word, settings.ttsRate)}
                    >
                      <Volume2 size={14} /> {isSpeaking ? '재생 중' : '듣기'}
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => playVocabAudio(wordAudioUrl, current.word, 0.72)}
                    >
                      천천히 0.7x
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowTip((s) => !s)}
                    >
                      <HelpCircle size={14} /> 연상 팁
                    </button>
                  </div>

                  {showTip && current.memory_tip && (
                    <div className="tip-box" style={{ marginTop: 6 }} onClick={(e) => e.stopPropagation()}>
                      💡 {current.memory_tip}
                    </div>
                  )}
                </div>

                <div className="muted" style={{ textAlign: 'center', fontSize: '0.76rem' }}>
                  카드를 탭하면 뜻·회화 예문이 나옵니다
                </div>
              </div>

              {/* 뒷면 */}
              <div className="flashcard-face flashcard-back">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: '1.15rem', color: '#1d4ed8' }}>
                      {current.meaning_ko}
                    </strong>
                    <button
                      className="btn btn-soft btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        playVocabAudio(exampleAudioUrl, current.example_en, settings.ttsRate);
                      }}
                    >
                      <Volume2 size={14} /> 예문 듣기
                    </button>
                  </div>

                  <div className="example-box" style={{ marginTop: 8 }}>
                    <div style={{ fontWeight: 700 }}>{current.example_en}</div>
                    <div className="muted" style={{ marginTop: 3, fontSize: '0.82rem' }}>
                      {current.example_ko}
                    </div>
                  </div>

                  {current.memory_tip && (
                    <div className="tip-box" style={{ marginTop: 8 }}>
                      <strong>연상:</strong> {current.memory_tip}
                    </div>
                  )}

                  {current.nuance_note && (
                    <div style={{ marginTop: 8, fontSize: '0.8rem', color: '#334155' }}>
                      <strong>팁:</strong> {current.nuance_note}
                    </div>
                  )}

                  {(current.collocations || current.word_forms || current.konglish_alert) && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 10px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        fontSize: '0.78rem',
                        lineHeight: 1.5,
                        color: '#1e293b'
                      }}
                    >
                      {current.collocations && (
                        <div>
                          <strong>🔗 짝꿍·덩어리:</strong> {current.collocations}
                        </div>
                      )}
                      {current.word_forms && (
                        <div>
                          <strong>🔄 형태·품사:</strong> {current.word_forms}
                        </div>
                      )}
                      {current.konglish_alert && (
                        <div style={{ color: '#b45309' }}>
                          <strong>⚠️ 콩글리시 주의:</strong> {current.konglish_alert}
                        </div>
                      )}
                    </div>
                  )}

                  {current.synonyms && (
                    <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {current.synonyms.split('|').map((syn) => (
                        <span key={syn} className="tag">
                          ≈ {syn.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="muted" style={{ textAlign: 'center', fontSize: '0.76rem' }}>
                  다시 탭하면 앞면으로 돌아갑니다
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <button className="btn btn-danger btn-sm" style={{ padding: '10px 8px' }} onClick={() => handleRate('again')}>
              <RotateCcw size={14} /> 모름
            </button>
            <button className="btn btn-warning btn-sm" style={{ padding: '10px 8px' }} onClick={() => handleRate('hard')}>
              헷갈림
            </button>
            <button className="btn btn-success btn-sm" style={{ padding: '10px 8px' }} onClick={() => handleRate('good')}>
              <CheckCircle2 size={14} /> 암기 완료
            </button>
          </div>
        </>
      )}

      {mode === 'recall' && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {showImage && (
            <img
              src={current.image_url}
              alt={current.image_keyword || current.word}
              className="vocab-image vocab-image-sm"
              onError={() => setImgError(true)}
            />
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '1.15rem', color: '#1d4ed8' }}>{current.meaning_ko}</strong>
            <span className="tag tag-blue">{current.part_of_speech}</span>
          </div>

          {current.memory_tip && (
            <div className="tip-box">💡 {current.memory_tip}</div>
          )}

          <div className="example-box">
            <div style={{ fontWeight: 700 }}>
              {recallRevealed
                ? current.example_en
                : maskWordInSentence(current.example_en, current.word)}
            </div>
            <div className="muted" style={{ marginTop: 3, fontSize: '0.82rem' }}>
              {current.example_ko}
            </div>
          </div>

          {!recallRevealed ? (
            <button
              className="btn btn-primary btn-block"
              onClick={() => {
                setRecallRevealed(true);
                playVocabAudio(wordAudioUrl, current.word, settings.ttsRate);
              }}
            >
              <Eye size={16} /> 정답 확인 & 발음 듣기
            </button>
          ) : (
            <div>
              <div style={{ textAlign: 'center', fontSize: '1.35rem', fontWeight: 800, marginBottom: 8 }}>
                {current.word}{' '}
                <span className="muted" style={{ fontSize: '0.85rem' }}>
                  {current.phonetic}
                </span>
              </div>
              {(current.collocations || current.word_forms || current.konglish_alert) && (
                <div
                  style={{
                    marginBottom: 8,
                    padding: '8px 10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 10,
                    fontSize: '0.78rem',
                    lineHeight: 1.5,
                    color: '#1e293b'
                  }}
                >
                  {current.collocations && (
                    <div>
                      <strong>🔗 짝꿍·덩어리:</strong> {current.collocations}
                    </div>
                  )}
                  {current.word_forms && (
                    <div>
                      <strong>🔄 형태·품사:</strong> {current.word_forms}
                    </div>
                  )}
                  {current.konglish_alert && (
                    <div style={{ color: '#b45309' }}>
                      <strong>⚠️ 콩글리시 주의:</strong> {current.konglish_alert}
                    </div>
                  )}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="btn btn-danger" onClick={() => handleRate('again')}>
                  틀렸어요 (복습)
                </button>
                <button className="btn btn-success" onClick={() => handleRate('good')}>
                  맞혔어요!
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {mode === 'quiz' && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              빈칸에 들어갈 알맞은 단어와 뜻을 고르세요
            </span>
            <button
              className="btn btn-soft btn-sm"
              onClick={() => playVocabAudio(exampleAudioUrl, current.example_en, settings.ttsRate)}
            >
              <Volume2 size={14} /> 예문 듣기
            </button>
          </div>

          <div className="example-box">
            <div style={{ fontWeight: 700 }}>
              {selectedChoice
                ? current.example_en
                : maskWordInSentence(current.example_en, current.word)}
            </div>
            <div className="muted" style={{ marginTop: 3, fontSize: '0.8rem' }}>
              {current.example_ko}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {quizOptions.map((opt) => {
              const isSelected = selectedChoice === opt.id;
              const isCorrect = opt.id === current.id;
              let cls = 'quiz-option';
              if (selectedChoice) {
                if (isCorrect) cls += ' correct';
                else if (isSelected) cls += ' wrong';
              }
              return (
                <button
                  key={opt.id}
                  className={cls}
                  disabled={selectedChoice !== null}
                  onClick={() => {
                    setSelectedChoice(opt.id);
                    onRateVocab(current.id, isCorrect ? 'good' : 'again');
                    playVocabAudio(exampleAudioUrl, current.example_en, settings.ttsRate);
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{opt.word}</strong>
                    <span className="muted" style={{ fontSize: '0.82rem', textAlign: 'right' }}>
                      {opt.meaning_ko}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedChoice && (
            <button className="btn btn-primary btn-block" onClick={goNext}>
              {selectedChoice === current.id ? '✅ 정답! ' : `❌ 정답: ${current.word} — `}
              다음 문제 →
            </button>
          )}
        </section>
      )}
    </>
  );
}
