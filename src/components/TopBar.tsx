import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  ChevronDown,
  Crown,
  Download,
  Lock,
  Menu,
  Moon,
  PanelRight,
  Sun,
  X,
} from 'lucide-react';
import type { Gem, ModelOption, PlanTier } from '../types';

interface TopBarProps {
  models: ModelOption[];
  selectedModel: ModelOption;
  activeGem: Gem | null;
  isLiveMode: boolean;
  plan: PlanTier;
  canvasOpen: boolean;
  effectiveTheme: 'light' | 'dark';
  hasMessages: boolean;
  scrolled: boolean;
  onOpenMobileSidebar: () => void;
  onSelectModel: (id: string) => void;
  onClearGem: () => void;
  onOpenSettingsApi: () => void;
  onOpenUpgrade: () => void;
  onToggleCanvas: () => void;
  onOpenLiveVoice: () => void;
  onToggleTheme: () => void;
  onExportChat: (format: 'md' | 'json' | 'print') => void;
}

export function TopBar({
  models,
  selectedModel,
  activeGem,
  isLiveMode,
  plan,
  canvasOpen,
  effectiveTheme,
  hasMessages,
  scrolled,
  onOpenMobileSidebar,
  onSelectModel,
  onClearGem,
  onOpenSettingsApi,
  onOpenUpgrade,
  onToggleCanvas,
  onOpenLiveVoice,
  onToggleTheme,
  onExportChat,
}: TopBarProps) {
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const modelRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="topbar-left">
        <button
          id="btn-mobile-menu"
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onOpenMobileSidebar}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <div className="model-picker-wrap" ref={modelRef}>
          <button
            id="btn-model-picker"
            type="button"
            className="model-picker-trigger"
            onClick={() => setModelMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={modelMenuOpen}
          >
            <span>{selectedModel.label}</span>
            <span className="model-tier-tag">{selectedModel.tier}</span>
            <ChevronDown size={15} style={{ opacity: 0.65 }} />
          </button>

          {modelMenuOpen && (
            <div className="dropdown-menu" role="menu">
              <div className="dropdown-label">Choose Model</div>
              {models.map((m) => {
                const locked = plan === 'free' && m.tier === 'Pro';
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`dropdown-item ${m.id === selectedModel.id ? 'selected' : ''}`}
                    role="menuitem"
                    onClick={() => {
                      onSelectModel(m.id);
                      setModelMenuOpen(false);
                    }}
                  >
                    <div className="dropdown-item-body">
                      <div className="dropdown-item-title">
                        {m.label}
                        <span className="model-tier-tag">{m.tier}</span>
                        {locked && <Lock size={12} style={{ color: 'var(--amber)' }} />}
                      </div>
                      <div className="dropdown-item-desc">{m.description}</div>
                    </div>
                    {m.id === selectedModel.id && <Check size={16} style={{ marginTop: 2, flexShrink: 0 }} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeGem && (
          <div className="active-gem-chip" title={activeGem.description}>
            <span>{activeGem.icon}</span>
            <span>{activeGem.name}</span>
            <button type="button" onClick={onClearGem} aria-label="Exit Gem">
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      <div className="topbar-right">
        <button
          id="btn-plan-pill"
          type="button"
          className={`topbar-pill-btn ${plan !== 'free' ? 'active' : ''}`}
          onClick={onOpenUpgrade}
          title={
            plan === 'owner'
              ? 'Owner — Free Forever Access'
              : plan === 'lifetime'
                ? 'Lifetime Premium Active'
                : 'Upgrade to Lifetime Premium (₹99 via UPI)'
          }
        >
          <Crown size={14} style={{ color: plan === 'free' ? 'var(--amber)' : undefined }} />
          <span className="topbar-label-hide-mobile">
            {plan === 'owner' ? 'Owner' : plan === 'lifetime' ? 'Pro' : '₹99'}
          </span>
        </button>

        <button
          id="btn-mode-badge"
          type="button"
          className={`mode-badge ${isLiveMode ? 'live' : 'demo'}`}
          onClick={onOpenSettingsApi}
          title={
            isLiveMode
              ? 'Connected to live Gemini API — click to manage'
              : 'Running in Demo Mode — click to add Gemini API key'
          }
        >
          <span className={`sidebar-status-dot ${isLiveMode ? 'live' : 'demo'}`} />
          <span className="topbar-label-hide-mobile">{isLiveMode ? 'Live API' : 'Demo Mode'}</span>
        </button>

        <button
          id="btn-live-voice"
          type="button"
          className="topbar-pill-btn"
          onClick={onOpenLiveVoice}
          title="MAYA Live — Voice conversation"
        >
          <AudioLines size={15} />
          <span className="topbar-label-hide-mobile">Live</span>
        </button>

        <button
          id="btn-canvas-toggle"
          type="button"
          className={`icon-btn sm ${canvasOpen ? 'active' : ''}`}
          onClick={onToggleCanvas}
          title="Toggle Canvas panel"
          aria-label="Toggle Canvas panel"
        >
          <PanelRight size={18} />
        </button>

        {hasMessages && (
          <div className="model-picker-wrap" ref={exportRef}>
            <button
              id="btn-export-menu"
              type="button"
              className="icon-btn sm"
              onClick={() => setExportOpen((v) => !v)}
              title="Export chat"
              aria-label="Export chat"
            >
              <Download size={17} />
            </button>
            {exportOpen && (
              <div className="dropdown-menu align-right" style={{ minWidth: 190 }}>
                <div className="dropdown-label">Export Chat</div>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onExportChat('md');
                    setExportOpen(false);
                  }}
                >
                  <span className="dropdown-item-title">Markdown (.md)</span>
                </button>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onExportChat('json');
                    setExportOpen(false);
                  }}
                >
                  <span className="dropdown-item-title">JSON (.json)</span>
                </button>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onExportChat('print');
                    setExportOpen(false);
                  }}
                >
                  <span className="dropdown-item-title">Print / Save PDF</span>
                </button>
              </div>
            )}
          </div>
        )}

        <button
          id="btn-theme-toggle"
          type="button"
          className="icon-btn sm"
          onClick={onToggleTheme}
          title={`Switch to ${effectiveTheme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label="Toggle color theme"
        >
          {effectiveTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
}
