import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';
import katex from 'katex';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
    });
  } catch {
    return escapeHtml(expr);
  }
}

/**
 * Protect fenced code blocks and inline code, then render KaTeX math blocks
 * ($$...$$, \[...\]) and inline math ($...$, \(...\)) as HTML placeholders.
 */
function preprocessMath(markdown: string): { text: string; mathMap: Map<string, string> } {
  const mathMap = new Map<string, string>();
  let idx = 0;
  const stash = (html: string) => {
    const key = `%%MAYA_MATH_${idx++}%%`;
    mathMap.set(key, html);
    return key;
  };

  // Split by fenced code blocks and inline code spans so we don't touch code
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  const processed = segments.map((seg, i) => {
    if (i % 2 === 1) return seg; // inside code

    let out = seg;
    // Display math: $$...$$
    out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => stash(renderLatex(expr, true)));
    // Display math: \[...\]
    out = out.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr: string) => stash(renderLatex(expr, true)));
    // Inline math: \(...\)
    out = out.replace(/\\\((.+?)\\\)/g, (_, expr: string) => stash(renderLatex(expr, false)));
    // Inline math: $...$ (avoid matching currency like $100 and $200 on wide spans)
    out = out.replace(/(?<!\\)\$(?!\s)([^$\n]{1,120}?)(?<!\s)\$/g, (full, expr: string) => {
      if (/^\d+(?:[.,]\d+)?$/.test(expr.trim())) return full;
      return stash(renderLatex(expr, false));
    });
    return out;
  });

  return { text: processed.join(''), mathMap };
}

const markedInstance = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    code({ text, lang }: { text: string; lang?: string }) {
      const cleanLang = (lang || 'text').trim().split(/\s+/)[0].toLowerCase();
      let highlighted: string;
      try {
        if (cleanLang && hljs.getLanguage(cleanLang)) {
          highlighted = hljs.highlight(text, { language: cleanLang }).value;
        } else {
          highlighted = escapeHtml(text);
        }
      } catch {
        highlighted = escapeHtml(text);
      }

      const encoded = encodeURIComponent(text);
      const safeLang = escapeHtml(cleanLang || 'text');
      const canPreview = ['html', 'svg', 'xml'].includes(cleanLang);

      return `<div class="code-block" data-lang="${safeLang}">
  <div class="code-block-header">
    <span class="code-block-lang">${safeLang}</span>
    <div class="code-block-actions">
      <button type="button" class="code-action-btn" data-action="canvas" data-lang="${safeLang}" data-code="${encoded}">${canPreview ? 'Preview' : 'Canvas'}</button>
      <button type="button" class="code-action-btn" data-action="copy" data-code="${encoded}">Copy</button>
    </div>
  </div>
  <pre><code class="hljs language-${safeLang}">${highlighted}</code></pre>
</div>`;
    },
    table(token) {
      const headerCells = token.header
        .map((cell) => `<th>${this.parser.parseInline(cell.tokens)}</th>`)
        .join('');
      const bodyRows = token.rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`,
        )
        .join('');
      return `<div class="md-table-wrap"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
    },
    link({ href, title, tokens }) {
      const label = this.parser.parseInline(tokens);
      const safeHref = href ? escapeHtml(href) : '#';
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer"${titleAttr}>${label}</a>`;
    },
  },
});

export function renderMarkdownToHtml(markdown: string): string {
  if (!markdown) return '';
  const { text, mathMap } = preprocessMath(markdown);
  const rawHtml = markedInstance.parse(text) as string;
  let restored = rawHtml;
  mathMap.forEach((html, key) => {
    restored = restored.replace(key, () => html);
  });

  return DOMPurify.sanitize(restored, {
    ADD_ATTR: ['target', 'rel', 'data-action', 'data-code', 'data-lang', 'aria-hidden'],
    ADD_TAGS: ['math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mspace', 'mtext', 'annotation', 'mtable', 'mtr', 'mtd'],
  });
}

export function extractFirstCodeBlock(markdown: string): { language: string; code: string } | null {
  const match = /```([\w+-]*)\n([\s\S]*?)```/.exec(markdown);
  if (!match) return null;
  return {
    language: (match[1] || 'text').toLowerCase(),
    code: match[2].trimEnd(),
  };
}
