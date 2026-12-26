/** Browser Web Speech API helpers for STT (Voice Input) and TTS (Read Aloud). */

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
  resultIndex: number;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function createSpeechRecognizer(options: {
  lang: string;
  continuous?: boolean;
  onTranscript: (finalText: string, interimText: string) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}): SpeechRecognitionLike | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = options.lang || 'hi-IN';
  rec.continuous = options.continuous ?? false;
  rec.interimResults = true;

  rec.onresult = (event: SpeechRecognitionEventLike) => {
    let finalText = '';
    let interimText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalText += res[0].transcript;
      } else {
        interimText += res[0].transcript;
      }
    }
    options.onTranscript(finalText.trim(), interimText.trim());
  };

  rec.onerror = (event) => {
    options.onError?.(event.error || 'Voice recognition error');
  };

  rec.onend = () => {
    options.onEnd?.();
  };

  return rec;
}

export function stripMarkdownForSpeech(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\$\$?[\s\S]*?\$\$?/g, ' formula ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakText(
  text: string,
  options: {
    lang?: string;
    rate?: number;
    voiceName?: string;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const cleaned = stripMarkdownForSpeech(text);
  if (!cleaned) return false;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.lang = options.lang || 'en-IN';
  utterance.rate = Math.min(2, Math.max(0.6, options.rate ?? 1));

  const voices = window.speechSynthesis.getVoices();
  if (options.voiceName) {
    const chosen = voices.find((v) => v.name === options.voiceName);
    if (chosen) utterance.voice = chosen;
  } else if (options.lang) {
    const prefix = options.lang.slice(0, 2).toLowerCase();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) utterance.voice = match;
  }

  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onError?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices();
}
