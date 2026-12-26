export type Role = 'user' | 'assistant';

export type ThemeMode = 'light' | 'dark' | 'system';
export type FontSizeMode = 'sm' | 'md' | 'lg';
export type LanguagePref = 'hinglish' | 'en' | 'hi';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'audio' | 'pdf' | 'text' | 'other';
  /** Base64 data URL for display or API inlineData */
  dataUrl: string;
  /** Extracted UTF-8 text for code/text/csv/md files */
  textContent?: string;
}

export interface Citation {
  title: string;
  url: string;
  snippet?: string;
}

export interface MessageVariant {
  id: string;
  content: string;
  thinking?: string;
  citations?: Citation[];
  followUps?: string[];
  generatedImage?: string;
  modelName?: string;
  createdAt: number;
  error?: string;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  attachments?: Attachment[];
  /** Assistant-only fields */
  thinking?: string;
  citations?: Citation[];
  followUps?: string[];
  generatedImage?: string;
  modelName?: string;
  feedback?: 'up' | 'down' | null;
  error?: string;
  createdAt: number;
  /** Optional regeneration versions */
  variants?: MessageVariant[];
  activeVariantIndex?: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  gemId?: string | null;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Gem {
  id: string;
  name: string;
  icon: string;
  description: string;
  systemPrompt: string;
  starterPrompts: string[];
  isBuiltIn?: boolean;
}

export interface MemoryItem {
  id: string;
  text: string;
  createdAt: number;
}

export interface GeneratedImageItem {
  id: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  dataUrl: string;
  isDemo: boolean;
  createdAt: number;
}

export interface CanvasDocument {
  title: string;
  content: string;
  language: string;
  mode: 'code' | 'document';
  updatedAt: number;
}

export interface ModelOption {
  id: string;
  label: string;
  tier: string;
  description: string;
  supportsThinking: boolean;
  thinkingParam?: 'budget' | 'level' | 'none';
  defaultThinkingBudget?: number;
  defaultThinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}

export interface ComposerTools {
  thinking: boolean;
  webSearch: boolean;
  deepResearch: boolean;
  canvasMode: boolean;
}

export interface AppSettings {
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
  theme: ThemeMode;
  fontSize: FontSizeMode;
  language: LanguagePref;
  voiceLang: string;
  ttsRate: number;
  ttsVoice: string;
  streamDemo: boolean;
  systemPromptExtra: string;
}

export interface ExportBundle {
  version: number;
  exportedAt: number;
  chats: ChatSession[];
  gems: Gem[];
  memories: MemoryItem[];
  images: GeneratedImageItem[];
  settings: Partial<AppSettings>;
}

export type PlanTier = 'free' | 'lifetime' | 'owner';

export type PaymentRequestStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface UserAccount {
  email: string;
  name: string;
  signedInAt: number;
}

export interface AuthUserRecord {
  email: string;
  name: string;
  salt: string;
  passwordHash: string;
  securityQuestion: string;
  securityAnswerHash: string;
  createdAt: number;
}

export interface PaymentRequest {
  id: string;
  orderRef: string;
  email: string;
  payerName: string;
  amountInr: number;
  upiId: string;
  utr: string;
  note?: string;
  status: PaymentRequestStatus;
  createdAt: number;
  reviewedAt?: number;
  reviewedBy?: string;
  rejectReason?: string;
}

export interface DailyUsage {
  dateKey: string; // YYYY-MM-DD
  messages: number;
  images: number;
}

export interface BillingState {
  account: UserAccount | null;
  users: AuthUserRecord[];
  requests: PaymentRequest[];
  usage: DailyUsage;
  /** Optional SHA-256 hash of owner passcode for extra local guard */
  ownerPasscodeHash?: string | null;
}

export type AgentStepStatus = 'pending' | 'running' | 'done' | 'error';

export interface AgentStep {
  id: string;
  title: string;
  instruction: string;
  output: string;
  status: AgentStepStatus;
}

export interface AgentRun {
  id: string;
  mode: 'assistant' | 'agent';
  goal: string;
  templateLabel?: string;
  steps: AgentStep[];
  createdAt: number;
  updatedAt: number;
}


