import { useEffect, useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  Home,
  MessageSquareQuote,
  Mic,
  Settings,
  Sparkles
} from 'lucide-react';
import { DataManagerView } from './components/DataManagerView';
import { ExpressionsView } from './components/ExpressionsView';
import { GrammarView } from './components/GrammarView';
import { HomeView } from './components/HomeView';
import { QuizCenterView } from './components/QuizCenterView';
import { SpeakingView } from './components/SpeakingView';
import { VocabView } from './components/VocabView';
import {
  DEFAULT_EXPRESSIONS,
  DEFAULT_GRAMMAR,
  DEFAULT_VOCAB
} from './data/defaultData';
import type {
  AppSettings,
  ExpressionItem,
  GrammarItem,
  StudyStats,
  TabKey,
  UserProgress,
  VocabItem
} from './types/models';
import { updateSrsProgress, type SrsRating } from './utils/srs';
import {
  ensureDataPackMigrated,
  loadExpressions,
  loadGrammar,
  loadProgressMap,
  loadSettings,
  loadStats,
  loadVocab,
  makeProgressKey,
  recordStudyToday,
  resetAllToSamples,
  resetProgressOnly,
  saveExpressions,
  saveGrammar,
  saveProgressMap,
  saveSettings,
  saveVocab
} from './utils/storage';
import { initTtsVoices } from './utils/tts';

ensureDataPackMigrated();

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  existing.forEach((item) => map.set(item.id, item));
  incoming.forEach((item) => map.set(item.id, item));
  return Array.from(map.values());
}

export function App() {
  const [tab, setTab] = useState<TabKey>('home');
  const [vocabMode, setVocabMode] = useState<'card' | 'recall' | 'quiz'>('card');
  const [vocabTopic, setVocabTopic] = useState<string>('전체');

  const [vocab, setVocab] = useState<VocabItem[]>(() => loadVocab());
  const [grammar, setGrammar] = useState<GrammarItem[]>(() => loadGrammar());
  const [expressions, setExpressions] = useState<ExpressionItem[]>(() => loadExpressions());
  const [progressMap, setProgressMap] = useState<Record<string, UserProgress>>(() =>
    loadProgressMap()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [stats, setStats] = useState<StudyStats>(() => loadStats());

  useEffect(() => {
    initTtsVoices();
  }, []);

  const markStudiedToday = () => {
    setStats((prev) => recordStudyToday(prev));
  };

  const handleRateVocab = (itemId: string, rating: SrsRating) => {
    const key = makeProgressKey('vocab', itemId);
    setProgressMap((prev) => {
      const next = {
        ...prev,
        [key]: updateSrsProgress(prev[key], 'vocab', itemId, rating)
      };
      saveProgressMap(next);
      return next;
    });
    markStudiedToday();
  };

  const handleCompleteGrammar = (itemId: string, isCorrect: boolean) => {
    const key = makeProgressKey('grammar', itemId);
    setProgressMap((prev) => {
      const next = {
        ...prev,
        [key]: updateSrsProgress(prev[key], 'grammar', itemId, isCorrect ? 'good' : 'again')
      };
      saveProgressMap(next);
      return next;
    });
    markStudiedToday();
  };

  const handleToggleExpression = (itemId: string) => {
    const key = makeProgressKey('expression', itemId);
    setProgressMap((prev) => {
      const currentlyMastered = prev[key]?.status === 'mastered';
      const next = {
        ...prev,
        [key]: updateSrsProgress(
          prev[key],
          'expression',
          itemId,
          currentlyMastered ? 'again' : 'good'
        )
      };
      saveProgressMap(next);
      return next;
    });
    markStudiedToday();
  };

  const handleRecordQuizResult = (
    itemType: 'vocab' | 'grammar' | 'expression',
    itemId: string,
    isCorrect: boolean
  ) => {
    const key = makeProgressKey(itemType, itemId);
    setProgressMap((prev) => {
      const next = {
        ...prev,
        [key]: updateSrsProgress(prev[key], itemType, itemId, isCorrect ? 'good' : 'again')
      };
      saveProgressMap(next);
      return next;
    });
    markStudiedToday();
  };

  const handleAddExpression = (item: ExpressionItem) => {
    setExpressions((prev) => {
      const next = [item, ...prev];
      saveExpressions(next);
      return next;
    });
  };

  const handleDeleteExpression = (id: string) => {
    setExpressions((prev) => {
      const next = prev.filter((e) => e.id !== id);
      saveExpressions(next);
      return next;
    });
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>오픽 회화 마스터</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="header-badge">Offline PWA</span>
          <button
            className={`btn btn-sm ${tab === 'data' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '4px 8px' }}
            onClick={() => setTab(tab === 'data' ? 'home' : 'data')}
            aria-label="데이터 관리"
          >
            <Settings size={15} />
          </button>
        </div>
      </header>

      <main className="app-main">
        {tab === 'home' && (
          <HomeView
            vocab={vocab}
            grammar={grammar}
            expressions={expressions}
            progressMap={progressMap}
            stats={stats}
            onNavigate={setTab}
            onStartVocabMode={(mode, filter = '전체') => {
              setVocabMode(mode);
              setVocabTopic(filter);
              setTab('vocab');
            }}
          />
        )}

        {tab === 'vocab' && (
          <VocabView
            vocab={vocab}
            progressMap={progressMap}
            settings={settings}
            mode={vocabMode}
            topicFilter={vocabTopic}
            onModeChange={setVocabMode}
            onTopicFilterChange={setVocabTopic}
            onRateVocab={handleRateVocab}
          />
        )}

        {tab === 'grammar' && (
          <GrammarView
            grammar={grammar}
            progressMap={progressMap}
            settings={settings}
            onCompleteGrammar={handleCompleteGrammar}
          />
        )}

        {tab === 'expressions' && (
          <ExpressionsView
            expressions={expressions}
            progressMap={progressMap}
            settings={settings}
            onToggleMastered={handleToggleExpression}
            onAddExpression={handleAddExpression}
            onDeleteExpression={handleDeleteExpression}
          />
        )}

        {tab === 'quiz' && (
          <QuizCenterView
            vocab={vocab}
            grammar={grammar}
            expressions={expressions}
            progressMap={progressMap}
            settings={settings}
            onRecordResult={handleRecordQuizResult}
          />
        )}

        {tab === 'speaking' && (
          <SpeakingView expressions={expressions} settings={settings} />
        )}

        {tab === 'data' && (
          <DataManagerView
            vocab={vocab}
            grammar={grammar}
            expressions={expressions}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onImportVocab={(items) => {
              setVocab((prev) => {
                const next = mergeById(prev, items);
                saveVocab(next);
                return next;
              });
            }}
            onImportGrammar={(items) => {
              setGrammar((prev) => {
                const next = mergeById(prev, items);
                saveGrammar(next);
                return next;
              });
            }}
            onImportExpressions={(items) => {
              setExpressions((prev) => {
                const next = mergeById(prev, items);
                saveExpressions(next);
                return next;
              });
            }}
            onResetProgress={() => {
              resetProgressOnly();
              setProgressMap({});
              setStats({ streakDays: 0, lastStudyDate: '' });
            }}
            onResetAll={() => {
              resetAllToSamples();
              setVocab(DEFAULT_VOCAB);
              setGrammar(DEFAULT_GRAMMAR);
              setExpressions(DEFAULT_EXPRESSIONS);
              setProgressMap({});
              setStats({ streakDays: 0, lastStudyDate: '' });
            }}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="하단 메뉴">
        <button
          className={`nav-item ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <Home size={20} />
          <span>홈</span>
        </button>
        <button
          className={`nav-item ${tab === 'vocab' ? 'active' : ''}`}
          onClick={() => setTab('vocab')}
        >
          <BookOpen size={20} />
          <span>단어</span>
        </button>
        <button
          className={`nav-item ${tab === 'grammar' ? 'active' : ''}`}
          onClick={() => setTab('grammar')}
        >
          <GraduationCap size={20} />
          <span>문법</span>
        </button>
        <button
          className={`nav-item ${tab === 'expressions' ? 'active' : ''}`}
          onClick={() => setTab('expressions')}
        >
          <MessageSquareQuote size={20} />
          <span>표현</span>
        </button>
        <button
          className={`nav-item ${tab === 'quiz' ? 'active' : ''}`}
          onClick={() => setTab('quiz')}
        >
          <Sparkles size={20} />
          <span>퀴즈</span>
        </button>
        <button
          className={`nav-item ${tab === 'speaking' ? 'active' : ''}`}
          onClick={() => setTab('speaking')}
        >
          <Mic size={20} />
          <span>회화</span>
        </button>
      </nav>
    </div>
  );
}

export default App;
