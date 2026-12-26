import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type {
  AgentRun,
  AppSettings,
  Attachment,
  AuthUserRecord,
  BillingState,
  CanvasDocument,
  ChatSession,
  Citation,
  ComposerTools,
  ExportBundle,
  Gem,
  GeneratedImageItem,
  MemoryItem,
  Message,
  MessageVariant,
  UserAccount,
} from './types';
import { BUILT_IN_GEMS, MODEL_OPTIONS } from './data/presets';
import { BILLING_CONFIG, isOwnerEmail, normalizeEmail } from './config/billing';
import {
  computePlanTier,
  createOrderRef,
  createPaymentRequest,
  hasActiveLifetimeForEmail,
  hasPendingRequestForEmail,
  loadBillingState,
  normalizeUsage,
  saveBillingState,
} from './services/billing';
import { loadAgentRuns, saveAgentRuns } from './services/agentEngine';
import {
  buildExportBundle,
  clearAllStoredChats,
  loadChats,
  loadCustomGems,
  loadImages,
  loadMemories,
  loadSettings,
  saveChats,
  saveCustomGems,
  saveImages,
  saveMemories,
  saveSettings,
} from './services/storage';
import { streamGeminiResponse } from './services/geminiApi';
import { streamDemoResponse } from './services/demoEngine';
import { speakText, stopSpeaking } from './services/voice';
import { fileToAttachment, triggerDownload } from './utils/files';
import { deriveChatTitle, uid } from './utils/id';
import { extractFirstCodeBlock } from './utils/markdown';

import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { WelcomeView } from './components/WelcomeView';
import { MessageItem } from './components/MessageItem';
import { Composer } from './components/Composer';
import { CanvasPanel } from './components/CanvasPanel';
import { GemsModal } from './components/GemsModal';
import { ImageStudioModal } from './components/ImageStudioModal';
import { LiveVoiceOverlay } from './components/LiveVoiceOverlay';
import { CameraModal } from './components/CameraModal';
import { PromptLibraryModal } from './components/PromptLibraryModal';
import { SearchModal } from './components/SearchModal';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { UpgradeModal } from './components/UpgradeModal';
import { OwnerApprovalModal } from './components/OwnerApprovalModal';
import { AuthModal, type AuthTab } from './components/AuthModal';
import { AgentStudioModal } from './components/AgentStudioModal';
import { ToastContainer } from './components/Toast';

const DEFAULT_CANVAS: CanvasDocument = {
  title: 'Untitled Canvas',
  language: 'html',
  mode: 'code',
  content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MAYA Canvas</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f0f4f9; color: #1f1f1f; }
    .box { background: #fff; padding: 32px 36px; border-radius: 20px; box-shadow: 0 10px 28px rgba(0,0,0,.08); max-width: 420px; text-align: center; }
    h1 { margin: 0 0 10px; font-size: 22px; }
    p { margin: 0; color: #5f6368; line-height: 1.55; }
  </style>
</head>
<body>
  <div class="box">
    <h1>Welcome to MAYA Canvas</h1>
    <p>Ask MAYA to build an interactive app, webpage, SVG, or document — or click <strong>Code</strong> to edit directly and preview live.</p>
  </div>
</body>
</html>`,
  updatedAt: Date.now(),
};

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [chats, setChats] = useState<ChatSession[]>(() => loadChats());
  const [customGems, setCustomGems] = useState<Gem[]>(() => loadCustomGems());
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadMemories());
  const [images, setImages] = useState<GeneratedImageItem[]>(() => loadImages());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [billing, setBilling] = useState<BillingState>(() => loadBillingState());
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>(() => loadAgentRuns());

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>(settings.defaultModel || MODEL_OPTIONS[0].id);
  const [activeGemId, setActiveGemId] = useState<string | null>(null);

  const [composerValue, setComposerValue] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [tools, setTools] = useState<ComposerTools>({
    thinking: true,
    webSearch: false,
    deepResearch: false,
    canvasMode: false,
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [canvasOpen, setCanvasOpen] = useState(false);
  const [canvasDoc, setCanvasDoc] = useState<CanvasDocument>(DEFAULT_CANVAS);

  const [showGems, setShowGems] = useState(false);
  const [showAgent, setShowAgent] = useState(false);
  const [showStudio, setShowStudio] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showLive, setShowLive] = useState(false);
  const [authState, setAuthState] = useState<{ open: boolean; tab: AuthTab }>({
    open: false,
    tab: 'login',
  });
  const [upgradeState, setUpgradeState] = useState<{ open: boolean; reason: string | null }>({
    open: false,
    reason: null,
  });
  const [showOwnerPanel, setShowOwnerPanel] = useState(false);
  const [settingsState, setSettingsState] = useState<{ open: boolean; tab: SettingsTab }>({
    open: false,
    tab: 'api',
  });
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: string; text: string }>>([]);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);

  const notify = useCallback((text: string) => {
    const id = uid('t');
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  // Persist state
  useEffect(() => { saveChats(chats); }, [chats]);
  useEffect(() => { saveCustomGems(customGems); }, [customGems]);
  useEffect(() => { saveMemories(memories); }, [memories]);
  useEffect(() => { saveImages(images); }, [images]);
  useEffect(() => { saveSettings(settings); }, [settings]);
  useEffect(() => { saveBillingState(billing); }, [billing]);
  useEffect(() => { saveAgentRuns(agentRuns); }, [agentRuns]);

  const plan = useMemo(() => computePlanTier(billing), [billing]);
  const isOwner = isOwnerEmail(billing.account?.email);
  const isPremium = plan === 'lifetime' || plan === 'owner';
  const todayUsage = useMemo(() => normalizeUsage(billing.usage), [billing.usage]);
  const pendingApprovalCount = useMemo(
    () => billing.requests.filter((r) => r.status === 'pending').length,
    [billing.requests],
  );

  const openUpgrade = useCallback((reason: string | null = null) => {
    setUpgradeState({ open: true, reason });
  }, []);

  // Apply theme & font size
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const listener = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const effectiveTheme = settings.theme === 'system' ? systemTheme : settings.theme;
  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme;
    document.documentElement.dataset.fontSize = settings.fontSize;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', effectiveTheme === 'dark' ? '#131314' : '#f0f4f9');
  }, [effectiveTheme, settings.fontSize]);

  const allGems = useMemo(() => [...customGems, ...BUILT_IN_GEMS], [customGems]);
  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId],
  );
  const activeGem = useMemo(() => {
    const gid = activeChat ? activeChat.gemId : activeGemId;
    return gid ? allGems.find((g) => g.id === gid) ?? null : null;
  }, [activeChat, activeGemId, allGems]);
  const selectedModel = useMemo(() => {
    const known = MODEL_OPTIONS.find((m) => m.id === selectedModelId);
    if (known) return known;
    return {
      id: selectedModelId,
      label: selectedModelId,
      tier: 'Custom',
      description: 'Model detected on your Gemini API key.',
      supportsThinking: !selectedModelId.includes('2.0') && !selectedModelId.includes('1.5'),
      thinkingParam: selectedModelId.includes('2.5') ? ('budget' as const) : ('level' as const),
    };
  }, [selectedModelId]);

  const isLiveMode = Boolean(settings.apiKey.trim());

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const handleChatScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setScrolled(el.scrollTop > 8);
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    autoScrollRef.current = distFromBottom < 120;
    setShowScrollBottom(distFromBottom > 240);
  };

  useEffect(() => {
    if (autoScrollRef.current) {
      scrollToBottom(false);
    }
  }, [activeChat?.messages.length, streamingMsgId, scrollToBottom]);

  // Global keyboard shortcuts
  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamingMsgId(null);
  }, []);

  const handleNewChat = useCallback((gemId: string | null = null) => {
    handleStopStreaming();
    stopSpeaking();
    setSpeakingMsgId(null);
    setActiveChatId(null);
    setActiveGemId(gemId);
    setComposerValue('');
    setAttachments([]);
    autoScrollRef.current = true;
  }, [handleStopStreaming]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearch(true);
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewChat();
      } else if (e.key === 'Escape') {
        if (lightboxSrc) setLightboxSrc(null);
        else if (authState.open) setAuthState((s) => ({ ...s, open: false }));
        else if (showOwnerPanel) setShowOwnerPanel(false);
        else if (upgradeState.open) setUpgradeState((s) => ({ ...s, open: false }));
        else if (showAgent) setShowAgent(false);
        else if (showSearch) setShowSearch(false);
        else if (showCamera) setShowCamera(false);
        else if (showGems) setShowGems(false);
        else if (showStudio) setShowStudio(false);
        else if (showLibrary) setShowLibrary(false);
        else if (settingsState.open) setSettingsState((s) => ({ ...s, open: false }));
        else if (streamingMsgId) handleStopStreaming();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    authState.open,
    handleNewChat,
    handleStopStreaming,
    lightboxSrc,
    settingsState.open,
    showAgent,
    showCamera,
    showGems,
    showLibrary,
    showOwnerPanel,
    showSearch,
    showStudio,
    streamingMsgId,
    upgradeState.open,
  ]);

  // Global drag-and-drop file attachment
  useEffect(() => {
    let depth = 0;
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      depth += 1;
      setDragOver(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragOver(false);
    };
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length === 0) return;
      const added: Attachment[] = [];
      for (const f of files) {
        try {
          added.push(await fileToAttachment(f));
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Failed to attach file.');
        }
      }
      if (added.length > 0) {
        setAttachments((prev) => [...prev, ...added]);
        notify(`Attached ${added.length} file${added.length > 1 ? 's' : ''}`);
      }
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [notify]);

  const updateAssistantMessage = useCallback(
    (chatId: string, msgId: string, patch: Partial<Message>, finalizeVariant = false) => {
      setChats((prev) =>
        prev.map((chat) => {
          if (chat.id !== chatId) return chat;
          return {
            ...chat,
            updatedAt: Date.now(),
            messages: chat.messages.map((m) => {
              if (m.id !== msgId) return m;
              const next: Message = { ...m, ...patch };
              if (finalizeVariant) {
                const variant: MessageVariant = {
                  id: uid('var'),
                  content: next.content,
                  thinking: next.thinking,
                  citations: next.citations,
                  followUps: next.followUps,
                  generatedImage: next.generatedImage,
                  modelName: next.modelName,
                  createdAt: Date.now(),
                  error: next.error,
                };
                const existing = m.variants ?? [];
                const variants = [...existing, variant];
                next.variants = variants;
                next.activeVariantIndex = variants.length - 1;
              }
              return next;
            }),
          };
        }),
      );
    },
    [],
  );

  const runAssistantStream = useCallback(
    async (opts: {
      chatId: string;
      assistantMsgId: string;
      history: Message[];
      latestPrompt: string;
      latestAttachments: Attachment[];
      overrideTools?: ComposerTools;
      autoOpenCanvas?: boolean;
    }) => {
      const { chatId, assistantMsgId, history, latestPrompt, latestAttachments, overrideTools, autoOpenCanvas } = opts;
      const runTools = overrideTools ?? tools;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStreamingMsgId(assistantMsgId);
      autoScrollRef.current = true;

      const callbacks = {
        onChunk: (fullText: string, fullThinking: string) => {
          updateAssistantMessage(chatId, assistantMsgId, {
            content: fullText,
            thinking: fullThinking,
          });
          if (autoScrollRef.current) scrollToBottom(false);
        },
        onCitations: (citations: Citation[]) => {
          updateAssistantMessage(chatId, assistantMsgId, { citations });
        },
        onComplete: (result: {
          text: string;
          thinking: string;
          citations: Citation[];
          followUps: string[];
        }) => {
          updateAssistantMessage(
            chatId,
            assistantMsgId,
            {
              content: result.text,
              thinking: result.thinking,
              citations: result.citations,
              followUps: result.followUps,
              modelName: selectedModel.label,
            },
            true,
          );
          setStreamingMsgId(null);
          abortRef.current = null;

          if (autoOpenCanvas || runTools.canvasMode) {
            const codeBlock = extractFirstCodeBlock(result.text);
            if (codeBlock) {
              setCanvasDoc({
                title: `Canvas · ${codeBlock.language.toUpperCase()}`,
                language: codeBlock.language,
                mode: ['markdown', 'md', 'text'].includes(codeBlock.language) ? 'document' : 'code',
                content: codeBlock.code,
                updatedAt: Date.now(),
              });
              setCanvasOpen(true);
            }
          }
        },
        onError: (err: string) => {
          updateAssistantMessage(chatId, assistantMsgId, { error: err }, true);
          setStreamingMsgId(null);
          abortRef.current = null;
        },
      };

      if (settings.apiKey.trim()) {
        await streamGeminiResponse({
          history,
          settings,
          model: selectedModel,
          gem: activeGem,
          memories,
          tools: runTools,
          signal: controller.signal,
          callbacks,
        });
      } else {
        await streamDemoResponse({
          prompt: latestPrompt,
          attachments: latestAttachments,
          tools: runTools,
          gem: activeGem,
          memories,
          stream: settings.streamDemo,
          signal: controller.signal,
          callbacks,
        });
      }
    },
    [activeGem, memories, scrollToBottom, selectedModel, settings, tools, updateAssistantMessage],
  );

  const sendMessage = useCallback(
    (overrideText?: string, overrideAttachments?: Attachment[], options?: { autoOpenCanvas?: boolean; overrideTools?: ComposerTools }) => {
      const rawText = (overrideText ?? composerValue).trim();
      const msgAtts = overrideAttachments ?? attachments;
      if (!rawText && msgAtts.length === 0) return;

      if (!isPremium && rawText.startsWith('/research')) {
        openUpgrade('Deep Research mode is included in Lifetime Premium (₹99 one-time via UPI).');
        return;
      }

      if (!isPremium && todayUsage.messages >= BILLING_CONFIG.freeLimits.dailyMessages) {
        openUpgrade(
          `Free plan limit reached (${BILLING_CONFIG.freeLimits.dailyMessages} messages/day). Upgrade to Lifetime Premium for ₹99 one-time via UPI for unlimited chat.`,
        );
        return;
      }

      setBilling((prev) => {
        const cur = normalizeUsage(prev.usage);
        return { ...prev, usage: { ...cur, messages: cur.messages + 1 } };
      });

      const userMsg: Message = {
        id: uid('msg'),
        role: 'user',
        content: rawText,
        attachments: msgAtts.length > 0 ? msgAtts : undefined,
        createdAt: Date.now(),
      };
      const assistantMsg: Message = {
        id: uid('msg'),
        role: 'assistant',
        content: '',
        modelName: selectedModel.label,
        createdAt: Date.now(),
      };

      let targetChatId = activeChatId;
      let history: Message[] = [userMsg];

      if (!targetChatId) {
        targetChatId = uid('chat');
        const newChat: ChatSession = {
          id: targetChatId,
          title: deriveChatTitle(rawText || msgAtts[0]?.name || 'New chat'),
          messages: [userMsg, assistantMsg],
          gemId: activeGemId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(targetChatId);
      } else {
        const existing = chats.find((c) => c.id === targetChatId);
        history = [...(existing?.messages ?? []), userMsg];
        setChats((prev) =>
          prev.map((c) =>
            c.id === targetChatId
              ? {
                  ...c,
                  title: c.messages.length === 0 ? deriveChatTitle(rawText) : c.title,
                  messages: [...c.messages, userMsg, assistantMsg],
                  updatedAt: Date.now(),
                }
              : c,
          ),
        );
      }

      if (overrideText === undefined) setComposerValue('');
      if (overrideAttachments === undefined) setAttachments([]);

      const runTools = options?.overrideTools ?? (rawText.startsWith('/research') ? { ...tools, deepResearch: true } : tools);

      void runAssistantStream({
        chatId: targetChatId,
        assistantMsgId: assistantMsg.id,
        history,
        latestPrompt: rawText,
        latestAttachments: msgAtts,
        overrideTools: runTools,
        autoOpenCanvas: options?.autoOpenCanvas,
      });
    },
    [activeChatId, activeGemId, attachments, chats, composerValue, isPremium, openUpgrade, runAssistantStream, selectedModel.label, todayUsage.messages, tools],
  );

  const handleRegenerate = useCallback(
    (assistantMsgId: string) => {
      if (!activeChat || streamingMsgId) return;
      const idx = activeChat.messages.findIndex((m) => m.id === assistantMsgId);
      if (idx <= 0) return;

      const history = activeChat.messages.slice(0, idx);
      const lastUser = [...history].reverse().find((m) => m.role === 'user');
      if (!lastUser) return;

      // Save current content as a variant before regenerating if not already saved
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== activeChat.id) return c;
          return {
            ...c,
            messages: c.messages.map((m) => {
              if (m.id !== assistantMsgId) return m;
              const existing = m.variants?.length
                ? m.variants
                : m.content || m.error
                  ? [
                      {
                        id: uid('var'),
                        content: m.content,
                        thinking: m.thinking,
                        citations: m.citations,
                        followUps: m.followUps,
                        generatedImage: m.generatedImage,
                        modelName: m.modelName,
                        createdAt: m.createdAt,
                        error: m.error,
                      },
                    ]
                  : [];
              return {
                ...m,
                content: '',
                thinking: '',
                error: undefined,
                citations: [],
                followUps: [],
                variants: existing,
              };
            }),
          };
        }),
      );

      void runAssistantStream({
        chatId: activeChat.id,
        assistantMsgId,
        history,
        latestPrompt: lastUser.content,
        latestAttachments: lastUser.attachments ?? [],
      });
    },
    [activeChat, runAssistantStream, streamingMsgId],
  );

  const handleEditUserMessage = useCallback(
    (userMsgId: string, newText: string) => {
      if (!activeChat || streamingMsgId) return;
      const idx = activeChat.messages.findIndex((m) => m.id === userMsgId);
      if (idx === -1) return;

      const updatedUser: Message = {
        ...activeChat.messages[idx],
        content: newText,
      };
      const assistantMsg: Message = {
        id: uid('msg'),
        role: 'assistant',
        content: '',
        modelName: selectedModel.label,
        createdAt: Date.now(),
      };
      const history = [...activeChat.messages.slice(0, idx), updatedUser];

      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                messages: [...history, assistantMsg],
                updatedAt: Date.now(),
              }
            : c,
        ),
      );

      void runAssistantStream({
        chatId: activeChat.id,
        assistantMsgId: assistantMsg.id,
        history,
        latestPrompt: newText,
        latestAttachments: updatedUser.attachments ?? [],
      });
    },
    [activeChat, runAssistantStream, selectedModel.label, streamingMsgId],
  );

  const handleSwitchVariant = useCallback(
    (assistantMsgId: string, delta: number) => {
      if (!activeChat) return;
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== activeChat.id) return c;
          return {
            ...c,
            messages: c.messages.map((m) => {
              if (m.id !== assistantMsgId || !m.variants?.length) return m;
              const cur = m.activeVariantIndex ?? m.variants.length - 1;
              const nextIdx = Math.min(m.variants.length - 1, Math.max(0, cur + delta));
              const v = m.variants[nextIdx];
              return {
                ...m,
                content: v.content,
                thinking: v.thinking,
                citations: v.citations,
                followUps: v.followUps,
                generatedImage: v.generatedImage,
                modelName: v.modelName,
                error: v.error,
                activeVariantIndex: nextIdx,
              };
            }),
          };
        }),
      );
    },
    [activeChat],
  );

  const handleFeedback = (msgId: string, val: 'up' | 'down') => {
    if (!activeChat) return;
    setChats((prev) =>
      prev.map((c) =>
        c.id !== activeChat.id
          ? c
          : {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId ? { ...m, feedback: m.feedback === val ? null : val } : m,
              ),
            },
      ),
    );
    notify(val === 'up' ? 'Feedback saved — helpful' : 'Feedback saved — will improve');
  };

  const handleSpeak = (msgId: string, text: string) => {
    if (speakingMsgId === msgId) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    const ok = speakText(text, {
      lang: settings.voiceLang,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoice,
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    });
    if (ok) setSpeakingMsgId(msgId);
    else notify('Text-to-speech is not available in this browser.');
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied to clipboard');
    } catch {
      notify('Could not copy');
    }
  };

  const handleDeleteMessage = (msgId: string) => {
    if (!activeChat) return;
    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChat.id
          ? { ...c, messages: c.messages.filter((m) => m.id !== msgId), updatedAt: Date.now() }
          : c,
      ),
    );
  };

  const handleOpenInCanvas = useCallback((code: string, lang: string, title?: string) => {
    const lower = lang.toLowerCase();
    setCanvasDoc({
      title: title || `MAYA ${lower.toUpperCase()} Canvas`,
      language: lower,
      mode: ['markdown', 'md', 'text'].includes(lower) ? 'document' : 'code',
      content: code,
      updatedAt: Date.now(),
    });
    setCanvasOpen(true);
  }, []);

  const handleRefineCanvas = (instruction: string, doc: CanvasDocument) => {
    if (!isPremium) {
      openUpgrade('Canvas AI Refine is unlocked with Lifetime Premium (₹99 one-time via UPI).');
      return;
    }
    const prompt = `${instruction}\n\n\`\`\`${doc.language}\n${doc.content}\n\`\`\``;
    sendMessage(prompt, [], { autoOpenCanvas: true, overrideTools: { ...tools, canvasMode: true } });
  };

  const handleExportChat = (format: 'md' | 'json' | 'print') => {
    if (!activeChat) return;
    if (!isPremium && (format === 'json' || format === 'print')) {
      openUpgrade('JSON and PDF Print export are included in Lifetime Premium (₹99 one-time via UPI). Markdown export is free.');
      return;
    }
    const slug = activeChat.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'maya-chat';
    if (format === 'print') {
      window.print();
      return;
    }
    if (format === 'json') {
      triggerDownload(`${slug}.json`, JSON.stringify(activeChat, null, 2), 'application/json');
      notify('Exported chat as JSON');
      return;
    }
    const md = [
      `# ${activeChat.title}`,
      '',
      ...activeChat.messages.map((m) =>
        m.role === 'user' ? `## You\n\n${m.content}\n` : `## MAYA\n\n${m.content}\n`,
      ),
    ].join('\n');
    triggerDownload(`${slug}.md`, md, 'text/markdown;charset=utf-8');
    notify('Exported chat as Markdown');
  };

  const handleSendStudioImageToChat = (item: GeneratedImageItem) => {
    const userMsg: Message = {
      id: uid('msg'),
      role: 'user',
      content: `Create an image: ${item.prompt} (${item.style}, ${item.aspectRatio})`,
      createdAt: Date.now(),
    };
    const assistantMsg: Message = {
      id: uid('msg'),
      role: 'assistant',
      content: item.isDemo
        ? `Here's your **Demo Preview** for _"${item.prompt}"_ (**${item.style}**, ${item.aspectRatio}). Add a Gemini API key in Settings to generate live Imagen 3 art.`
        : `Generated with **Imagen 3** — _"${item.prompt}"_ (**${item.style}**, ${item.aspectRatio}).`,
      generatedImage: item.dataUrl,
      modelName: item.isDemo ? 'Studio Preview' : 'Imagen 3',
      createdAt: Date.now(),
    };

    if (!activeChatId) {
      const id = uid('chat');
      setChats((prev) => [
        {
          id,
          title: deriveChatTitle(`Image: ${item.prompt}`),
          messages: [userMsg, assistantMsg],
          gemId: activeGemId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
      setActiveChatId(id);
    } else {
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? { ...c, messages: [...c.messages, userMsg, assistantMsg], updatedAt: Date.now() }
            : c,
        ),
      );
    }
  };

  const handleLogLiveTurn = (userText: string, assistantText: string) => {
    const u: Message = { id: uid('msg'), role: 'user', content: userText, createdAt: Date.now() };
    const a: Message = {
      id: uid('msg'),
      role: 'assistant',
      content: assistantText,
      modelName: `${selectedModel.label} · Live`,
      createdAt: Date.now(),
    };
    if (!activeChatId) {
      const id = uid('chat');
      setChats((prev) => [
        {
          id,
          title: deriveChatTitle(userText),
          messages: [u, a],
          gemId: activeGemId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
      setActiveChatId(id);
    } else {
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? { ...c, messages: [...c.messages, u, a], updatedAt: Date.now() }
            : c,
        ),
      );
    }
  };

  const handleExportAll = () => {
    if (!isPremium) {
      openUpgrade('Full JSON backup export is included in Lifetime Premium (₹99 one-time via UPI).');
      return;
    }
    const bundle = buildExportBundle({ chats, customGems, memories, images, settings });
    triggerDownload(
      `maya-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json',
    );
    notify('Backup exported');
  };

  const handleImportAll = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ExportBundle>;
      if (Array.isArray(parsed.chats)) setChats(parsed.chats);
      if (Array.isArray(parsed.gems)) setCustomGems(parsed.gems);
      if (Array.isArray(parsed.memories)) setMemories(parsed.memories);
      if (Array.isArray(parsed.images)) setImages(parsed.images);
      if (parsed.settings) {
        setSettings((prev) => ({ ...prev, ...parsed.settings, apiKey: prev.apiKey }));
      }
      notify('Backup imported successfully');
    } catch {
      notify('Invalid backup JSON file');
    }
  };

  const handleClearChats = () => {
    if (!window.confirm('Delete all chats permanently? This cannot be undone.')) return;
    handleStopStreaming();
    setChats([]);
    setActiveChatId(null);
    clearAllStoredChats();
    notify('All chats cleared');
  };

  const handleSelectGem = (gem: Gem) => {
    handleNewChat(gem.id);
    notify(`Switched to ${gem.icon} ${gem.name}`);
  };

  // Account, Auth & UPI Payment Approval handlers
  const handleRegisterSuccess = (record: AuthUserRecord, account: UserAccount) => {
    setBilling((prev) => ({
      ...prev,
      users: [...prev.users, record],
      account,
    }));
  };

  const handleLoginSuccess = (account: UserAccount) => {
    setBilling((prev) => ({ ...prev, account }));
  };

  const handleUserUpdated = (updated: AuthUserRecord) => {
    setBilling((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        normalizeEmail(u.email) === normalizeEmail(updated.email) ? updated : u,
      ),
    }));
  };

  const handleSignOut = () => {
    setBilling((prev) => ({ ...prev, account: null }));
    setShowOwnerPanel(false);
    notify('Signed out of account');
  };

  const handleSubmitPaymentRequest = (data: {
    email: string;
    payerName: string;
    orderRef: string;
    utr: string;
    note?: string;
  }): { ok: boolean; error?: string } => {
    if (hasActiveLifetimeForEmail(billing.requests, data.email)) {
      return {
        ok: false,
        error: 'Lifetime Premium is already permanently active for this email. Re-purchase is disabled.',
      };
    }
    if (hasPendingRequestForEmail(billing.requests, data.email)) {
      return {
        ok: false,
        error: 'You already have a pending payment waiting for owner approval.',
      };
    }
    const duplicate = billing.requests.some(
      (r) => r.utr === data.utr.trim() && r.status !== 'rejected',
    );
    if (duplicate) {
      return {
        ok: false,
        error: 'This 12-digit UTR has already been submitted. Duplicate UTRs are blocked.',
      };
    }
    const req = createPaymentRequest(data);
    setBilling((prev) => ({ ...prev, requests: [req, ...prev.requests] }));
    return { ok: true };
  };

  const handleSendAgentReportToChat = (title: string, markdown: string) => {
    const u: Message = { id: uid('msg'), role: 'user', content: `Run AI Agent: ${title}`, createdAt: Date.now() };
    const a: Message = {
      id: uid('msg'),
      role: 'assistant',
      content: markdown,
      modelName: `${selectedModel.label} · Agent`,
      createdAt: Date.now(),
    };
    if (!activeChatId) {
      const id = uid('chat');
      setChats((prev) => [
        {
          id,
          title: deriveChatTitle(`Agent: ${title}`),
          messages: [u, a],
          gemId: activeGemId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
      setActiveChatId(id);
    } else {
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? { ...c, messages: [...c.messages, u, a], updatedAt: Date.now() }
            : c,
        ),
      );
    }
    notify('Saved Agent report to chat');
  };

  const handleApproveRequest = (requestId: string) => {
    if (!isOwner) return;
    setBilling((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'approved',
              reviewedAt: Date.now(),
              reviewedBy: BILLING_CONFIG.ownerEmail,
              rejectReason: undefined,
            }
          : r,
      ),
    }));
    notify('Payment approved — Lifetime Premium permanently unlocked');
  };

  const handleRejectRequest = (requestId: string, reason: string) => {
    if (!isOwner) return;
    setBilling((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'rejected',
              reviewedAt: Date.now(),
              reviewedBy: BILLING_CONFIG.ownerEmail,
              rejectReason: reason,
            }
          : r,
      ),
    }));
    notify('Payment request rejected');
  };

  const handleRevokeRequest = (requestId: string) => {
    if (!isOwner) return;
    setBilling((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'revoked',
              reviewedAt: Date.now(),
              reviewedBy: BILLING_CONFIG.ownerEmail,
            }
          : r,
      ),
    }));
    notify('Lifetime access revoked');
  };

  const handleManualGrant = (email: string, payerName: string, note: string) => {
    if (!isOwner) return;
    const req = {
      ...createPaymentRequest({
        email: normalizeEmail(email),
        payerName,
        orderRef: createOrderRef(),
        utr: '000000000000',
        note,
      }),
      status: 'approved' as const,
      reviewedAt: Date.now(),
      reviewedBy: BILLING_CONFIG.ownerEmail,
    };
    setBilling((prev) => ({ ...prev, requests: [req, ...prev.requests] }));
  };

  const messages = activeChat?.messages ?? [];

  return (
    <div className="app-shell">
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        isLiveMode={isLiveMode}
        plan={plan}
        isOwner={isOwner}
        accountName={billing.account?.name ?? null}
        pendingApprovalCount={pendingApprovalCount}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewChat={() => handleNewChat(null)}
        onSelectChat={(id) => {
          handleStopStreaming();
          setActiveChatId(id);
          autoScrollRef.current = true;
        }}
        onRenameChat={(id, title) =>
          setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)))
        }
        onTogglePin={(id) =>
          setChats((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)))
        }
        onDeleteChat={(id) => {
          setChats((prev) => prev.filter((c) => c.id !== id));
          if (activeChatId === id) setActiveChatId(null);
          notify('Chat deleted');
        }}
        onOpenSearch={() => setShowSearch(true)}
        onOpenGems={() => setShowGems(true)}
        onOpenAgent={() => setShowAgent(true)}
        onOpenStudio={() => setShowStudio(true)}
        onOpenLibrary={() => setShowLibrary(true)}
        onOpenAuth={() => {
          if (billing.account) openUpgrade(null);
          else setAuthState({ open: true, tab: 'login' });
        }}
        onOpenUpgrade={() => openUpgrade(null)}
        onOpenOwnerPanel={() => setShowOwnerPanel(true)}
        onOpenSettings={() => setSettingsState({ open: true, tab: 'api' })}
      />

      <div className="workspace">
        <main className="main-pane">
          <TopBar
            models={MODEL_OPTIONS}
            selectedModel={selectedModel}
            activeGem={activeGem}
            isLiveMode={isLiveMode}
            plan={plan}
            canvasOpen={canvasOpen}
            effectiveTheme={effectiveTheme}
            hasMessages={messages.length > 0}
            scrolled={scrolled}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onSelectModel={(id) => {
              const target = MODEL_OPTIONS.find((m) => m.id === id);
              if (target?.tier === 'Pro' && !isPremium) {
                openUpgrade('MAYA 2.5 Pro (deep reasoning) is included in Lifetime Premium — ₹99 one-time via UPI.');
                return;
              }
              setSelectedModelId(id);
              setSettings((s) => ({ ...s, defaultModel: id }));
            }}
            onClearGem={() => {
              setActiveGemId(null);
              if (activeChatId) {
                setChats((prev) =>
                  prev.map((c) => (c.id === activeChatId ? { ...c, gemId: null } : c)),
                );
              }
            }}
            onOpenSettingsApi={() => setSettingsState({ open: true, tab: 'api' })}
            onOpenUpgrade={() => openUpgrade(null)}
            onToggleCanvas={() => setCanvasOpen((v) => !v)}
            onOpenLiveVoice={() => setShowLive(true)}
            onToggleTheme={() =>
              setSettings((s) => ({ ...s, theme: effectiveTheme === 'dark' ? 'light' : 'dark' }))
            }
            onExportChat={handleExportChat}
          />

          <div
            ref={scrollRef}
            className="chat-scroll"
            onScroll={handleChatScroll}
          >
            {messages.length === 0 ? (
              <WelcomeView
                activeGem={activeGem}
                onSelectPrompt={(prompt) => {
                  if (prompt.endsWith(' ')) {
                    if (prompt.startsWith('/research') && !isPremium) {
                      openUpgrade('Deep Research mode is included in Lifetime Premium (₹99 one-time via UPI).');
                      return;
                    }
                    setComposerValue(prompt);
                    if (prompt.startsWith('/research')) {
                      setTools((t) => ({ ...t, deepResearch: true }));
                    }
                    document.getElementById('maya-composer-input')?.focus();
                  } else {
                    sendMessage(prompt);
                  }
                }}
                onOpenCanvas={() => setCanvasOpen(true)}
                onOpenAgent={() => setShowAgent(true)}
                onOpenStudio={() => setShowStudio(true)}
                onOpenLiveVoice={() => setShowLive(true)}
                onOpenGems={() => setShowGems(true)}
              />
            ) : (
              <div className="chat-container">
                {messages.map((msg) => (
                  <MessageItem
                    key={msg.id}
                    message={msg}
                    isStreaming={streamingMsgId === msg.id}
                    isSpeaking={speakingMsgId === msg.id}
                    activeGemName={activeGem?.name}
                    onEditSubmit={handleEditUserMessage}
                    onRegenerate={handleRegenerate}
                    onSwitchVariant={handleSwitchVariant}
                    onFeedback={handleFeedback}
                    onSpeak={handleSpeak}
                    onCopy={handleCopyText}
                    onDelete={handleDeleteMessage}
                    onOpenInCanvas={handleOpenInCanvas}
                    onFollowUp={(txt) => sendMessage(txt)}
                    onPreviewImage={(src) => setLightboxSrc(src)}
                  />
                ))}
              </div>
            )}
          </div>

          <Composer
            value={composerValue}
            attachments={attachments}
            tools={tools}
            isStreaming={Boolean(streamingMsgId)}
            isLiveMode={isLiveMode}
            voiceLang={settings.voiceLang}
            showScrollBottom={showScrollBottom}
            onChange={setComposerValue}
            onAddAttachments={(atts) => setAttachments((prev) => [...prev, ...atts])}
            onRemoveAttachment={(id) =>
              setAttachments((prev) => prev.filter((a) => a.id !== id))
            }
            onToggleTool={(key) => {
              if (!isPremium && (key === 'deepResearch' || key === 'webSearch') && !tools[key]) {
                openUpgrade(
                  `${key === 'deepResearch' ? 'Deep Research' : 'Google Search Grounding'} is included in Lifetime Premium (₹99 one-time via UPI).`,
                );
                return;
              }
              setTools((prev) => ({ ...prev, [key]: !prev[key] }));
            }}
            onSend={() => sendMessage()}
            onStop={handleStopStreaming}
            onOpenCamera={() => setShowCamera(true)}
            onOpenStudio={() => setShowStudio(true)}
            onScrollBottom={() => {
              autoScrollRef.current = true;
              scrollToBottom(true);
            }}
            onNotify={notify}
          />
        </main>

        {canvasOpen && (
          <CanvasPanel
            doc={canvasDoc}
            onChange={setCanvasDoc}
            onClose={() => setCanvasOpen(false)}
            onRefineWithAI={handleRefineCanvas}
            onNotify={notify}
          />
        )}
      </div>

      {/* Drag & drop overlay */}
      {dragOver && (
        <div className="drop-overlay">
          <div className="drop-card">
            <Upload size={34} style={{ color: 'var(--accent)' }} />
            <div style={{ fontSize: 18, fontWeight: 600 }}>Drop files to attach</div>
            <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
              Images, PDFs, code, CSV, Markdown, or audio
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showAgent && (
        <AgentStudioModal
          isPremium={isPremium}
          runs={agentRuns}
          settings={settings}
          model={selectedModel}
          gem={activeGem}
          memories={memories}
          onClose={() => setShowAgent(false)}
          onSaveRun={(run) => setAgentRuns((prev) => [run, ...prev.filter((x) => x.id !== run.id)])}
          onDeleteRun={(id) => setAgentRuns((prev) => prev.filter((r) => r.id !== id))}
          onOpenUpgrade={(reason) => openUpgrade(reason)}
          onSendAssistantPrompt={(prompt) => sendMessage(prompt)}
          onSendReportToChat={handleSendAgentReportToChat}
          onOpenInCanvas={handleOpenInCanvas}
          onNotify={notify}
        />
      )}

      {showGems && (
        <GemsModal
          builtInGems={BUILT_IN_GEMS}
          customGems={customGems}
          activeGemId={activeGem?.id ?? null}
          onClose={() => setShowGems(false)}
          onSelectGem={handleSelectGem}
          onSaveCustomGem={(gem) => {
            if (!isPremium) {
              openUpgrade('Creating custom Gems is included in Lifetime Premium (₹99 one-time via UPI). All 6 built-in Gems are free!');
              return;
            }
            setCustomGems((prev) => {
              const exists = prev.some((g) => g.id === gem.id);
              return exists ? prev.map((g) => (g.id === gem.id ? gem : g)) : [gem, ...prev];
            });
            notify(`Saved Gem: ${gem.name}`);
          }}
          onDeleteCustomGem={(id) => {
            setCustomGems((prev) => prev.filter((g) => g.id !== id));
            if (activeGemId === id) setActiveGemId(null);
            notify('Gem deleted');
          }}
        />
      )}

      {showStudio && (
        <ImageStudioModal
          settings={settings}
          images={images}
          onClose={() => setShowStudio(false)}
          onBeforeGenerate={() => {
            if (!isPremium && todayUsage.images >= BILLING_CONFIG.freeLimits.dailyImages) {
              openUpgrade(
                `Free plan allows ${BILLING_CONFIG.freeLimits.dailyImages} Image Studio generations/day. Upgrade to Lifetime Premium (₹99 one-time via UPI) for unlimited images.`,
              );
              return false;
            }
            return true;
          }}
          onAddImage={(img) => {
            setImages((prev) => [img, ...prev]);
            setBilling((prev) => {
              const cur = normalizeUsage(prev.usage);
              return { ...prev, usage: { ...cur, images: cur.images + 1 } };
            });
          }}
          onDeleteImage={(id) => setImages((prev) => prev.filter((i) => i.id !== id))}
          onSendToChat={handleSendStudioImageToChat}
          onNotify={notify}
        />
      )}

      {showLibrary && (
        <PromptLibraryModal
          onClose={() => setShowLibrary(false)}
          onUsePrompt={(prompt) => {
            setComposerValue(prompt);
            document.getElementById('maya-composer-input')?.focus();
          }}
        />
      )}

      {showSearch && (
        <SearchModal
          chats={chats}
          onClose={() => setShowSearch(false)}
          onSelectChat={(id) => {
            setActiveChatId(id);
            autoScrollRef.current = true;
          }}
        />
      )}

      {showCamera && (
        <CameraModal
          onClose={() => setShowCamera(false)}
          onCapture={(att) => {
            setAttachments((prev) => [...prev, att]);
            notify('Photo attached');
          }}
        />
      )}

      {showLive && (
        <LiveVoiceOverlay
          settings={settings}
          model={selectedModel}
          gem={activeGem}
          memories={memories}
          onClose={() => setShowLive(false)}
          onLogTurn={handleLogLiveTurn}
        />
      )}

      {settingsState.open && (
        <SettingsModal
          initialTab={settingsState.tab}
          settings={settings}
          memories={memories}
          onClose={() => setSettingsState((s) => ({ ...s, open: false }))}
          onUpdateSettings={(patch) => {
            setSettings((prev) => ({ ...prev, ...patch }));
            if (patch.defaultModel) {
              setSelectedModelId(patch.defaultModel);
            }
          }}
          onAddMemory={(item) => {
            if (!isPremium && memories.length >= BILLING_CONFIG.freeLimits.maxMemories) {
              openUpgrade(
                `Free plan allows up to ${BILLING_CONFIG.freeLimits.maxMemories} Saved Info facts. Upgrade to Lifetime Premium (₹99 one-time via UPI) for unlimited memory.`,
              );
              return;
            }
            setMemories((prev) => [item, ...prev]);
            notify('Saved info updated');
          }}
          onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
          onExportAll={handleExportAll}
          onImportAll={(f) => void handleImportAll(f)}
          onClearChats={handleClearChats}
        />
      )}

      {upgradeState.open && (
        <UpgradeModal
          key={billing.account?.email ?? 'guest'}
          account={billing.account}
          plan={plan}
          requests={billing.requests}
          usage={todayUsage}
          reason={upgradeState.reason}
          onClose={() => setUpgradeState({ open: false, reason: null })}
          onOpenAuth={(tab) => setAuthState({ open: true, tab })}
          onSignOut={handleSignOut}
          onSubmitPaymentRequest={handleSubmitPaymentRequest}
          onOpenOwnerPanel={() => setShowOwnerPanel(true)}
          onNotify={notify}
        />
      )}

      {showOwnerPanel && isOwner && (
        <OwnerApprovalModal
          requests={billing.requests}
          ownerPasscodeHash={billing.ownerPasscodeHash}
          onClose={() => setShowOwnerPanel(false)}
          onApprove={handleApproveRequest}
          onReject={handleRejectRequest}
          onRevoke={handleRevokeRequest}
          onManualGrant={handleManualGrant}
          onSetOwnerPasscode={(hash) =>
            setBilling((prev) => ({ ...prev, ownerPasscodeHash: hash }))
          }
          onNotify={notify}
        />
      )}

      {authState.open && (
        <AuthModal
          initialTab={authState.tab}
          users={billing.users}
          currentAccount={billing.account}
          onClose={() => setAuthState((s) => ({ ...s, open: false }))}
          onRegisterSuccess={handleRegisterSuccess}
          onLoginSuccess={handleLoginSuccess}
          onUserUpdated={handleUserUpdated}
          onNotify={notify}
        />
      )}

      {lightboxSrc && (
        <div className="modal-backdrop" onClick={() => setLightboxSrc(null)} role="dialog" aria-modal="true" aria-label="Image preview">
          <button
            type="button"
            className="icon-btn"
            style={{ position: 'fixed', top: 18, right: 18, background: 'var(--bg-elevated)' }}
            onClick={() => setLightboxSrc(null)}
            aria-label="Close preview"
          >
            <X size={20} />
          </button>
          <img src={lightboxSrc} alt="Full preview" className="lightbox-img" onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      <ToastContainer toasts={toasts} />
    </div>
  );
}

export default App;
