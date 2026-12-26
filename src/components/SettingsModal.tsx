import { useRef, useState } from 'react';
import {
  Brain,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Keyboard,
  Palette,
  Plus,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { AppSettings, MemoryItem } from '../types';
import { MODEL_OPTIONS } from '../data/presets';
import { testGeminiConnection } from '../services/geminiApi';
import { getAvailableVoices } from '../services/voice';
import { uid } from '../utils/id';

export type SettingsTab = 'api' | 'memory' | 'appearance' | 'voice' | 'data' | 'shortcuts';

interface SettingsModalProps {
  initialTab?: SettingsTab;
  settings: AppSettings;
  memories: MemoryItem[];
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddMemory: (item: MemoryItem) => void;
  onDeleteMemory: (id: string) => void;
  onExportAll: () => void;
  onImportAll: (file: File) => void;
  onClearChats: () => void;
}

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof KeyRound }> = [
  { id: 'api', label: 'API & Models', icon: KeyRound },
  { id: 'memory', label: 'Saved Info', icon: Brain },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'voice', label: 'Voice & Audio', icon: Volume2 },
  { id: 'data', label: 'Data & Backup', icon: Database },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
];

export function SettingsModal({
  initialTab = 'api',
  settings,
  memories,
  onClose,
  onUpdateSettings,
  onAddMemory,
  onDeleteMemory,
  onExportAll,
  onImportAll,
  onClearChats,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [newMemory, setNewMemory] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const voices = getAvailableVoices();

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiConnection(settings);
    setTestResult({ ok: res.ok, message: res.message });
    if (res.ok && res.models && res.models.length > 0) {
      setDiscoveredModels(res.models);
      if (!res.models.includes(settings.defaultModel)) {
        const preferred =
          res.models.find((m) => m === 'gemini-3.6-flash') ??
          res.models.find((m) => m === 'gemini-3.5-flash-lite') ??
          res.models.find((m) => m.includes('flash')) ??
          res.models[0];
        if (preferred) {
          onUpdateSettings({ defaultModel: preferred });
        }
      }
    }
    setTesting(false);
  };

  const handleAddMemory = () => {
    const text = newMemory.trim();
    if (!text) return;
    onAddMemory({ id: uid('mem'), text, createdAt: Date.now() });
    setNewMemory('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="MAYA Settings">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Settings</h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <div className="settings-layout">
          <nav className="settings-tabs" aria-label="Settings sections">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`settings-tab ${tab === id ? 'active' : ''}`}
                onClick={() => setTab(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="settings-content">
            {tab === 'api' && (
              <div>
                <div className={`status-banner ${settings.apiKey.trim() ? 'success' : 'info'}`}>
                  <span>
                    {settings.apiKey.trim()
                      ? 'API key configured — MAYA runs live streaming responses directly against Gemini.'
                      : 'No API key saved yet. MAYA runs in Demo Mode until you enter a Gemini API key (stored only in your browser localStorage).'}
                  </span>
                </div>

                <div className="field">
                  <label htmlFor="settings-api-key">Gemini API Key</label>
                  <div className="input-row">
                    <input
                      id="settings-api-key"
                      className="input"
                      type={showKey ? 'text' : 'password'}
                      placeholder="AIza…"
                      value={settings.apiKey}
                      onChange={(e) => {
                        const sanitized = e.target.value.replace(/^["'`]+|["'`]+$/g, '').replace(/\s+/g, '');
                        onUpdateSettings({ apiKey: sanitized });
                        setTestResult(null);
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary sm"
                      onClick={() => setShowKey((v) => !v)}
                      title={showKey ? 'Hide key' : 'Show key'}
                    >
                      {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <p className="field-hint">
                    Get a free API key from{' '}
                    <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">
                      Google AI Studio
                    </a>
                    . Your key never leaves your browser except in direct requests to the endpoint below.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
                  <button
                    type="button"
                    className="btn btn-primary sm"
                    disabled={!settings.apiKey.trim() || testing}
                    onClick={() => void handleTest()}
                  >
                    {testing ? 'Testing…' : 'Test Connection'}
                  </button>
                  {settings.apiKey && (
                    <button
                      type="button"
                      className="btn btn-secondary sm"
                      onClick={() => {
                        onUpdateSettings({ apiKey: '' });
                        setTestResult(null);
                        setDiscoveredModels([]);
                      }}
                    >
                      Clear Key
                    </button>
                  )}
                </div>

                {testResult && (
                  <div className={`status-banner ${testResult.ok ? 'success' : 'error'}`}>
                    <span>{testResult.message}</span>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="settings-model">Default Model</label>
                  <select
                    id="settings-model"
                    className="select"
                    value={settings.defaultModel}
                    onChange={(e) => onUpdateSettings({ defaultModel: e.target.value })}
                  >
                    {MODEL_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.id})
                      </option>
                    ))}
                    {discoveredModels
                      .filter((id) => !MODEL_OPTIONS.some((m) => m.id === id))
                      .map((id) => (
                        <option key={id} value={id}>
                          {id} (available on your key)
                        </option>
                      ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="settings-base-url">API Base URL (optional proxy)</label>
                  <input
                    id="settings-base-url"
                    className="input"
                    value={settings.baseUrl}
                    onChange={(e) => onUpdateSettings({ baseUrl: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="settings-extra-prompt">Custom Global Instructions</label>
                  <textarea
                    id="settings-extra-prompt"
                    className="textarea"
                    placeholder="e.g., Always explain trade-offs clearly and keep code minimal."
                    value={settings.systemPromptExtra}
                    onChange={(e) => onUpdateSettings({ systemPromptExtra: e.target.value })}
                  />
                </div>
              </div>
            )}

            {tab === 'memory' && (
              <div>
                <p className="field-hint" style={{ marginBottom: 14 }}>
                  Add facts, goals, or preferences you want MAYA to remember across every chat — just like Gemini’s <strong>Saved Info</strong>.
                </p>

                <div className="input-row" style={{ marginBottom: 16 }}>
                  <input
                    className="input"
                    placeholder="e.g., I prefer TypeScript and concise Hinglish explanations."
                    value={newMemory}
                    onChange={(e) => setNewMemory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddMemory();
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary sm"
                    disabled={!newMemory.trim()}
                    onClick={handleAddMemory}
                  >
                    <Plus size={15} /> Add
                  </button>
                </div>

                {memories.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: 13.5, padding: '16px 0' }}>
                    No saved info yet. Add a preference above to personalize MAYA.
                  </div>
                ) : (
                  memories.map((m) => (
                    <div key={m.id} className="memory-item">
                      <span>{m.text}</span>
                      <button
                        type="button"
                        className="icon-btn sm"
                        onClick={() => onDeleteMemory(m.id)}
                        title="Delete saved info"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'appearance' && (
              <div>
                <div className="field">
                  <label htmlFor="settings-theme">Theme</label>
                  <select
                    id="settings-theme"
                    className="select"
                    value={settings.theme}
                    onChange={(e) => onUpdateSettings({ theme: e.target.value as AppSettings['theme'] })}
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="system">System default</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="settings-font">Text Size</label>
                  <select
                    id="settings-font"
                    className="select"
                    value={settings.fontSize}
                    onChange={(e) => onUpdateSettings({ fontSize: e.target.value as AppSettings['fontSize'] })}
                  >
                    <option value="sm">Small</option>
                    <option value="md">Default</option>
                    <option value="lg">Large</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="settings-lang">Response Language Preference</label>
                  <select
                    id="settings-lang"
                    className="select"
                    value={settings.language}
                    onChange={(e) => onUpdateSettings({ language: e.target.value as AppSettings['language'] })}
                  >
                    <option value="hinglish">Auto (Hinglish & English)</option>
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                  </select>
                </div>
              </div>
            )}

            {tab === 'voice' && (
              <div>
                <div className="field">
                  <label htmlFor="settings-voice-lang">Speech Input & Live Voice Language</label>
                  <select
                    id="settings-voice-lang"
                    className="select"
                    value={settings.voiceLang}
                    onChange={(e) => onUpdateSettings({ voiceLang: e.target.value })}
                  >
                    <option value="hi-IN">Hindi / Hinglish (hi-IN)</option>
                    <option value="en-IN">English — India (en-IN)</option>
                    <option value="en-US">English — US (en-US)</option>
                    <option value="en-GB">English — UK (en-GB)</option>
                    <option value="bn-IN">Bengali (bn-IN)</option>
                    <option value="ur-IN">Urdu (ur-IN)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="settings-tts-rate">Read Aloud Speed: {settings.ttsRate.toFixed(1)}x</label>
                  <input
                    id="settings-tts-rate"
                    type="range"
                    min="0.7"
                    max="1.6"
                    step="0.1"
                    value={settings.ttsRate}
                    onChange={(e) => onUpdateSettings({ ttsRate: Number(e.target.value) })}
                  />
                </div>

                {voices.length > 0 && (
                  <div className="field">
                    <label htmlFor="settings-tts-voice">Preferred Read Aloud Voice</label>
                    <select
                      id="settings-tts-voice"
                      className="select"
                      value={settings.ttsVoice}
                      onChange={(e) => onUpdateSettings({ ttsVoice: e.target.value })}
                    >
                      <option value="">Automatic</option>
                      {voices.slice(0, 40).map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {tab === 'data' && (
              <div>
                <p className="field-hint" style={{ marginBottom: 16 }}>
                  All chats, custom Gems, Saved Info, and generated previews are stored locally in your browser.
                  Exported backups omit your API key for safety.
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 22 }}>
                  <button type="button" className="btn btn-secondary" onClick={onExportAll}>
                    <Download size={15} /> Export All Data (.json)
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => importRef.current?.click()}>
                    <Upload size={15} /> Import Backup
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportAll(f);
                      e.target.value = '';
                    }}
                  />
                </div>

                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 18 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Danger Zone</div>
                  <p className="field-hint" style={{ marginBottom: 12 }}>
                    Permanently delete all chat conversations from local storage.
                  </p>
                  <button type="button" className="btn btn-danger" onClick={onClearChats}>
                    <Trash2 size={15} /> Clear All Chats
                  </button>
                </div>
              </div>
            )}

            {tab === 'shortcuts' && (
              <div>
                <div className="shortcut-row">
                  <span>Send message</span>
                  <kbd className="kbd">Enter</kbd>
                </div>
                <div className="shortcut-row">
                  <span>New line in composer</span>
                  <kbd className="kbd">Shift + Enter</kbd>
                </div>
                <div className="shortcut-row">
                  <span>Search conversations</span>
                  <kbd className="kbd">Ctrl + K</kbd>
                </div>
                <div className="shortcut-row">
                  <span>New chat</span>
                  <kbd className="kbd">Alt + N</kbd>
                </div>
                <div className="shortcut-row">
                  <span>Slash commands</span>
                  <kbd className="kbd">/</kbd>
                </div>
                <div className="shortcut-row">
                  <span>Close modal / Stop streaming</span>
                  <kbd className="kbd">Escape</kbd>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
