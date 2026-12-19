import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  HelpCircle,
  Image as ImageIcon,
  RotateCcw,
  Volume2
} from 'lucide-react';
import type { AppSettings, UserProgress, VocabItem } from '../types/models';
import { isDueForReview, type SrsRating } from '../utils/srs';
import { makeProgressKey } from '../utils/storage';
import { speakEnglish } from '../utils/tts';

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

  const topics = useMemo(() => {
    const unique = Array.from(new Set(vocab.map((v) => v.opic_topic)));
    return ['전체', '복습 필요', ...unique];
  }, [vocab]);

  const filtered = useMemo(() => {
    if (topicFilter === '전체') return vocab;
    if (topicFilter === '복습 필요') {
      const due = vocab.filter((v) =>
        isDueForReview(progressMap[makeProgressKey('vocab', v.id)])
      );
      return due.length > 0 ? due : vocab;
    }
    return vocab.filter((v) => v.opic_topic === topicFilter);
  }, [vocab, topicFilter, progressMap]);

  const safeIndex = filtered.length > 0 ? index % filtered.length : 0;
  const current = filtered[safeIndex];

  useEffect(() => {
    setImgError(false);
  }, [current?.id]);

  const playAudio = (text: string, rate = settings.ttsRate) => {
    setTtsNotice('');
    speakEnglish(text, rate, settings.ttsLang, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setIsSpeaking(false);
        setTtsNotice(msg);
      }
    });
  };

  const quizOptions = useMemo(() => {
    if (!current || vocab.length === 0) return [];
    const others = vocab
      .filter((v) => v.id !== current.id)
      .sort((a, b) => a.word.localeCompare(b.word));
    const distractors = others.slice(0, 3).map((v) => v.meaning_ko);
    const all = [current.meaning_ko, ...distractors];
    const shift = current.id.charCodeAt(current.id.length - 1) % all.length;
    return [...all.slice(shift), ...all.slice(0, shift)];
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
    goNext();
  };

  if (!current) {
    return (
      <div className="card">
        <p className="muted">표시할 단어가 없습니다. 관리 탭에서 단어를 추가해 주세요.</p>
      </div>
    );
  }

  const progress = progressMap[makeProgressKey('vocab', current.id)];
  const showImage = Boolean(current.image_url) && !imgError;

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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="muted">
          {safeIndex + 1} / {filtered.length} ({current.opic_topic})
        </span>
        <span className="tag">
          {progress?.status === 'mastered'
            ? '암기 완료'
            : progress?.status === 'learning'
              ? '복습중'
              : '새 단어'}
        </span>
      </div>

      {ttsNotice && (
        <div className="tip-box" style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}>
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
                        fontSize: '0.76rem',
                        opacity: 0.92
                      }}
                    >
                      <span>
                        <ImageIcon size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        연상 장면 키워드
                      </span>
                      <span>{current.level || 'IM'}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                      {current.image_keyword || current.opic_topic}
                    </div>
                  </div>
                )}

                <div>
                  <div style={{ textAlign: 'center', marginTop: 6 }}>
                    <span className="tag tag-blue">{current.part_of_speech}</span>
                  </div>
                  <div className="word-title">{current.word}</div>
                  {current.phonetic && <div className="word-phonetic">{current.phonetic}</div>}

                  <div className="tts-row" onClick={(e) => e.stopPropagation()}>
                    <button
                      className="btn btn-soft btn-sm"
                      onClick={() => playAudio(current.word, settings.ttsRate)}
                    >
                      <Volume2 size={15} /> {isSpeaking ? '재생 중...' : '듣기'}
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => playAudio(current.word, 0.72)}
                    >
                      천천히 0.7x
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowTip((s) => !s)}
                    >
                      <HelpCircle size={15} /> 연상 팁
                    </button>
                  </div>

                  {showTip && current.memory_tip && (
                    <div className="tip-box" onClick={(e) => e.stopPropagation()}>
                      💡 {current.memory_tip}
                    </div>
                  )}
                </div>

                <div className="muted" style={{ textAlign: 'center', fontSize: '0.8rem' }}>
                  카드를 탭하면 뜻과 회화 예문이 나옵니다
                </div>
              </div>

              {/* 뒷면 */}
              <div className="flashcard-face flashcard-back">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '1.25rem', color: '#1d4ed8' }}>
                      {current.meaning_ko}
                    </strong>
                    <button
                      className="btn btn-soft btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        playAudio(current.example_en, settings.ttsRate);
                      }}
                    >
                      <Volume2 size={15} /> 예문 듣기
                    </button>
                  </div>

                  <div className="example-box" style={{ marginTop: 10 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{current.example_en}</div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      {current.example_ko}
                    </div>
                  </div>

                  {current.memory_tip && (
                    <div className="tip-box" style={{ marginTop: 10 }}>
                      <strong>연상 이미지:</strong> {current.memory_tip}
                    </div>
                  )}

                  {current.nuance_note && (
                    <div style={{ marginTop: 10, fontSize: '0.84rem', color: '#334155' }}>
                      <strong>회화 팁:</strong> {current.nuance_note}
                    </div>
                  )}

                  {current.synonyms && (
                    <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {current.synonyms.split('|').map((syn) => (
                        <span key={syn} className="tag">
                          ≈ {syn.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="muted" style={{ textAlign: 'center', fontSize: '0.78rem', marginTop: 10 }}>
                  다시 탭하면 앞면으로 돌아갑니다
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <button className="btn btn-danger" onClick={() => handleRate('again')}>
              <RotateCcw size={15} /> 모름
            </button>
            <button className="btn btn-warning" onClick={() => handleRate('hard')}>
              헷갈림
            </button>
            <button className="btn btn-success" onClick={() => handleRate('good')}>
              <CheckCircle2 size={15} /> 암기 완료
            </button>
          </div>
        </>
      )}

      {mode === 'recall' && (
        <section className="card">
          {showImage && (
            <img
              src={current.image_url}
              alt={current.image_keyword || current.word}
              className="vocab-image"
              style={{ marginBottom: 10 }}
              onError={() => setImgError(true)}
            />
          )}
          <div className="muted" style={{ marginBottom: 6 }}>
            뜻과 예문 빈칸을 보고 영단어를 떠올려 보세요!
          </div>
          <h2 style={{ margin: '4px 0 10px', color: '#1d4ed8' }}>{current.meaning_ko}</h2>

          {current.memory_tip && (
            <div className="tip-box" style={{ marginBottom: 10 }}>
              💡 연상 힌트: {current.memory_tip}
            </div>
          )}

          <div className="example-box">
            <div style={{ fontWeight: 700 }}>
              {recallRevealed
                ? current.example_en
                : maskWordInSentence(current.example_en, current.word)}
            </div>
            <div className="muted" style={{ marginTop: 4 }}>
              {current.example_ko}
            </div>
          </div>

          {!recallRevealed ? (
            <button
              className="btn btn-primary btn-block"
              style={{ marginTop: 14 }}
              onClick={() => {
                setRecallRevealed(true);
                playAudio(current.word, settings.ttsRate);
              }}
            >
              <Eye size={16} /> 정답 확인 & 발음 듣기
            </button>
          ) : (
            <div style={{ marginTop: 14 }}>
              <div
                style={{
                  textAlign: 'center',
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  marginBottom: 10
                }}
              >
                {current.word}{' '}
                <span className="muted" style={{ fontSize: '0.9rem' }}>
                  {current.phonetic}
                </span>
              </div>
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
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="muted">다음 단어의 뜻으로 알맞은 것은?</span>
            <button
              className="btn btn-soft btn-sm"
              onClick={() => playAudio(current.word, settings.ttsRate)}
            >
              <Volume2 size={15} /> 듣기
            </button>
          </div>

          <div className="word-title" style={{ margin: '14px 0 6px' }}>
            {current.word}
          </div>
          <div className="muted" style={{ textAlign: 'center', marginBottom: 14 }}>
            예문: {current.example_en}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {quizOptions.map((option) => {
              const isSelected = selectedChoice === option;
              const isCorrect = option === current.meaning_ko;
              let cls = 'quiz-option';
              if (selectedChoice) {
                if (isCorrect) cls += ' correct';
                else if (isSelected) cls += ' wrong';
              }
              return (
                <button
                  key={option}
                  className={cls}
                  disabled={selectedChoice !== null}
                  onClick={() => {
                    setSelectedChoice(option);
                    onRateVocab(current.id, isCorrect ? 'good' : 'again');
                    playAudio(current.example_en, settings.ttsRate);
                  }}
                >
                  {option}
                </button>
              );
            })}
          </div>

          {selectedChoice && (
            <div style={{ marginTop: 14 }}>
              <div className="tip-box" style={{ marginBottom: 10 }}>
                {selectedChoice === current.meaning_ko
                  ? '✅ 정답입니다! '
                  : `❌ 오답입니다. 정답은 "${current.meaning_ko}" 입니다. `}
                {current.example_ko}
              </div>
              <button className="btn btn-primary btn-block" onClick={goNext}>
                다음 문제 →
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
}
