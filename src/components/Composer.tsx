import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Brain,
  Camera,
  FileText,
  Globe,
  Mic,
  MicOff,
  PanelRight,
  Paperclip,
  Square,
  Telescope,
  X,
} from 'lucide-react';
import type { Attachment, ComposerTools } from '../types';
import { SLASH_COMMANDS } from '../data/presets';
import { estimateTokens, fileToAttachment } from '../utils/files';
import { createSpeechRecognizer, isSpeechRecognitionSupported } from '../services/voice';

interface ComposerProps {
  value: string;
  attachments: Attachment[];
  tools: ComposerTools;
  isStreaming: boolean;
  isLiveMode: boolean;
  voiceLang: string;
  showScrollBottom: boolean;
  onChange: (val: string) => void;
  onAddAttachments: (atts: Attachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  onToggleTool: (key: keyof ComposerTools) => void;
  onSend: () => void;
  onStop: () => void;
  onOpenCamera: () => void;
  onOpenStudio: () => void;
  onScrollBottom: () => void;
  onNotify: (msg: string) => void;
}

export function Composer({
  value,
  attachments,
  tools,
  isStreaming,
  isLiveMode,
  voiceLang,
  showScrollBottom,
  onChange,
  onAddAttachments,
  onRemoveAttachment,
  onToggleTool,
  onSend,
  onStop,
  onOpenCamera,
  onOpenStudio,
  onScrollBottom,
  onNotify,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const [recording, setRecording] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      recognizerRef.current?.stop();
    };
  }, []);

  const showSlashPopup = value.startsWith('/') && !value.includes(' ') && value.length < 18;
  const filteredCommands = showSlashPopup
    ? SLASH_COMMANDS.filter((c) => c.command.toLowerCase().startsWith(value.toLowerCase()))
    : [];

  const applySlashCommand = (cmd: (typeof SLASH_COMMANDS)[number]) => {
    if (cmd.action === 'image') {
      onChange('');
      onOpenStudio();
      return;
    }
    if (cmd.action === 'think') {
      onToggleTool('thinking');
      onChange('');
      return;
    }
    if (cmd.action === 'research' && !tools.deepResearch) {
      onToggleTool('deepResearch');
    }
    if (cmd.action === 'canvas' && !tools.canvasMode) {
      onToggleTool('canvasMode');
    }
    onChange(cmd.insertText);
    textareaRef.current?.focus();
  };

  const handleFilesSelected = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    const results: Attachment[] = [];
    for (const file of list) {
      try {
        results.push(await fileToAttachment(file));
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to attach file.');
      }
    }
    if (results.length > 0) onAddAttachments(results);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const files: File[] = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      await handleFilesSelected(files);
    }
  };

  const toggleVoice = () => {
    if (recording) {
      recognizerRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      onNotify('Voice input requires a browser supporting Web Speech API (Chrome/Edge).');
      return;
    }
    const baseText = value;
    const rec = createSpeechRecognizer({
      lang: voiceLang || 'hi-IN',
      continuous: true,
      onTranscript: (finalText, interimText) => {
        const combined = [baseText, finalText, interimText].filter(Boolean).join(' ').trim();
        onChange(combined);
      },
      onError: (err) => {
        setRecording(false);
        if (err !== 'no-speech' && err !== 'aborted') {
          onNotify(`Voice error: ${err}`);
        }
      },
      onEnd: () => {
        setRecording(false);
      },
    });
    if (!rec) return;
    recognizerRef.current = rec;
    try {
      rec.start();
      setRecording(true);
    } catch {
      setRecording(false);
      onNotify('Could not start microphone. Check browser permissions.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (filteredCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredCommands.length) % filteredCommands.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applySlashCommand(filteredCommands[slashIndex] ?? filteredCommands[0]);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isStreaming) return;
      if (value.trim() || attachments.length > 0) {
        onSend();
      }
    }
  };

  const canSend = value.trim().length > 0 || attachments.length > 0;
  const tokens = value.trim() ? estimateTokens(value) : 0;

  return (
    <div className="composer-dock">
      <div className="composer-inner">
        {showScrollBottom && (
          <button
            type="button"
            className="scroll-bottom-btn"
            onClick={onScrollBottom}
            title="Scroll to latest message"
            aria-label="Scroll to latest message"
          >
            <ArrowDown size={16} />
          </button>
        )}

        {filteredCommands.length > 0 && (
          <div className="slash-popup" role="listbox" aria-label="Slash commands">
            {filteredCommands.map((cmd, idx) => (
              <button
                key={cmd.command}
                type="button"
                className={`slash-item ${idx === slashIndex ? 'active' : ''}`}
                onClick={() => applySlashCommand(cmd)}
                onMouseEnter={() => setSlashIndex(idx)}
              >
                <span className="slash-cmd">{cmd.command}</span>
                <span className="slash-desc">{cmd.description}</span>
              </button>
            ))}
          </div>
        )}

        <div className="composer-box">
          {attachments.length > 0 && (
            <div className="composer-attachments">
              {attachments.map((att) => (
                <div key={att.id} className="att-chip">
                  {att.kind === 'image' ? (
                    <img src={att.dataUrl} alt={att.name} />
                  ) : (
                    <FileText size={16} style={{ color: 'var(--text-accent)', flexShrink: 0 }} />
                  )}
                  <span className="att-chip-name" title={att.name}>
                    {att.name}
                  </span>
                  <button
                    type="button"
                    className="att-chip-remove"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            id="maya-composer-input"
            ref={textareaRef}
            className="composer-textarea"
            rows={1}
            placeholder="Ask MAYA anything… or type / for commands"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setSlashIndex(0);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
          />

          <div className="composer-toolbar">
            <div className="composer-tools-left">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                hidden
                accept="image/*,audio/*,.pdf,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.sql,.xml,.yaml,.yml,.java,.go,.rs,.c,.cpp"
                onChange={(e) => {
                  if (e.target.files) void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                id="btn-attach-file"
                type="button"
                className="icon-btn sm"
                title="Attach images, PDFs, code, or audio"
                aria-label="Attach file"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip size={17} />
              </button>
              <button
                id="btn-camera"
                type="button"
                className="icon-btn sm"
                title="Capture photo from camera"
                aria-label="Capture photo"
                onClick={onOpenCamera}
              >
                <Camera size={17} />
              </button>

              <button
                id="btn-tool-think"
                type="button"
                className={`tool-toggle ${tools.thinking ? 'active' : ''}`}
                onClick={() => onToggleTool('thinking')}
                title="Toggle Thinking / Reasoning trace"
              >
                <Brain size={14} />
                <span className="tool-label">Think</span>
              </button>
              <button
                id="btn-tool-search"
                type="button"
                className={`tool-toggle ${tools.webSearch ? 'active' : ''}`}
                onClick={() => onToggleTool('webSearch')}
                title="Toggle Google Search grounding"
              >
                <Globe size={14} />
                <span className="tool-label">Search</span>
              </button>
              <button
                id="btn-tool-research"
                type="button"
                className={`tool-toggle ${tools.deepResearch ? 'active' : ''}`}
                onClick={() => onToggleTool('deepResearch')}
                title="Toggle Deep Research structured report mode"
              >
                <Telescope size={14} />
                <span className="tool-label">Research</span>
              </button>
              <button
                id="btn-tool-canvas"
                type="button"
                className={`tool-toggle ${tools.canvasMode ? 'active' : ''}`}
                onClick={() => onToggleTool('canvasMode')}
                title="Toggle Canvas mode for side-by-side code/doc editing"
              >
                <PanelRight size={14} />
                <span className="tool-label">Canvas</span>
              </button>
            </div>

            <div className="composer-tools-right">
              <button
                id="btn-voice-input"
                type="button"
                className={`icon-btn sm mic-btn ${recording ? 'recording' : ''}`}
                title={recording ? 'Stop voice input' : 'Voice input (STT)'}
                aria-label={recording ? 'Stop voice input' : 'Start voice input'}
                onClick={toggleVoice}
              >
                {recording ? <MicOff size={17} /> : <Mic size={17} />}
              </button>

              {isStreaming ? (
                <button
                  id="btn-stop"
                  type="button"
                  className="send-btn stop"
                  onClick={onStop}
                  title="Stop generating"
                  aria-label="Stop generating"
                >
                  <Square size={14} fill="currentColor" />
                </button>
              ) : (
                <button
                  id="btn-send"
                  type="button"
                  className="send-btn"
                  disabled={!canSend}
                  onClick={onSend}
                  title="Send message (Enter)"
                  aria-label="Send message"
                >
                  <ArrowUp size={18} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="composer-disclaimer">
          <span>
            {isLiveMode
              ? 'MAYA uses your Gemini API key stored locally in this browser.'
              : 'Demo Mode active — add a Gemini API key in Settings for live AI.'}
          </span>
          {tokens > 0 && <span style={{ fontFamily: 'var(--font-mono)' }}>~{tokens} tok</span>}
        </div>
      </div>
    </div>
  );
}
