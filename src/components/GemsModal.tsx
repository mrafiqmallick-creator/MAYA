import { useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { Gem } from '../types';
import { uid } from '../utils/id';

interface GemsModalProps {
  builtInGems: Gem[];
  customGems: Gem[];
  activeGemId: string | null;
  onClose: () => void;
  onSelectGem: (gem: Gem) => void;
  onSaveCustomGem: (gem: Gem) => void;
  onDeleteCustomGem: (id: string) => void;
}

const EMOJI_CHOICES = ['✨', '🤖', '🧠', '💻', '🇮🇳', '✍️', '📚', '📊', '🎯', '🚀', '🎨', '🔬'];

export function GemsModal({
  builtInGems,
  customGems,
  activeGemId,
  onClose,
  onSelectGem,
  onSaveCustomGem,
  onDeleteCustomGem,
}: GemsModalProps) {
  const [editing, setEditing] = useState<Gem | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('✨');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [starters, setStarters] = useState('');

  const openCreate = () => {
    setEditing({
      id: uid('gem'),
      name: '',
      icon: '✨',
      description: '',
      systemPrompt: '',
      starterPrompts: [],
    });
    setName('');
    setIcon('✨');
    setDescription('');
    setSystemPrompt('');
    setStarters('');
  };

  const openEdit = (gem: Gem) => {
    setEditing(gem);
    setName(gem.name);
    setIcon(gem.icon);
    setDescription(gem.description);
    setSystemPrompt(gem.systemPrompt);
    setStarters(gem.starterPrompts.join('\n'));
  };

  const handleSave = () => {
    if (!editing || !name.trim() || !systemPrompt.trim()) return;
    const starterPrompts = starters
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);

    onSaveCustomGem({
      ...editing,
      name: name.trim(),
      icon: icon || '✨',
      description: description.trim() || 'Custom AI assistant',
      systemPrompt: systemPrompt.trim(),
      starterPrompts:
        starterPrompts.length > 0 ? starterPrompts : [`Help me get started with ${name.trim()}`],
    });
    setEditing(null);
  };

  const allGems = [...customGems, ...builtInGems];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Gems manager">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <Sparkles size={19} style={{ color: 'var(--text-accent)' }} />
            {editing ? (customGems.some((g) => g.id === editing.id) ? 'Edit Gem' : 'Create new Gem') : 'Gems — Custom Assistants'}
          </h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {!editing && (
              <button type="button" className="btn btn-primary sm" onClick={openCreate}>
                <Plus size={15} /> New Gem
              </button>
            )}
            <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {editing ? (
            <div>
              <div className="field">
                <label>Icon</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className="gem-icon"
                      style={{
                        borderColor: icon === em ? 'var(--accent)' : 'var(--border)',
                        background: icon === em ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      }}
                      onClick={() => setIcon(em)}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="gem-name">Name</label>
                <input
                  id="gem-name"
                  className="input"
                  placeholder="e.g., Fitness Coach, SQL Expert, YouTube Scriptwriter"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="gem-desc">Short description</label>
                <input
                  id="gem-desc"
                  className="input"
                  placeholder="What does this Gem help you accomplish?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="gem-prompt">System instructions</label>
                <textarea
                  id="gem-prompt"
                  className="textarea"
                  style={{ minHeight: 130 }}
                  placeholder="Define the role, tone, formatting rules, and expertise for this Gem…"
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="gem-starters">Starter prompts (one per line, optional)</label>
                <textarea
                  id="gem-starters"
                  className="textarea"
                  style={{ minHeight: 80 }}
                  placeholder="Give me a beginner 30-day plan&#10;Review my draft below"
                  value={starters}
                  onChange={(e) => setStarters(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="gems-grid">
              {allGems.map((gem) => {
                const isActive = gem.id === activeGemId;
                return (
                  <div key={gem.id} className="gem-card">
                    <div className="gem-card-head">
                      <span className="gem-icon">{gem.icon}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="gem-card-title">{gem.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {gem.isBuiltIn ? 'Built-in Gem' : 'Custom Gem'}
                        </div>
                      </div>
                    </div>
                    <p className="gem-card-desc">{gem.description}</p>
                    <div className="gem-card-foot">
                      <button
                        type="button"
                        className={`btn sm ${isActive ? 'btn-secondary' : 'btn-primary'}`}
                        onClick={() => {
                          onSelectGem(gem);
                          onClose();
                        }}
                      >
                        {isActive ? 'Active' : 'Use Gem'}
                      </button>
                      {!gem.isBuiltIn && (
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="icon-btn sm"
                            title="Edit Gem"
                            onClick={() => openEdit(gem)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn sm"
                            title="Delete Gem"
                            onClick={() => onDeleteCustomGem(gem.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {editing && (
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!name.trim() || !systemPrompt.trim()}
              onClick={handleSave}
            >
              Save Gem
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
