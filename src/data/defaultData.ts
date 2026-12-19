import vocabJson from '../../data/samples/vocab_sample.json';
import grammarJson from '../../data/samples/grammar_sample.json';
import expressionsJson from '../../data/samples/expressions_sample.json';
import type { ExpressionItem, GrammarItem, VocabItem } from '../types/models';

export const DEFAULT_VOCAB: VocabItem[] = vocabJson as VocabItem[];
export const DEFAULT_GRAMMAR: GrammarItem[] = grammarJson as GrammarItem[];
export const DEFAULT_EXPRESSIONS: ExpressionItem[] = expressionsJson as ExpressionItem[];
