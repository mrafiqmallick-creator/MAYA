import { useMemo, useState } from 'react';
import { MessageSquare, Search, X } from 'lucide-react';
import type { ChatSession } from '../types';

interface SearchModalProps {
  chats: ChatSession[];
  onClose: () => void;
  onSelectChat: (id: string) => void;
}

export function SearchModal({ chats, onClose, onSelectChat }: SearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) {
      return sorted.slice(0, 12).map((chat) => ({
        chat,
        snippet: chat.messages[chat.messages.length - 1]?.content.slice(0, 100) || 'Empty chat',
      }));
    }
    const matches: Array<{ chat: ChatSession; snippet: string }> = [];
    for (const chat of sorted) {
      if (chat.title.toLowerCase().includes(q)) {
        matches.push({
          chat,
          snippet: chat.messages[chat.messages.length - 1]?.content.slice(0, 100) || 'Title match',
        });
        continue;
      }
      const hitMsg = chat.messages.find((m) => m.content.toLowerCase().includes(q));
      if (hitMsg) {
        const idx = hitMsg.content.toLowerCase().indexOf(q);
        const start = Math.max(0, idx - 32);
        matches.push({
          chat,
          snippet: `${start > 0 ? '…' : ''}${hitMsg.content.slice(start, start + 110)}`,
        });
      }
    }
    return matches;
  }, [chats, query]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search chats">
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxHeight: 540 }}>
        <div className="search-input-bar">
          <Search size={18} style={{ color: 'var(--text-muted)' }} />
          <input
            autoFocus
            placeholder="Search conversations and messages…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results[0]) {
                onSelectChat(results[0].chat.id);
                onClose();
              }
            }}
          />
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close search">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body" style={{ padding: 10 }}>
          {results.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
              No matching conversations found.
            </div>
          ) : (
            results.map(({ chat, snippet }) => (
              <button
                key={chat.id}
                type="button"
                className="search-result"
                onClick={() => {
                  onSelectChat(chat.id);
                  onClose();
                }}
              >
                <span className="search-result-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <MessageSquare size={14} style={{ color: 'var(--text-muted)' }} />
                  {chat.title}
                </span>
                <span className="search-result-snippet">{snippet}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
