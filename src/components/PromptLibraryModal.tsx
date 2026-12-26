import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { PROMPT_LIBRARY } from '../data/presets';

interface PromptLibraryModalProps {
  onClose: () => void;
  onUsePrompt: (prompt: string) => void;
}

const CATEGORIES = ['All', 'Code', 'Write', 'Learn', 'Plan', 'Hinglish'] as const;

export function PromptLibraryModal({ onClose, onUsePrompt }: PromptLibraryModalProps) {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>('All');

  const items = cat === 'All' ? PROMPT_LIBRARY : PROMPT_LIBRARY.filter((p) => p.category === cat);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Prompt Library">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <BookOpen size={18} style={{ color: 'var(--text-accent)' }} />
            Prompt Library
          </h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div className="cat-pills">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`cat-pill ${cat === c ? 'active' : ''}`}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="prompt-lib-grid">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="prompt-lib-card"
                onClick={() => {
                  onUsePrompt(item.prompt);
                  onClose();
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="prompt-lib-title">{item.title}</span>
                  <span className="model-tier-tag">{item.category}</span>
                </div>
                <span className="prompt-lib-text">{item.prompt}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
