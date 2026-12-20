import { useState } from 'react';
import { Download, RotateCcw, Upload, Volume2 } from 'lucide-react';
import type {
  AppSettings,
  ExpressionItem,
  GrammarItem,
  VocabItem
} from '../types/models';
import { parseCsv, toCsvWithBom } from '../utils/csv';
import { speakEnglish } from '../utils/tts';

interface DataManagerViewProps {
  vocab: VocabItem[];
  grammar: GrammarItem[];
  expressions: ExpressionItem[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onImportVocab: (items: VocabItem[]) => void;
  onImportGrammar: (items: GrammarItem[]) => void;
  onImportExpressions: (items: ExpressionItem[]) => void;
  onResetProgress: () => void;
  onResetAll: () => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DataManagerView({
  vocab,
  grammar,
  expressions,
  settings,
  onUpdateSettings,
  onImportVocab,
  onImportGrammar,
  onImportExpressions,
  onResetProgress,
  onResetAll
}: DataManagerViewProps) {
  const [targetType, setTargetType] = useState<'vocab' | 'grammar' | 'expressions'>('vocab');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const isJson = file.name.toLowerCase().endsWith('.json');
      const rawRows = isJson
        ? (JSON.parse(text) as Record<string, unknown>[])
        : parseCsv(text);

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        setStatusMsg('⚠️ 파일에 불러올 데이터가 없습니다.');
        return;
      }

      if (targetType === 'vocab') {
        const mapped: VocabItem[] = rawRows
          .filter((r) => r.word && r.meaning_ko)
          .map((r, idx) => ({
            id: String(r.id || `imp_v_${Date.now()}_${idx}`),
            word: String(r.word),
            part_of_speech: String(r.part_of_speech || 'noun'),
            phonetic: String(r.phonetic || ''),
            meaning_ko: String(r.meaning_ko),
            opic_topic: String(r.opic_topic || '기타'),
            level: String(r.level || 'IM'),
            image_keyword: String(r.image_keyword || ''),
            image_url: String(r.image_url || ''),
            memory_tip: String(r.memory_tip || ''),
            example_en: String(r.example_en || ''),
            example_ko: String(r.example_ko || ''),
            nuance_note: String(r.nuance_note || ''),
            synonyms: String(r.synonyms || '')
          }));
        onImportVocab(mapped);
        setStatusMsg(`✅ 단어 ${mapped.length}건을 반영했습니다.`);
      } else if (targetType === 'grammar') {
        const mapped: GrammarItem[] = rawRows
          .filter((r) => r.title && r.summary_ko)
          .map((r, idx) => ({
            id: String(r.id || `imp_g_${Date.now()}_${idx}`),
            category: String(r.category || '문법'),
            title: String(r.title),
            opic_use_case: String(r.opic_use_case || '일상 회화'),
            summary_ko: String(r.summary_ko),
            wrong_example: String(r.wrong_example || ''),
            right_example: String(r.right_example || ''),
            right_example_ko: String(r.right_example_ko || ''),
            quiz_type: (r.quiz_type === 'blank' || r.quiz_type === 'order'
              ? r.quiz_type
              : 'choice'),
            quiz_question: String(r.quiz_question || ''),
            quiz_options: String(r.quiz_options || ''),
            quiz_answer: String(r.quiz_answer || ''),
            quiz_explanation: String(r.quiz_explanation || '')
          }));
        onImportGrammar(mapped);
        setStatusMsg(`✅ 문법 ${mapped.length}건을 반영했습니다.`);
      } else {
        const mapped: ExpressionItem[] = rawRows
          .filter((r) => r.pattern_en && r.meaning_ko)
          .map((r, idx) => ({
            id: String(r.id || `imp_e_${Date.now()}_${idx}`),
            opic_topic: String(r.opic_topic || '기타'),
            pattern_en: String(r.pattern_en),
            meaning_ko: String(r.meaning_ko),
            literal_vs_natural: String(r.literal_vs_natural || ''),
            dialogue_q: String(r.dialogue_q || ''),
            dialogue_a_en: String(r.dialogue_a_en || ''),
            dialogue_a_ko: String(r.dialogue_a_ko || ''),
            usage_tip: String(r.usage_tip || ''),
            is_custom: String(r.is_custom) === 'true' || r.is_custom === true
          }));
        onImportExpressions(mapped);
        setStatusMsg(`✅ 영어식 표현 ${mapped.length}건을 반영했습니다.`);
      }
    } catch {
      setStatusMsg('❌ 파일을 읽는 중 오류가 발생했습니다. CSV/JSON 형식을 확인해 주세요.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <>
      <section className="card">
        <h3 className="section-title">
          <Volume2 size={18} color="#2563eb" /> 발음(TTS) 설정
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div className="muted" style={{ marginBottom: 4 }}>
              영어 억양
            </div>
            <select
              className="input-field"
              value={settings.ttsLang}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  ttsLang: e.target.value as 'en-US' | 'en-GB'
                })
              }
            >
              <option value="en-US">미국식 영어 (en-US)</option>
              <option value="en-GB">영국식 영어 (en-GB)</option>
            </select>
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 4 }}>
              말하기 속도: <strong>{settings.ttsRate.toFixed(2)}x</strong>
            </div>
            <input
              type="range"
              min="0.65"
              max="1.2"
              step="0.05"
              style={{ width: '100%' }}
              value={settings.ttsRate}
              onChange={(e) =>
                onUpdateSettings({ ...settings, ttsRate: Number(e.target.value) })
              }
            />
          </div>

          <button
            className="btn btn-soft btn-sm"
            onClick={() =>
              speakEnglish(
                'Hello! Let us practice English speaking for OPIc.',
                settings.ttsRate,
                settings.ttsLang
              )
            }
          >
            음성 테스트 듣기
          </button>

          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
            <div className="muted" style={{ marginBottom: 4 }}>
              내 답변 AI 음성용 OpenAI API 키 (선택 사항)
            </div>
            <input
              type="password"
              className="input-field"
              placeholder="sk-... (미입력 시 기기 기본 영어 음성 사용)"
              value={settings.openaiApiKey || ''}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  openaiApiKey: e.target.value.trim()
                })
              }
            />
            <div className="muted" style={{ fontSize: '0.74rem', marginTop: 4 }}>
              키를 입력하면 내가 작성한 오픽 답변도 최신 AI 음성(gpt-4o-mini-tts)으로 재생됩니다. 키는 내 기기 브라우저에만 저장됩니다.
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <h3 className="section-title">
          <Upload size={18} color="#2563eb" /> 엑셀(CSV) / JSON 불러오기
        </h3>
        <p className="muted" style={{ marginTop: 0 }}>
          동일한 <code>id</code>는 덮어쓰고, 새 <code>id</code>는 추가됩니다.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <select
            className="input-field"
            value={targetType}
            onChange={(e) =>
              setTargetType(e.target.value as 'vocab' | 'grammar' | 'expressions')
            }
          >
            <option value="vocab">단어 데이터 (vocab)</option>
            <option value="grammar">기본 문법 데이터 (grammar)</option>
            <option value="expressions">영어식 표현 데이터 (expressions)</option>
          </select>

          <input
            type="file"
            accept=".csv,.json"
            onChange={handleFileUpload}
            className="input-field"
          />

          {statusMsg && <div className="tip-box">{statusMsg}</div>}
        </div>
      </section>

      <section className="card">
        <h3 className="section-title">
          <Download size={18} color="#2563eb" /> 현재 데이터 내보내기 (백업)
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const csv = toCsvWithBom(vocab, [
                'id',
                'word',
                'part_of_speech',
                'phonetic',
                'meaning_ko',
                'opic_topic',
                'level',
                'image_keyword',
                'image_url',
                'memory_tip',
                'example_en',
                'example_ko',
                'nuance_note',
                'synonyms'
              ]);
              downloadFile('vocab_backup.csv', csv, 'text/csv;charset=utf-8;');
            }}
          >
            단어 CSV ({vocab.length})
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const csv = toCsvWithBom(expressions, [
                'id',
                'opic_topic',
                'pattern_en',
                'meaning_ko',
                'literal_vs_natural',
                'dialogue_q',
                'dialogue_a_en',
                'dialogue_a_ko',
                'usage_tip',
                'is_custom'
              ]);
              downloadFile('expressions_backup.csv', csv, 'text/csv;charset=utf-8;');
            }}
          >
            표현 CSV ({expressions.length})
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadFile(
                'grammar_backup.json',
                JSON.stringify(grammar, null, 2),
                'application/json'
              )
            }
          >
            문법 JSON ({grammar.length})
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadFile(
                'vocab_backup.json',
                JSON.stringify(vocab, null, 2),
                'application/json'
              )
            }
          >
            단어 JSON ({vocab.length})
          </button>
        </div>
      </section>

      <section className="card">
        <h3 className="section-title">
          <RotateCcw size={18} color="#dc2626" /> 초기화
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            className="btn btn-warning btn-block"
            onClick={() => {
              if (window.confirm('학습 진도와 오답 기록만 초기화할까요?')) {
                onResetProgress();
                setStatusMsg('학습 진도를 초기화했습니다.');
              }
            }}
          >
            학습 진도만 초기화
          </button>
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              if (window.confirm('추가한 단어·표현과 진도를 모두 샘플 기본 상태로 되돌릴까요?')) {
                onResetAll();
                setStatusMsg('모든 데이터를 기본 샘플 상태로 복원했습니다.');
              }
            }}
          >
            기본 샘플 상태로 전체 복원
          </button>
        </div>
      </section>
    </>
  );
}
