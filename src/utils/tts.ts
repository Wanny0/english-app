export interface TtsCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speakTimer: number | null = null;

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function initTtsVoices(): void {
  if (!isTtsSupported()) return;
  const load = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
  load();
  if ('onvoiceschanged' in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = load;
  }
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  if (speakTimer !== null) {
    window.clearTimeout(speakTimer);
    speakTimer = null;
  }
  activeUtterance = null;
  window.speechSynthesis.cancel();
}

export function speakEnglish(
  text: string,
  rate = 0.95,
  lang: 'en-US' | 'en-GB' = 'en-US',
  callbacks?: TtsCallbacks
): void {
  if (!isTtsSupported()) {
    callbacks?.onError?.('이 브라우저는 음성 합성(TTS)을 지원하지 않습니다.');
    return;
  }
  if (!text.trim()) return;

  if (speakTimer !== null) {
    window.clearTimeout(speakTimer);
    speakTimer = null;
  }

  const synth = window.speechSynthesis;
  const needsCancel = synth.speaking || synth.pending;
  if (needsCancel) {
    synth.cancel();
  }

  const runSpeak = () => {
    try {
      synth.resume();
    } catch {
      // ignore resume errors
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voices = cachedVoices.length > 0 ? cachedVoices : synth.getVoices();
    // 오프라인(localService) 영어 음성을 우선 선택하고, 없으면 기기 기본 엔진(lang)에 맡긴다.
    const localMatch =
      voices.find((v) => v.localService && v.lang === lang) ||
      voices.find((v) => v.localService && v.lang.startsWith('en'));
    if (localMatch) {
      utterance.voice = localMatch;
    }

    utterance.onstart = () => {
      callbacks?.onStart?.();
    };
    utterance.onend = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      callbacks?.onEnd?.();
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      callbacks?.onError?.(
        '음성을 재생할 수 없습니다. 안드로이드 설정 → 글자 읽어주기(TTS)에서 영어 음성을 확인해 주세요.'
      );
    };

    activeUtterance = utterance;
    synth.speak(utterance);
  };

  if (needsCancel) {
    speakTimer = window.setTimeout(runSpeak, 60);
  } else {
    runSpeak();
  }
}
