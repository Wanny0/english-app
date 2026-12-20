import { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Layers, MessageCircle, Play, Sparkles, Target } from 'lucide-react';
import type {
  ExpressionItem,
  GrammarItem,
  StudyStats,
  TabKey,
  UserProgress,
  VocabItem
} from '../types/models';
import { isDueForReview } from '../utils/srs';
import { makeProgressKey } from '../utils/storage';

interface HomeViewProps {
  vocab: VocabItem[];
  grammar: GrammarItem[];
  expressions: ExpressionItem[];
  progressMap: Record<string, UserProgress>;
  stats: StudyStats;
  onNavigate: (tab: TabKey) => void;
  onStartVocabMode: (mode: 'card' | 'recall' | 'quiz', filter?: string) => void;
}

export function HomeView({
  vocab,
  grammar,
  expressions,
  progressMap,
  stats,
  onNavigate,
  onStartVocabMode
}: HomeViewProps) {
  const [showSurveyGuide, setShowSurveyGuide] = useState(false);
  const dueVocabCount = vocab.filter((v) =>
    isDueForReview(progressMap[makeProgressKey('vocab', v.id)])
  ).length;

  const masteredVocabCount = vocab.filter(
    (v) => progressMap[makeProgressKey('vocab', v.id)]?.status === 'mastered'
  ).length;

  const masteredGrammarCount = grammar.filter(
    (g) => progressMap[makeProgressKey('grammar', g.id)]?.status === 'mastered'
  ).length;

  const masteredExpCount = expressions.filter(
    (e) => progressMap[makeProgressKey('expression', e.id)]?.status === 'mastered'
  ).length;

  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const todayStr = new Date().toISOString().slice(0, 10);

  const weeklyStudiedVocab = Object.values(progressMap).filter(
    (p) => p.item_type === 'vocab' && new Date(p.last_studied_at).getTime() >= sevenDaysAgo
  ).length;

  const todayStudiedVocab = Object.values(progressMap).filter(
    (p) => p.item_type === 'vocab' && p.last_studied_at?.slice(0, 10) === todayStr
  ).length;

  const weeklyPct = Math.min(100, Math.round((weeklyStudiedVocab / 100) * 100));
  const vocabPct = vocab.length ? Math.round((masteredVocabCount / vocab.length) * 100) : 0;

  return (
    <>
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="muted">오늘의 오픽 & 회화 목표</div>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
              복습할 단어 <strong>{dueVocabCount}개</strong>
            </h2>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: '#fff7ed',
              color: '#c2410c',
              padding: '8px 12px',
              borderRadius: 12,
              fontWeight: 800
            }}
          >
            <Flame size={18} />
            {stats.streakDays}일 연속
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span className="muted">전체 단어 암기율</span>
            <strong>
              {masteredVocabCount} / {vocab.length} ({vocabPct}%)
            </strong>
          </div>
          <div className="progress-bar-bg">
            <div className="progress-bar-fill" style={{ width: `${vocabPct}%` }} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
          <button
            className="btn btn-primary"
            onClick={() => onStartVocabMode('card', '복습 필요')}
          >
            <Play size={16} /> 오늘의 복습
          </button>
          <button
            className="btn btn-soft"
            onClick={() => onStartVocabMode('quiz', '전체')}
          >
            <Sparkles size={16} /> 단어 퀴즈
          </button>
        </div>
      </section>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="section-title" style={{ margin: 0 }}>
            <Target size={18} color="#2563eb" /> 이번 주 100단어 목표
          </h3>
          <span className="tag tag-blue">오늘 {todayStudiedVocab} / 15 권장</span>
        </div>
        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span className="muted">최근 7일 학습 단어</span>
            <strong>
              {weeklyStudiedVocab} / 100 ({weeklyPct}%)
            </strong>
          </div>
          <div className="progress-bar-bg">
            <div className="progress-bar-fill" style={{ width: `${weeklyPct}%` }} />
          </div>
        </div>
      </section>

      <section className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer'
          }}
          onClick={() => setShowSurveyGuide((v) => !v)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="tag tag-green">IM3 ~ IH (4-4)</span>
            <strong style={{ fontSize: '0.96rem' }}>내 오픽 맞춤 서베이 & 전략</strong>
          </div>
          {showSurveyGuide ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 10 }}>
          <button
            className="btn btn-soft btn-sm"
            onClick={() => onStartVocabMode('card', '내 오픽 맞춤')}
          >
            맞춤 단어·발음 36개
          </button>
          <button className="btn btn-soft btn-sm" onClick={() => onNavigate('grammar')}>
            내 약점 문법 교정
          </button>
          <button className="btn btn-soft btn-sm" onClick={() => onNavigate('expressions')}>
            맞춤 스토리·롤플레이
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => onNavigate('speaking')}>
            실전 15문항 (12/20 기출)
          </button>
        </div>

        {showSurveyGuide && (
          <div
            className="tip-box"
            style={{ marginTop: 10, fontSize: '0.82rem', lineHeight: 1.55 }}
          >
            <strong>내가 선택할 서베이 주제 (12개)</strong>
            <br />
            • 야외/운동(5): 공원 가기, 걷기, 조깅, 헬스, 운동 안 함
            <br />
            • 휴식/취미(3): 집에서 보내는 휴가(Staycation), 게임하기, 음악 감상
            <br />
            • 외출/여가(4): 카페 가기, 술집/바 가기, 스포츠 관람, 국내여행
            <br />
            <strong>자주 나오는 돌발 주제</strong>: 날씨/사계절, 명절/휴일, 재활용/환경,
            은행/병원/약속, 기술/AI 변화
            <br />
            <strong>4-4 출제 구조</strong>: 1(자기소개) → 2~4(서베이①) → 5~7(서베이②) →
            8~10(돌발) → 11~13(롤플레이 질문·해결·경험) → 14(과거vs현재 비교) →
            15(AI·업계 이슈)
          </div>
        )}
      </section>

      <section className="stats-grid">
        <div className="stat-box" onClick={() => onNavigate('grammar')} style={{ cursor: 'pointer' }}>
          <div className="stat-label">기본 문법 완료</div>
          <div className="stat-value">
            {masteredGrammarCount} / {grammar.length}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
            콩글리시 교정 & 드릴 →
          </div>
        </div>

        <div
          className="stat-box"
          onClick={() => onNavigate('expressions')}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-label">영어식 표현 암기</div>
          <div className="stat-value">
            {masteredExpCount} / {expressions.length}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
            오픽 만능 패턴 보기 →
          </div>
        </div>
      </section>

      <section className="card">
        <h3 className="section-title">
          <Layers size={18} color="#2563eb" /> 빠른 학습 루틴 추천
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            className="btn btn-secondary btn-block"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onStartVocabMode('card', '전체')}
          >
            <span>1. 클래스카드 단어로 이미지·예문 암기</span>
            <span className="tag tag-blue">{vocab.length}개</span>
          </button>
          <button
            className="btn btn-secondary btn-block"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onNavigate('grammar')}
          >
            <span>2. 회화 필수 문법 3분 체크</span>
            <span className="tag tag-blue">{grammar.length}개</span>
          </button>
          <button
            className="btn btn-secondary btn-block"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onNavigate('expressions')}
          >
            <span>3. 오픽 영어식 표현 & 나만의 노트</span>
            <span className="tag tag-blue">{expressions.length}개</span>
          </button>
        </div>
      </section>

      <section className="card" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <MessageCircle size={20} color="#1d4ed8" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.85rem', color: '#1e3a8a' }}>
            <strong>오프라인 앱 안내</strong>: 이 앱은 인터넷 없이도 기기 내부에 학습 진도와 나만의
            표현이 저장됩니다. 하단 <strong>관리</strong> 탭에서 엑셀(CSV)로 단어를 더 추가할 수
            있어요.
          </div>
        </div>
      </section>
    </>
  );
}
