import type {
  AppSettings,
  ChatSession,
  ExportBundle,
  Gem,
  GeneratedImageItem,
  MemoryItem,
} from '../types';
import { DEFAULT_SETTINGS, resolveModelId } from '../data/presets';

const KEYS = {
  chats: 'maya_v1_chats',
  gems: 'maya_v1_custom_gems',
  memories: 'maya_v1_memories',
  images: 'maya_v1_images',
  settings: 'maya_v1_settings',
} as const;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded — fail gracefully without breaking UI
  }
}

export function loadChats(): ChatSession[] {
  return safeParse<ChatSession[]>(localStorage.getItem(KEYS.chats), []);
}

export function saveChats(chats: ChatSession[]): void {
  safeSet(KEYS.chats, chats);
}

export function loadCustomGems(): Gem[] {
  return safeParse<Gem[]>(localStorage.getItem(KEYS.gems), []);
}

export function saveCustomGems(gems: Gem[]): void {
  safeSet(KEYS.gems, gems);
}

export function loadMemories(): MemoryItem[] {
  return safeParse<MemoryItem[]>(localStorage.getItem(KEYS.memories), []);
}

export function saveMemories(memories: MemoryItem[]): void {
  safeSet(KEYS.memories, memories);
}

export function loadImages(): GeneratedImageItem[] {
  return safeParse<GeneratedImageItem[]>(localStorage.getItem(KEYS.images), []);
}

export function saveImages(images: GeneratedImageItem[]): void {
  safeSet(KEYS.images, images.slice(0, 24));
}

export function loadSettings(): AppSettings {
  const saved = safeParse<Partial<AppSettings>>(localStorage.getItem(KEYS.settings), {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    // Keep env key as fallback if user hasn't explicitly entered one
    apiKey: saved.apiKey ?? DEFAULT_SETTINGS.apiKey,
    baseUrl: saved.baseUrl || DEFAULT_SETTINGS.baseUrl,
    defaultModel: resolveModelId(saved.defaultModel),
  };
}

export function saveSettings(settings: AppSettings): void {
  safeSet(KEYS.settings, settings);
}

export function buildExportBundle(data: {
  chats: ChatSession[];
  customGems: Gem[];
  memories: MemoryItem[];
  images: GeneratedImageItem[];
  settings: AppSettings;
}): ExportBundle {
  // Never export raw API key in backup JSON for safety
  const { apiKey: _omitKey, ...safeSettings } = data.settings;
  return {
    version: 1,
    exportedAt: Date.now(),
    chats: data.chats,
    gems: data.customGems,
    memories: data.memories,
    images: data.images,
    settings: safeSettings,
  };
}

export function clearAllStoredChats(): void {
  localStorage.removeItem(KEYS.chats);
}
