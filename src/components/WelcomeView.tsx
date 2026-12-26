import { ArrowUpRight, AudioLines, Bot, Code2, Image as ImageIcon, Search, Sparkles } from 'lucide-react';
import type { Gem } from '../types';
import { WELCOME_STARTERS } from '../data/presets';
import { MayaLogo } from './Icons';

interface WelcomeViewProps {
  activeGem: Gem | null;
  onSelectPrompt: (prompt: string) => void;
  onOpenCanvas: () => void;
  onOpenAgent: () => void;
  onOpenStudio: () => void;
  onOpenLiveVoice: () => void;
  onOpenGems: () => void;
}

export function WelcomeView({
  activeGem,
  onSelectPrompt,
  onOpenCanvas,
  onOpenAgent,
  onOpenStudio,
  onOpenLiveVoice,
  onOpenGems,
}: WelcomeViewProps) {
  const starters = activeGem
    ? activeGem.starterPrompts.map((p) => ({ title: p, category: activeGem.name, prompt: p }))
    : WELCOME_STARTERS;

  return (
    <section className="welcome-view" aria-label="Welcome to MAYA">
      <div className="welcome-heading-group">
        <div className="welcome-mark">
          {activeGem ? (
            <span style={{ fontSize: 24 }}>{activeGem.icon}</span>
          ) : (
            <MayaLogo size={26} />
          )}
        </div>
        <h1 className="welcome-title">
          {activeGem ? activeGem.name : 'Hello, how can I help you today?'}
        </h1>
        <p className="welcome-subtitle">
          {activeGem
            ? activeGem.description
            : 'Ask anything in English, Hinglish, or Hindi — code, research, write, or speak live.'}
        </p>
      </div>

      <div className="welcome-starters">
        {starters.map((item) => (
          <button
            key={item.title}
            type="button"
            className="starter-card"
            onClick={() => onSelectPrompt(item.prompt)}
          >
            <span className="starter-card-text">{item.prompt}</span>
            <span className="starter-card-meta">
              <span>{item.category}</span>
              <ArrowUpRight size={15} />
            </span>
          </button>
        ))}
      </div>

      <div className="welcome-quick-actions">
        <button type="button" className="quick-chip" onClick={onOpenAgent}>
          <Bot size={15} />
          <span>AI Agent (Pro)</span>
        </button>
        <button type="button" className="quick-chip" onClick={onOpenCanvas}>
          <Code2 size={15} />
          <span>Open Canvas</span>
        </button>
        <button type="button" className="quick-chip" onClick={() => onSelectPrompt('/research ')}>
          <Search size={15} />
          <span>Deep Research</span>
        </button>
        <button type="button" className="quick-chip" onClick={onOpenStudio}>
          <ImageIcon size={15} />
          <span>Image Studio</span>
        </button>
        <button type="button" className="quick-chip" onClick={onOpenLiveVoice}>
          <AudioLines size={15} />
          <span>MAYA Live</span>
        </button>
        <button type="button" className="quick-chip" onClick={onOpenGems}>
          <Sparkles size={15} />
          <span>Explore Gems</span>
        </button>
      </div>
    </section>
  );
}
