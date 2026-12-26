import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react';
import type { AppSettings, Gem, MemoryItem, ModelOption } from '../types';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
} from '../services/voice';
import { streamGeminiResponse } from '../services/geminiApi';
import { streamDemoResponse } from '../services/demoEngine';
import { MayaLogo } from './Icons';

interface LiveVoiceOverlayProps {
  settings: AppSettings;
  model: ModelOption;
  gem: Gem | null;
  memories: MemoryItem[];
  onClose: () => void;
  onLogTurn: (userText: string, assistantText: string) => void;
}

type VoicePhase = 'idle' | 'listening' | 'thinking' | 'speaking';

export function LiveVoiceOverlay({
  settings,
  model,
  gem,
  memories,
  onClose,
  onLogTurn,
}: LiveVoiceOverlayProps) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [muted, setMuted] = useState(false);
  const [transcript, setTranscript] = useState('Tap the mic or start speaking in Hindi, Hinglish, or English.');
  const [replyText, setReplyText] = useState('');
  const [supported] = useState(isSpeechRecognitionSupported());

  const recRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const stopAll = useCallback(() => {
    recRef.current?.stop();
    recRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
  }, []);

  const startListeningRef = useRef<() => void>(() => {});
  const handleUtteranceRef = useRef<(text: string) => Promise<void>>(async () => {});

  const startListening = useCallback(() => {
    if (muted || !supported || !mountedRef.current) return;
    stopSpeaking();
    const rec = createSpeechRecognizer({
      lang: settings.voiceLang || 'hi-IN',
      continuous: false,
      onTranscript: (finalText, interimText) => {
        if (!mountedRef.current) return;
        const shown = finalText || interimText;
        if (shown) setTranscript(shown);
        if (finalText) {
          recRef.current?.stop();
          void handleUtteranceRef.current(finalText);
        }
      },
      onError: () => {
        if (mountedRef.current) setPhase('idle');
      },
      onEnd: () => {
        if (mountedRef.current) {
          setPhase((p) => (p === 'listening' ? 'idle' : p));
        }
      },
    });
    if (!rec) return;
    recRef.current = rec;
    try {
      rec.start();
      setPhase('listening');
    } catch {
      setPhase('idle');
    }
  }, [muted, settings.voiceLang, supported]);

  const handleUserUtterance = useCallback(async (userText: string) => {
    setPhase('thinking');
    setReplyText('');
    const controller = new AbortController();
    abortRef.current = controller;

    const onDone = (text: string) => {
      if (!mountedRef.current) return;
      setReplyText(text);
      onLogTurn(userText, text);
      setPhase('speaking');
      const ok = speakText(text, {
        lang: settings.voiceLang,
        rate: settings.ttsRate,
        voiceName: settings.ttsVoice,
        onEnd: () => {
          if (mountedRef.current) {
            setPhase('idle');
            if (!muted) setTimeout(() => startListeningRef.current(), 350);
          }
        },
        onError: () => {
          if (mountedRef.current) setPhase('idle');
        },
      });
      if (!ok) setPhase('idle');
    };

    if (settings.apiKey.trim()) {
      await streamGeminiResponse({
        history: [{ id: 'live_u', role: 'user', content: userText, createdAt: Date.now() }],
        settings,
        model,
        gem,
        memories,
        tools: { thinking: false, webSearch: false, deepResearch: false, canvasMode: false },
        signal: controller.signal,
        callbacks: {
          onChunk: (txt) => {
            if (mountedRef.current) setReplyText(txt);
          },
          onCitations: () => undefined,
          onComplete: (res) => onDone(res.text),
          onError: (err) => {
            if (!mountedRef.current) return;
            setReplyText(`Error: ${err}`);
            setPhase('idle');
          },
        },
      });
    } else {
      await streamDemoResponse({
        prompt: userText,
        attachments: [],
        tools: { thinking: false, webSearch: false, deepResearch: false, canvasMode: false },
        gem,
        memories,
        stream: false,
        signal: controller.signal,
        callbacks: {
          onChunk: (txt) => {
            if (mountedRef.current) setReplyText(txt);
          },
          onCitations: () => undefined,
          onComplete: (res) => onDone(res.text),
          onError: () => setPhase('idle'),
        },
      });
    }
  }, [gem, memories, model, muted, onLogTurn, settings]);

  useEffect(() => {
    startListeningRef.current = startListening;
    handleUtteranceRef.current = handleUserUtterance;
  }, [handleUserUtterance, startListening]);

  useEffect(() => {
    mountedRef.current = true;
    const timer = supported ? setTimeout(() => startListeningRef.current(), 0) : null;
    return () => {
      if (timer) clearTimeout(timer);
      mountedRef.current = false;
      stopAll();
    };
  }, [stopAll, supported]);

  const phaseLabel =
    phase === 'listening'
      ? 'Listening…'
      : phase === 'thinking'
        ? 'Thinking…'
        : phase === 'speaking'
          ? 'MAYA is speaking'
          : supported
            ? 'Ready — tap mic to talk'
            : 'Voice input unavailable in this browser';

  return (
    <div className="live-overlay" role="dialog" aria-modal="true" aria-label="MAYA Live Voice">
      <div className="live-top">
        <div className="sidebar-brand">
          <MayaLogo size={22} />
          <span>MAYA Live</span>
        </div>
        <span className="model-tier-tag">{settings.voiceLang}</span>
      </div>

      <div className="live-center">
        <div className="live-orb-wrap">
          <div className={`live-orb-ring ${phase !== 'idle' ? 'active' : ''}`} />
          <div className={`live-orb ${phase}`}>
            <Volume2 size={34} color="#ffffff" />
          </div>
        </div>

        <div className="live-status-text">{phaseLabel}</div>

        <div className="live-transcript">
          {replyText ? replyText.slice(0, 260) : transcript}
        </div>
      </div>

      <div className="live-controls">
        <button
          type="button"
          className={`live-ctrl-btn ${muted ? 'muted' : ''}`}
          onClick={() => {
            const next = !muted;
            setMuted(next);
            if (next) {
              stopAll();
              setPhase('idle');
            } else {
              startListening();
            }
          }}
          title={muted ? 'Unmute microphone' : 'Mute microphone'}
        >
          {muted ? <MicOff size={22} /> : <Mic size={22} />}
        </button>

        {!muted && phase === 'idle' && supported && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 48, padding: '0 22px' }}
            onClick={startListening}
          >
            Tap to speak
          </button>
        )}

        <button
          type="button"
          className="live-ctrl-btn end"
          onClick={() => {
            stopAll();
            onClose();
          }}
          title="End Live session"
          aria-label="End Live session"
        >
          <PhoneOff size={22} />
        </button>
      </div>
    </div>
  );
}
