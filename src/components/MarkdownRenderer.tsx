import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdownToHtml } from '../utils/markdown';

interface MarkdownRendererProps {
  content: string;
  onCopyCode: (code: string) => void;
  onOpenInCanvas: (code: string, lang: string) => void;
}

export function MarkdownRenderer({ content, onCopyCode, onOpenInCanvas }: MarkdownRendererProps) {
  const ref = useRef<HTMLDivElement>(null);

  const html = useMemo(() => renderMarkdownToHtml(content), [content]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button[data-action]') as HTMLButtonElement | null;
      if (!btn) return;
      const action = btn.dataset.action;
      const encoded = btn.dataset.code || '';
      const lang = btn.dataset.lang || 'text';
      let code = '';
      try {
        code = decodeURIComponent(encoded);
      } catch {
        code = encoded;
      }

      if (action === 'copy') {
        onCopyCode(code);
        const prev = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(() => {
          btn.textContent = prev || 'Copy';
        }, 1400);
      } else if (action === 'canvas') {
        onOpenInCanvas(code, lang);
      }
    };

    el.addEventListener('click', handleClick);
    return () => el.removeEventListener('click', handleClick);
  }, [onCopyCode, onOpenInCanvas]);

  return (
    <div
      ref={ref}
      className="md-body"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
