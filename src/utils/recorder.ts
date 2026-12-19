/**
 * 브라우저 MediaRecorder API 기반 내 목소리 녹음/비교 재생 유틸 (오프라인 동작)
 */
export interface VoiceRecorderSession {
  stop: () => Promise<string>;
}

export function isRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export async function startVoiceRecording(): Promise<VoiceRecorderSession> {
  if (!isRecordingSupported()) {
    throw new Error('이 브라우저는 마이크 녹음을 지원하지 않습니다.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    throw new Error('마이크 권한이 거부되었거나 마이크를 찾을 수 없습니다.');
  }

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream);

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  recorder.start();

  return {
    stop: () =>
      new Promise<string>((resolve) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          resolve(URL.createObjectURL(blob));
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          resolve(URL.createObjectURL(blob));
        }
      })
  };
}
