import { useState } from 'react';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileCode2,
  FileText,
  Globe,
  Pencil,
  RotateCcw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { Message } from '../types';
import { formatFileSize } from '../utils/files';
import { extractFirstCodeBlock } from '../utils/markdown';
import { MayaLogo } from './Icons';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageItemProps {
  message: Message;
  isStreaming: boolean;
  isSpeaking: boolean;
  activeGemName?: string;
  onEditSubmit: (messageId: string, newText: string) => void;
  onRegenerate: (messageId: string) => void;
  onSwitchVariant: (messageId: string, delta: number) => void;
  onFeedback: (messageId: string, value: 'up' | 'down') => void;
  onSpeak: (messageId: string, text: string) => void;
  onCopy: (text: string) => void;
  onDelete: (messageId: string) => void;
  onOpenInCanvas: (code: string, lang: string, title?: string) => void;
  onFollowUp: (text: string) => void;
  onPreviewImage: (src: string) => void;
}

export function MessageItem({
  message,
  isStreaming,
  isSpeaking,
  activeGemName,
  onEditSubmit,
  onRegenerate,
  onSwitchVariant,
  onFeedback,
  onSpeak,
  onCopy,
  onDelete,
  onOpenInCanvas,
  onFollowUp,
  onPreviewImage,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [copied, setCopied] = useState(false);
  const [thinkingOpen, setThinkingOpen] = useState(false);

  const handleCopy = (text: string) => {
    onCopy(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  if (message.role === 'user') {
    return (
      <article className="msg-row user" aria-label="Your message">
        <div className="msg-user-wrap">
          {message.attachments && message.attachments.length > 0 && (
            <div className="msg-attachments">
              {message.attachments.map((att) =>
                att.kind === 'image' ? (
                  <img
                    key={att.id}
                    src={att.dataUrl}
                    alt={att.name}
                    className="msg-att-img"
                    onClick={() => onPreviewImage(att.dataUrl)}
                  />
                ) : (
                  <div key={att.id} className="msg-att-file">
                    <FileText size={14} />
                    <span>{att.name}</span>
                    <span style={{ color: 'var(--text-muted)' }}>({formatFileSize(att.size)})</span>
                  </div>
                ),
              )}
            </div>
          )}

          {editing ? (
            <div className="msg-edit-box">
              <textarea
                className="msg-edit-textarea"
                value={draft}
                autoFocus
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    if (draft.trim()) {
                      onEditSubmit(message.id, draft.trim());
                      setEditing(false);
                    }
                  }
                  if (e.key === 'Escape') {
                    setDraft(message.content);
                    setEditing(false);
                  }
                }}
              />
              <div className="msg-edit-actions">
                <button
                  type="button"
                  className="btn btn-secondary sm"
                  onClick={() => {
                    setDraft(message.content);
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary sm"
                  onClick={() => {
                    if (draft.trim()) {
                      onEditSubmit(message.id, draft.trim());
                      setEditing(false);
                    }
                  }}
                >
                  Save & Regenerate
                </button>
              </div>
            </div>
          ) : (
            message.content && <div className="msg-user-bubble">{message.content}</div>
          )}

          {!editing && (
            <div className="msg-user-hover-actions">
              <button
                type="button"
                className="msg-action-btn"
                title="Copy prompt"
                onClick={() => handleCopy(message.content)}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
              <button
                type="button"
                className="msg-action-btn"
                title="Edit & regenerate"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                className="msg-action-btn"
                title="Delete message"
                onClick={() => onDelete(message.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }

  const variants = message.variants ?? [];
  const variantCount = variants.length;
  const activeVarIdx = message.activeVariantIndex ?? Math.max(0, variantCount - 1);

  const handleOpenMessageCanvas = () => {
    const firstCode = extractFirstCodeBlock(message.content);
    if (firstCode) {
      onOpenInCanvas(firstCode.code, firstCode.language, `MAYA ${firstCode.language.toUpperCase()} Snippet`);
    } else {
      onOpenInCanvas(message.content, 'markdown', 'MAYA Draft Document');
    }
  };

  return (
    <article className="msg-row assistant" aria-label="MAYA response">
      <div className="msg-assistant-layout">
        <div className={`msg-avatar ${isStreaming ? 'thinking' : ''}`}>
          <MayaLogo size={18} />
        </div>

        <div className="msg-assistant-body">
          <div className="msg-meta-bar">
            <span className="msg-author-name">{activeGemName || 'MAYA'}</span>
            {message.modelName && <span className="msg-model-pill">{message.modelName}</span>}
          </div>

          {message.thinking && (
            <div className="thinking-box">
              <button
                type="button"
                className={`thinking-toggle ${thinkingOpen || (isStreaming && !message.content) ? 'open' : ''}`}
                onClick={() => setThinkingOpen((v) => !v)}
              >
                <Brain size={14} />
                <span>{isStreaming && !message.content ? 'Thinking…' : 'Show thinking'}</span>
                <ChevronDown size={14} className="thinking-chevron" />
              </button>
              {(thinkingOpen || (isStreaming && !message.content)) && (
                <div className="thinking-content">{message.thinking}</div>
              )}
            </div>
          )}

          {message.error && (
            <div className="msg-error-banner">
              <strong>Error:</strong> {message.error}
            </div>
          )}

          {message.generatedImage && (
            <img
              src={message.generatedImage}
              alt="Generated visual"
              className="msg-generated-img"
              onClick={() => onPreviewImage(message.generatedImage!)}
            />
          )}

          {message.content ? (
            <MarkdownRenderer
              content={message.content}
              onCopyCode={onCopy}
              onOpenInCanvas={(code, lang) => onOpenInCanvas(code, lang)}
            />
          ) : isStreaming && !message.thinking ? (
            <div className="stream-dots" aria-label="Generating response">
              <span />
              <span />
              <span />
            </div>
          ) : null}

          {message.citations && message.citations.length > 0 && (
            <div className="citations-bar" aria-label="Sources">
              {message.citations.map((c) => (
                <a
                  key={c.url}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-chip"
                  title={c.url}
                >
                  <Globe size={12} style={{ flexShrink: 0 }} />
                  <span>{c.title}</span>
                </a>
              ))}
            </div>
          )}

          {!isStreaming && (message.content || message.error) && (
            <div className="msg-actions">
              {variantCount > 1 && (
                <div className="msg-branch-nav">
                  <button
                    type="button"
                    className="msg-action-btn"
                    style={{ width: 24, height: 24 }}
                    disabled={activeVarIdx <= 0}
                    onClick={() => onSwitchVariant(message.id, -1)}
                    aria-label="Previous draft"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <span>
                    {activeVarIdx + 1}/{variantCount}
                  </span>
                  <button
                    type="button"
                    className="msg-action-btn"
                    style={{ width: 24, height: 24 }}
                    disabled={activeVarIdx >= variantCount - 1}
                    onClick={() => onSwitchVariant(message.id, 1)}
                    aria-label="Next draft"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}

              <button
                type="button"
                className="msg-action-btn"
                title="Copy response"
                onClick={() => handleCopy(message.content)}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
              </button>
              <button
                type="button"
                className={`msg-action-btn ${message.feedback === 'up' ? 'active' : ''}`}
                title="Good response"
                onClick={() => onFeedback(message.id, 'up')}
              >
                <ThumbsUp size={15} />
              </button>
              <button
                type="button"
                className={`msg-action-btn ${message.feedback === 'down' ? 'active' : ''}`}
                title="Bad response"
                onClick={() => onFeedback(message.id, 'down')}
              >
                <ThumbsDown size={15} />
              </button>
              <button
                type="button"
                className={`msg-action-btn ${isSpeaking ? 'speaking' : ''}`}
                title={isSpeaking ? 'Stop reading' : 'Read aloud'}
                onClick={() => onSpeak(message.id, message.content)}
              >
                {isSpeaking ? <Square size={13} fill="currentColor" /> : <Volume2 size={15} />}
              </button>
              <button
                type="button"
                className="msg-action-btn"
                title="Regenerate response"
                onClick={() => onRegenerate(message.id)}
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                className="msg-action-btn"
                title="Open in Canvas"
                onClick={handleOpenMessageCanvas}
              >
                <FileCode2 size={15} />
              </button>
              <button
                type="button"
                className="msg-action-btn"
                title="Delete message"
                onClick={() => onDelete(message.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}

          {!isStreaming && message.followUps && message.followUps.length > 0 && (
            <div className="followup-row">
              {message.followUps.map((fu) => (
                <button
                  key={fu}
                  type="button"
                  className="followup-chip"
                  onClick={() => onFollowUp(fu)}
                >
                  {fu}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
