import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
} from 'lucide-react';
import type { CanvasDocument } from '../types';
import { triggerDownload } from '../utils/files';
import { renderMarkdownToHtml } from '../utils/markdown';

interface CanvasPanelProps {
  doc: CanvasDocument;
  onChange: (next: CanvasDocument) => void;
  onClose: () => void;
  onRefineWithAI: (instruction: string, doc: CanvasDocument) => void;
  onNotify: (msg: string) => void;
}

const FILE_EXT: Record<string, string> = {
  html: 'html',
  svg: 'svg',
  javascript: 'js',
  js: 'js',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  jsx: 'jsx',
  python: 'py',
  py: 'py',
  css: 'css',
  json: 'json',
  sql: 'sql',
  markdown: 'md',
  md: 'md',
  text: 'txt',
};

export function CanvasPanel({ doc, onChange, onClose, onRefineWithAI, onNotify }: CanvasPanelProps) {
  const canHtmlPreview = ['html', 'svg', 'xml'].includes(doc.language.toLowerCase());
  const canMdPreview = doc.mode === 'document' || ['markdown', 'md'].includes(doc.language.toLowerCase());
  const [tab, setTab] = useState<'edit' | 'preview'>(canHtmlPreview || canMdPreview ? 'preview' : 'edit');
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  const mdHtml = useMemo(() => (canMdPreview ? renderMarkdownToHtml(doc.content) : ''), [canMdPreview, doc.content]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(doc.content);
      setCopied(true);
      onNotify('Copied Canvas content');
      setTimeout(() => setCopied(false), 1400);
    } catch {
      onNotify('Could not copy to clipboard');
    }
  };

  const handleDownload = () => {
    const ext = FILE_EXT[doc.language.toLowerCase()] ?? 'txt';
    const base = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'maya-canvas';
    triggerDownload(`${base}.${ext}`, doc.content);
    onNotify(`Downloaded ${base}.${ext}`);
  };

  const srcDoc = useMemo(() => {
    if (!canHtmlPreview) return '';
    if (doc.language.toLowerCase() === 'svg') {
      return `<!DOCTYPE html><html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#f8fafc;">${doc.content}</body></html>`;
    }
    return doc.content;
  }, [canHtmlPreview, doc.content, doc.language]);

  const refineButtons =
    doc.mode === 'document' || canMdPreview
      ? [
          { label: 'Polish writing', prompt: 'Polish the clarity, tone, and structure of this document while preserving its meaning:' },
          { label: 'Shorter', prompt: 'Make this document more concise and punchy:' },
          { label: 'Hinglish', prompt: 'Rewrite this cleanly in simple Hinglish:' },
        ]
      : [
          { label: 'Add comments', prompt: 'Add clear inline comments and improve readability of this code:' },
          { label: 'Polish UI / UX', prompt: 'Upgrade the design polish, responsiveness, and accessibility of this code:' },
          { label: 'Find bugs', prompt: 'Review this code for bugs or edge cases and provide a fixed version:' },
        ];

  return (
    <aside className={`canvas-panel ${fullscreen ? 'fullscreen' : ''}`} aria-label="Canvas workspace">
      <div className="canvas-header">
        <input
          className="canvas-title-input"
          value={doc.title}
          onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
          aria-label="Canvas document title"
        />

        {(canHtmlPreview || canMdPreview) && (
          <div className="segmented" role="tablist">
            <button
              type="button"
              className={tab === 'edit' ? 'active' : ''}
              onClick={() => setTab('edit')}
              role="tab"
              aria-selected={tab === 'edit'}
            >
              Code
            </button>
            <button
              type="button"
              className={tab === 'preview' ? 'active' : ''}
              onClick={() => setTab('preview')}
              role="tab"
              aria-selected={tab === 'preview'}
            >
              Preview
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button type="button" className="icon-btn sm" onClick={handleCopy} title="Copy">
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
          <button type="button" className="icon-btn sm" onClick={handleDownload} title="Download file">
            <Download size={16} />
          </button>
          <button
            type="button"
            className="icon-btn sm"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button type="button" className="icon-btn sm" onClick={onClose} title="Close Canvas">
            <X size={17} />
          </button>
        </div>
      </div>

      <div className="canvas-body">
        {tab === 'preview' && canHtmlPreview ? (
          <iframe
            className="canvas-preview-frame"
            title="Canvas live preview"
            sandbox="allow-scripts allow-modals"
            srcDoc={srcDoc}
          />
        ) : tab === 'preview' && canMdPreview ? (
          <div
            className="canvas-preview-md md-body"
            dangerouslySetInnerHTML={{ __html: mdHtml }}
          />
        ) : (
          <textarea
            className={`canvas-editor ${doc.mode === 'document' ? 'doc-mode' : ''}`}
            value={doc.content}
            onChange={(e) => onChange({ ...doc, content: e.target.value, updatedAt: Date.now() })}
            spellCheck={doc.mode === 'document'}
            placeholder="Write or paste HTML, code, or Markdown here…"
          />
        )}
      </div>

      <div className="canvas-footer">
        <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5, marginRight: 4 }}>
          <Sparkles size={13} /> Ask MAYA:
        </span>
        {refineButtons.map((rb) => (
          <button
            key={rb.label}
            type="button"
            className="canvas-refine-btn"
            onClick={() => onRefineWithAI(rb.prompt, doc)}
          >
            {rb.label}
          </button>
        ))}
        <span style={{ marginLeft: 'auto', fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          {doc.language} · {doc.content.length} chars
        </span>
      </div>
    </aside>
  );
}
