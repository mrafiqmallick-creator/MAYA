import { useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  Lock,
  MessageSquarePlus,
  Play,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AgentRun,
  AgentStep,
  AppSettings,
  Gem,
  MemoryItem,
  ModelOption,
} from '../types';
import {
  AGENT_GOAL_PRESETS,
  ASSISTANT_TEMPLATES,
  buildAgentPlan,
  runAgentStep,
  type AssistantTemplate,
} from '../services/agentEngine';
import { MarkdownRenderer } from './MarkdownRenderer';
import { uid } from '../utils/id';

interface AgentStudioModalProps {
  initialMode?: 'assistant' | 'agent';
  isPremium: boolean;
  runs: AgentRun[];
  settings: AppSettings;
  model: ModelOption;
  gem: Gem | null;
  memories: MemoryItem[];
  onClose: () => void;
  onSaveRun: (run: AgentRun) => void;
  onDeleteRun: (id: string) => void;
  onOpenUpgrade: (reason: string) => void;
  onSendAssistantPrompt: (prompt: string) => void;
  onSendReportToChat: (title: string, markdown: string) => void;
  onOpenInCanvas: (code: string, lang: string, title?: string) => void;
  onNotify: (msg: string) => void;
}

export function AgentStudioModal({
  initialMode = 'agent',
  isPremium,
  runs,
  settings,
  model,
  gem,
  memories,
  onClose,
  onSaveRun,
  onDeleteRun,
  onOpenUpgrade,
  onSendAssistantPrompt,
  onSendReportToChat,
  onOpenInCanvas,
  onNotify,
}: AgentStudioModalProps) {
  const [mode, setMode] = useState<'assistant' | 'agent'>(initialMode);
  const [selectedTemplate, setSelectedTemplate] = useState<AssistantTemplate>(ASSISTANT_TEMPLATES[0]);
  const [assistantInput, setAssistantInput] = useState('');

  const [goalInput, setGoalInput] = useState('');
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleRunAssistant = () => {
    if (!isPremium) {
      onClose();
      onOpenUpgrade('AI Assistant Pro workflows are included in Lifetime Premium (₹99 one-time via UPI).');
      return;
    }
    const text = assistantInput.trim();
    if (!text) return;
    const composed = `[${selectedTemplate.label}] ${selectedTemplate.systemGoal}\n\nRequest:\n${text}`;
    onSendAssistantPrompt(composed);
    onClose();
  };

  const handleStartAgent = async (presetGoal?: string) => {
    if (!isPremium) {
      onClose();
      onOpenUpgrade('Autonomous AI Agent (multi-step Goal Planner & Executor) is included in Lifetime Premium (₹99 one-time via UPI).');
      return;
    }
    const goal = (presetGoal ?? goalInput).trim();
    if (!goal) return;
    setGoalInput(goal);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const steps: AgentStep[] = buildAgentPlan(goal);
    const run: AgentRun = {
      id: uid('run'),
      mode: 'agent',
      goal,
      steps,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setActiveRun(run);
    setRunning(true);

    let prevContext = '';
    const updatedSteps = [...steps];

    for (let i = 0; i < updatedSteps.length; i++) {
      if (controller.signal.aborted) break;
      updatedSteps[i] = { ...updatedSteps[i], status: 'running', output: '' };
      setActiveRun({ ...run, steps: [...updatedSteps], updatedAt: Date.now() });

      const res = await runAgentStep({
        goal,
        step: updatedSteps[i],
        stepIndex: i,
        previousOutputs: prevContext,
        settings,
        model,
        gem,
        memories,
        signal: controller.signal,
        onChunk: (partial) => {
          updatedSteps[i] = { ...updatedSteps[i], output: partial };
          setActiveRun({ ...run, steps: [...updatedSteps], updatedAt: Date.now() });
        },
      });

      if (!res.ok) {
        updatedSteps[i] = {
          ...updatedSteps[i],
          status: 'error',
          output: res.error,
        };
        setActiveRun({ ...run, steps: [...updatedSteps], updatedAt: Date.now() });
        break;
      }

      updatedSteps[i] = { ...updatedSteps[i], status: 'done', output: res.text };
      prevContext += `\n\n## ${updatedSteps[i].title}\n${res.text}`;
      setActiveRun({ ...run, steps: [...updatedSteps], updatedAt: Date.now() });
    }

    const finished: AgentRun = { ...run, steps: [...updatedSteps], updatedAt: Date.now() };
    setRunning(false);
    abortRef.current = null;
    onSaveRun(finished);
    onNotify('AI Agent run completed');
  };

  const handleStopAgent = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  };

  const buildFullReport = (run: AgentRun): string =>
    [
      `# AI Agent Report: ${run.goal}`,
      '',
      ...run.steps.map((s) => `## ${s.title}\n\n${s.output || '_Pending_'}\n`),
    ].join('\n');

  return (
    <div className="modal-backdrop" onClick={() => { handleStopAgent(); onClose(); }} role="dialog" aria-modal="true" aria-label="AI Assistant & Agent Studio">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <Bot size={19} style={{ color: 'var(--accent)' }} />
            AI Assistant &amp; Agent Studio
            <span className={`plan-pill ${isPremium ? 'lifetime' : 'pending'}`}>
              {isPremium ? 'Premium Unlocked' : '₹99 Lifetime'}
            </span>
          </h2>
          <button
            type="button"
            className="icon-btn sm"
            onClick={() => {
              handleStopAgent();
              onClose();
            }}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {!isPremium && (
            <div className="status-banner warn" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Lock size={15} />
                <strong>Premium Feature:</strong> Unlock AI Assistant Pro &amp; Autonomous AI Agent for ₹99 one-time lifetime (or free for Owner).
              </span>
              <button
                type="button"
                className="btn btn-primary sm"
                onClick={() => {
                  onClose();
                  onOpenUpgrade('Unlock AI Assistant & Autonomous AI Agent with Lifetime Premium (₹99 one-time via UPI).');
                }}
              >
                <Crown size={14} /> Unlock ₹99
              </button>
            </div>
          )}

          <div className="auth-tabs" role="tablist" style={{ marginBottom: 16 }}>
            <button
              id="agent-tab-agent"
              type="button"
              className={mode === 'agent' ? 'active' : ''}
              onClick={() => setMode('agent')}
              role="tab"
              aria-selected={mode === 'agent'}
            >
              Autonomous AI Agent
            </button>
            <button
              id="agent-tab-assistant"
              type="button"
              className={mode === 'assistant' ? 'active' : ''}
              onClick={() => setMode('assistant')}
              role="tab"
              aria-selected={mode === 'assistant'}
            >
              AI Assistant Pro
            </button>
          </div>

          {mode === 'assistant' ? (
            <div>
              <div className="assistant-grid">
                {ASSISTANT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`assistant-card ${selectedTemplate.id === tpl.id ? 'selected' : ''}`}
                    onClick={() => setSelectedTemplate(tpl)}
                  >
                    <span style={{ fontSize: 20 }}>{tpl.icon}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{tpl.label}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{tpl.description}</div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="field" style={{ marginTop: 14 }}>
                <label htmlFor="assistant-task-input">{selectedTemplate.label} — Your Request</label>
                <textarea
                  id="assistant-task-input"
                  className="textarea"
                  placeholder={selectedTemplate.placeholder}
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                />
              </div>

              <button
                id="btn-run-assistant"
                type="button"
                className="btn btn-primary"
                disabled={isPremium && !assistantInput.trim()}
                onClick={handleRunAssistant}
              >
                {isPremium ? <Sparkles size={15} /> : <Lock size={15} />}
                {isPremium ? 'Run in Chat' : 'Unlock Assistant (₹99 Lifetime)'}
              </button>
            </div>
          ) : (
            <div>
              <div className="field">
                <label htmlFor="agent-goal-input">Give your AI Agent a goal</label>
                <div className="input-row">
                  <input
                    id="agent-goal-input"
                    className="input"
                    placeholder="e.g., Launch a clean portfolio website in 7 days"
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !running) void handleStartAgent();
                    }}
                  />
                  {running ? (
                    <button type="button" className="btn btn-danger" onClick={handleStopAgent}>
                      <Square size={14} fill="currentColor" /> Stop
                    </button>
                  ) : (
                    <button
                      id="btn-start-agent"
                      type="button"
                      className="btn btn-primary"
                      disabled={isPremium && !goalInput.trim()}
                      onClick={() => void handleStartAgent()}
                    >
                      {isPremium ? <Play size={14} /> : <Lock size={14} />}
                      {isPremium ? 'Run Agent' : 'Unlock ₹99'}
                    </button>
                  )}
                </div>
              </div>

              {!activeRun && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                  {AGENT_GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="followup-chip"
                      onClick={() => setGoalInput(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              )}

              {activeRun && (
                <div className="agent-run-box">
                  <div className="agent-run-head">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14.5 }}>{activeRun.goal}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {activeRun.steps.filter((s) => s.status === 'done').length} / {activeRun.steps.length} steps completed
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary sm"
                        onClick={() => {
                          void navigator.clipboard.writeText(buildFullReport(activeRun));
                          onNotify('Agent report copied');
                        }}
                      >
                        <Copy size={13} /> Copy
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary sm"
                        onClick={() => {
                          onSendReportToChat(activeRun.goal, buildFullReport(activeRun));
                          onClose();
                        }}
                      >
                        <MessageSquarePlus size={13} /> Save to Chat
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary sm"
                        onClick={() => {
                          onOpenInCanvas(buildFullReport(activeRun), 'markdown', `Agent · ${activeRun.goal.slice(0, 28)}`);
                          onClose();
                        }}
                      >
                        Canvas
                      </button>
                    </div>
                  </div>

                  <div className="agent-steps">
                    {activeRun.steps.map((st) => (
                      <div key={st.id} className={`agent-step ${st.status}`}>
                        <div className="agent-step-head">
                          {st.status === 'running' ? (
                            <Loader2 size={15} className="spin" style={{ color: 'var(--accent)' }} />
                          ) : st.status === 'done' ? (
                            <CheckCircle2 size={15} style={{ color: 'var(--success)' }} />
                          ) : (
                            <span className="agent-step-dot" />
                          )}
                          <strong>{st.title}</strong>
                        </div>
                        {st.output && (
                          <div className="agent-step-body">
                            <MarkdownRenderer
                              content={st.output}
                              onCopyCode={(code) => {
                                void navigator.clipboard.writeText(code);
                                onNotify('Code copied');
                              }}
                              onOpenInCanvas={(code, lang) => {
                                onOpenInCanvas(code, lang);
                                onClose();
                              }}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {runs.length > 0 && !running && (
                <div style={{ marginTop: 18 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
                    Recent Agent Runs
                  </div>
                  {runs.slice(0, 5).map((r) => (
                    <div key={r.id} className="memory-item" style={{ alignItems: 'center' }}>
                      <button
                        type="button"
                        style={{ textAlign: 'left', flex: 1, minWidth: 0 }}
                        onClick={() => setActiveRun(r)}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.goal}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {r.steps.length} steps · {new Date(r.createdAt).toLocaleString()}
                        </div>
                      </button>
                      <button type="button" className="icon-btn sm" onClick={() => onDeleteRun(r.id)} title="Delete run">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
