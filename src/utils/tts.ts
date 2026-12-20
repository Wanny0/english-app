export interface TtsCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeAudio: HTMLAudioElement | null = null;
let activeBlobUrl: string | null = null;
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
  if (speakTimer !== null) {
    window.clearTimeout(speakTimer);
    speakTimer = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
  activeUtterance = null;
  if (isTtsSupported()) {
    window.speechSynthesis.cancel();
  }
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
        '음성을 재생할 수 없습니다. 기기 소리 크기 또는 TTS 설정을 확인해 주세요.'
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

/**
 * 사전 녹음된 AI 원어민 MP3를 우선 재생하고, 파일이 없으면 브라우저 TTS로 폴백한다.
 */
export function playAudioWithFallback(
  audioUrl: string | undefined,
  fallbackText: string,
  rate = 0.95,
  lang: 'en-US' | 'en-GB' = 'en-US',
  callbacks?: TtsCallbacks
): void {
  stopSpeaking();

  if (!audioUrl) {
    speakEnglish(fallbackText, rate, lang, callbacks);
    return;
  }

  const audio = new Audio(audioUrl);
  audio.playbackRate = rate;
  activeAudio = audio;

  audio.onplay = () => {
    callbacks?.onStart?.();
  };
  audio.onended = () => {
    if (activeAudio === audio) {
      activeAudio = null;
    }
    callbacks?.onEnd?.();
  };
  audio.onerror = () => {
    if (activeAudio === audio) {
      activeAudio = null;
    }
    speakEnglish(fallbackText, rate, lang, callbacks);
  };

  audio.play().catch(() => {
    if (activeAudio === audio) {
      activeAudio = null;
    }
    speakEnglish(fallbackText, rate, lang, callbacks);
  });
}

/**
 * 사용자가 직접 작성한 영어 답변을 재생한다.
 * OpenAI API 키가 설정된 경우 최신 AI 음성(gpt-4o-mini-tts)을 호출하고,
 * 키가 없거나 오프라인/오류 시 브라우저 기본 영어 TTS로 폴백한다.
 */
export async function speakCustomTextWithAi(
  text: string,
  rate = 0.95,
  lang: 'en-US' | 'en-GB' = 'en-US',
  openaiApiKey?: string,
  callbacks?: TtsCallbacks
): Promise<void> {
  const cleaned = text.trim();
  if (!cleaned) {
    callbacks?.onError?.('먼저 영어 답변을 입력해 주세요.');
    return;
  }

  const key = openaiApiKey?.trim();
  if (!key) {
    speakEnglish(cleaned, rate, lang, callbacks);
    return;
  }

  stopSpeaking();
  try {
    callbacks?.onStart?.();
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        voice: 'alloy',
        input: cleaned
      })
    });

    if (!res.ok) {
      throw new Error(`OpenAI TTS HTTP ${res.status}`);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    activeBlobUrl = url;
    const audio = new Audio(url);
    audio.playbackRate = rate;
    activeAudio = audio;

    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      if (activeBlobUrl === url) {
        URL.revokeObjectURL(url);
        activeBlobUrl = null;
      }
      callbacks?.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      if (activeBlobUrl === url) {
        URL.revokeObjectURL(url);
        activeBlobUrl = null;
      }
      speakEnglish(cleaned, rate, lang, callbacks);
    };

    await audio.play();
  } catch {
    speakEnglish(cleaned, rate, lang, callbacks);
  }
}
