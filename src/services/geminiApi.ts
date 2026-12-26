import type {
  AppSettings,
  Citation,
  ComposerTools,
  Gem,
  MemoryItem,
  Message,
  ModelOption,
} from '../types';
import { extractBase64 } from '../utils/files';

export interface StreamCallbacks {
  onChunk: (fullText: string, fullThinking: string) => void;
  onCitations: (citations: Citation[]) => void;
  onComplete: (result: {
    text: string;
    thinking: string;
    citations: Citation[];
    followUps: string[];
  }) => void;
  onError: (err: string) => void;
}

/** Strips accidental surrounding quotes, spaces, tabs, and line breaks from pasted API keys. */
export function cleanApiKey(raw: string): string {
  return raw
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, '');
}

/** Normalizes baseUrl cleanly without trailing slashes or duplicate /models suffix. */
export function normalizeBaseUrl(raw?: string): string {
  const cleaned = (raw || 'https://generativelanguage.googleapis.com/v1beta')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/models$/i, '');
  if (!cleaned) return 'https://generativelanguage.googleapis.com/v1beta';
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

function buildSystemInstruction(opts: {
  gem: Gem | null;
  memories: MemoryItem[];
  settings: AppSettings;
  tools: ComposerTools;
}): string {
  const parts: string[] = [
    'You are MAYA, a helpful, accurate, and thoughtful AI assistant inspired by Gemini.',
    'Format responses cleanly using Markdown (headings, lists, tables, fenced code blocks with language tags, and LaTeX math with $...$ or $$...$$ when helpful).',
  ];

  if (opts.settings.language === 'hinglish') {
    parts.push(
      'Language preference: Respond in clear Hinglish if the user writes in Hinglish/Hindi, and clear English if the user writes in English.',
    );
  } else if (opts.settings.language === 'hi') {
    parts.push('Language preference: Prefer clear Hindi (Devanagari) unless the user asks for English or code.');
  }

  if (opts.gem) {
    parts.push(`Active Gem persona (${opts.gem.name}):\n${opts.gem.systemPrompt}`);
  }

  if (opts.memories.length > 0) {
    parts.push(
      `User Saved Info (remember these preferences naturally):\n${opts.memories.map((m) => `- ${m.text}`).join('\n')}`,
    );
  }

  if (opts.settings.systemPromptExtra.trim()) {
    parts.push(opts.settings.systemPromptExtra.trim());
  }

  if (opts.tools.deepResearch) {
    parts.push(
      'Deep Research mode is enabled. Provide a thorough, structured report with: 1) Executive Summary, 2) Key Findings, 3) Comparison Table, 4) Risks/Tradeoffs, and 5) Practical Recommendations.',
    );
  }

  if (opts.tools.canvasMode) {
    parts.push(
      'Canvas mode is active. When creating an app, page, or document, provide one clean complete fenced code block (e.g. ```html ... ``` for interactive web UIs) so it can be opened directly in the side-by-side Canvas preview.',
    );
  }

  return parts.join('\n\n');
}

function messageToGeminiParts(msg: Message): Array<Record<string, unknown>> {
  const parts: Array<Record<string, unknown>> = [];

  if (msg.attachments && msg.attachments.length > 0) {
    for (const att of msg.attachments) {
      if (att.kind === 'text' && att.textContent) {
        parts.push({ text: `\n[Attached file: ${att.name}]\n\`\`\`\n${att.textContent}\n\`\`\`\n` });
      } else if (att.kind === 'image' || att.kind === 'audio' || att.kind === 'pdf') {
        const b64 = extractBase64(att.dataUrl);
        if (b64) {
          parts.push({
            inlineData: {
              mimeType: b64.mimeType,
              data: b64.data,
            },
          });
        }
      } else {
        parts.push({ text: `[Attached file: ${att.name} (${att.mimeType})]` });
      }
    }
  }

  if (msg.content.trim()) {
    parts.push({ text: msg.content });
  } else if (parts.length === 0) {
    parts.push({ text: 'Please analyze the attached content.' });
  }

  return parts;
}

/** Ensures contents start with 'user' and strictly alternate user/model turns (Gemini requirement). */
function buildAlternatingContents(
  history: Message[],
): Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> {
  const filtered = history
    .filter((m) => m.role === 'user' || (m.role === 'assistant' && m.content.trim() && !m.error))
    .slice(-24);

  const merged: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> = [];
  for (const m of filtered) {
    const role: 'user' | 'model' = m.role === 'assistant' ? 'model' : 'user';
    const parts = messageToGeminiParts(m);
    if (parts.length === 0) continue;

    // Gemini rejects histories beginning with 'model'
    if (merged.length === 0 && role === 'model') continue;

    const last = merged[merged.length - 1];
    if (last && last.role === role) {
      last.parts.push(...parts);
    } else {
      merged.push({ role, parts });
    }
  }

  return merged;
}

function buildThinkingConfig(modelId: string, model: ModelOption): Record<string, unknown> | null {
  const id = modelId.toLowerCase();
  // Non-text or Lite models that may reject explicit thinking fields
  if (id.includes('tts') || id.includes('image') || id.includes('embedding')) {
    return null;
  }
  // Gemini 2.5 series uses thinkingBudget (NOT thinkingLevel)
  if (id.includes('gemini-2.5')) {
    return {
      includeThoughts: true,
      thinkingBudget: model.defaultThinkingBudget ?? 1024,
    };
  }
  // Gemini 2.0 / 1.5 do not support thinkingConfig
  if (id.includes('gemini-2.0') || id.includes('gemini-1.5')) {
    return null;
  }
  // Gemini 3.x / 4.x use thinkingLevel (thinkingBudget returns 400 INVALID_ARGUMENT)
  if (id.includes('gemini-3') || id.includes('gemini-4')) {
    const cfg: Record<string, unknown> = { includeThoughts: true };
    if (model.defaultThinkingLevel) {
      cfg.thinkingLevel = model.defaultThinkingLevel;
    } else if (id.includes('flash-lite')) {
      cfg.thinkingLevel = 'minimal';
    } else {
      cfg.thinkingLevel = 'medium';
    }
    return cfg;
  }
  return { includeThoughts: true };
}

function formatFriendlyApiError(status: number, rawMessage: string, modelId: string): string {
  const lower = rawMessage.toLowerCase();
  if (status === 400 && lower.includes('api key')) {
    return `Invalid API key (${status}): Google AI Studio se sahi Gemini API key copy karke Settings → API & Models mein paste karein. (${rawMessage})`;
  }
  if (status === 403 || status === 401) {
    return `API Key Permission Error (${status}): Aapki key invalid, expired, ya restricted hai. (${rawMessage})`;
  }
  if (status === 404) {
    return `Model "${modelId}" unavailable (${status}): Settings → API & Models mein "Test Connection" dabayein aur available model chunein. (${rawMessage})`;
  }
  if (status === 429) {
    return `Quota / Rate Limit (${status}): Is model ya free tier key ki limit khatam ho gayi hai. Thodi der ruk kar try karein ya Settings mein doosra Flash-Lite model chunein. (${rawMessage})`;
  }
  return `Gemini API Error (${status}): ${rawMessage}`;
}

async function readErrorMessage(res: Response): Promise<string> {
  const fallback = `HTTP ${res.status} ${res.statusText || ''}`.trim();
  try {
    const txt = await res.text();
    if (!txt) return fallback;
    try {
      const json = JSON.parse(txt) as { error?: { message?: string } };
      return json.error?.message || txt.slice(0, 260);
    } catch {
      return txt.slice(0, 260);
    }
  } catch {
    return fallback;
  }
}

export async function discoverGeminiModels(
  settings: AppSettings,
): Promise<{ ok: boolean; models: string[]; message: string }> {
  const key = cleanApiKey(settings.apiKey);
  if (!key) {
    return { ok: false, models: [], message: 'Please enter a Gemini API key first.' };
  }
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  try {
    const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(key)}`);
    if (!res.ok) {
      const msg = await readErrorMessage(res);
      return { ok: false, models: [], message: formatFriendlyApiError(res.status, msg, 'models') };
    }
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const usable = (data.models ?? [])
      .filter((m) => {
        const name = (m.name || '').toLowerCase();
        const methods = m.supportedGenerationMethods ?? [];
        const canGen = methods.includes('generateContent') || methods.includes('streamGenerateContent');
        const isChatModel =
          name.includes('gemini') &&
          !name.includes('embedding') &&
          !name.includes('imagen') &&
          !name.includes('veo') &&
          !name.includes('tts') &&
          !name.includes('audio') &&
          !name.includes('transcribe') &&
          !name.includes('robotics') &&
          !name.includes('aqa');
        return canGen && isChatModel;
      })
      .map((m) => (m.name || '').replace(/^models\//, ''))
      .filter(Boolean);

    return {
      ok: true,
      models: usable,
      message: `Connected! Found ${usable.length} chat-ready Gemini models on your key.`,
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      message:
        err instanceof Error
          ? `Network error: ${err.message}. Internet connection ya browser ad-blocker check karein.`
          : 'Network error.',
    };
  }
}

function pickBestFallbackModel(available: string[], currentId: string): string | null {
  const candidates = available.filter((id) => id !== currentId);
  if (candidates.length === 0) return null;

  const preferredOrder = [
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.5-pro',
  ];

  for (const pref of preferredOrder) {
    if (candidates.includes(pref)) return pref;
  }

  return candidates.find((id) => id.includes('flash')) ?? candidates[0];
}

function parseSseLine(
  line: string,
  citationMap: Map<string, Citation>,
): { textDelta: string; thinkingDelta: string; newCitation: boolean; error?: string } {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) {
    return { textDelta: '', thinkingDelta: '', newCitation: false };
  }
  const payload = trimmed.slice(5).trim();
  if (!payload || payload === '[DONE]') {
    return { textDelta: '', thinkingDelta: '', newCitation: false };
  }

  let parsed: {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string; thought?: boolean }>;
      };
      finishReason?: string;
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
    promptFeedback?: { blockReason?: string };
    error?: { message?: string };
  };

  try {
    parsed = JSON.parse(payload);
  } catch {
    return { textDelta: '', thinkingDelta: '', newCitation: false };
  }

  if (parsed.error?.message) {
    return { textDelta: '', thinkingDelta: '', newCitation: false, error: parsed.error.message };
  }

  if (parsed.promptFeedback?.blockReason) {
    return {
      textDelta: '',
      thinkingDelta: '',
      newCitation: false,
      error: `Blocked by Gemini safety filter (${parsed.promptFeedback.blockReason}).`,
    };
  }

  let textDelta = '';
  let thinkingDelta = '';
  const candidate = parsed.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  for (const part of parts) {
    if (!part.text) continue;
    if (part.thought) thinkingDelta += part.text;
    else textDelta += part.text;
  }

  const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
  let newCitation = false;
  for (const chunk of chunks) {
    const url = chunk.web?.uri;
    if (url && !citationMap.has(url)) {
      try {
        citationMap.set(url, {
          title: chunk.web?.title || new URL(url).hostname,
          url,
        });
        newCitation = true;
      } catch {
        // ignore invalid URL
      }
    }
  }

  return { textDelta, thinkingDelta, newCitation };
}

export async function streamGeminiResponse(options: {
  history: Message[];
  settings: AppSettings;
  model: ModelOption;
  gem: Gem | null;
  memories: MemoryItem[];
  tools: ComposerTools;
  signal: AbortSignal;
  callbacks: StreamCallbacks;
}): Promise<void> {
  const { history, settings, model, gem, memories, tools, signal, callbacks } = options;
  const key = cleanApiKey(settings.apiKey);
  if (!key) {
    callbacks.onError('Gemini API key khali hai. Settings → API & Models mein apni key add karein.');
    return;
  }

  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  const contents = buildAlternatingContents(history);
  if (contents.length === 0) {
    callbacks.onError('Empty prompt — kuch message type karke bhejein.');
    return;
  }

  const systemText = buildSystemInstruction({ gem, memories, settings, tools });

  let activeModelId = model.id;
  let useThinking = Boolean(tools.thinking && model.supportsThinking);
  let useSearchTool = Boolean(tools.webSearch || tools.deepResearch);
  let triedModelFallback = false;

  const makeBody = () => {
    const generationConfig: Record<string, unknown> = {
      temperature: tools.deepResearch ? 0.45 : 0.7,
      maxOutputTokens: tools.deepResearch ? 8192 : 4096,
    };
    if (useThinking) {
      const tCfg = buildThinkingConfig(activeModelId, model);
      if (tCfg) generationConfig.thinkingConfig = tCfg;
    }
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig,
    };
    if (useSearchTool) {
      body.tools = [{ google_search: {} }];
    }
    return body;
  };

  let response: Response | null = null;
  let lastError = '';

  for (let attempt = 0; attempt < 4; attempt++) {
    const endpoint = `${baseUrl}/models/${encodeURIComponent(activeModelId)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeBody()),
        signal,
      });
    } catch (err) {
      if (signal.aborted) return;
      callbacks.onError(
        err instanceof Error
          ? `Network error: ${err.message}. Internet ya ad-blocker check karein.`
          : 'Network request failed.',
      );
      return;
    }

    if (response.ok) break;

    const rawMsg = await readErrorMessage(response);
    const lower = rawMsg.toLowerCase();
    lastError = formatFriendlyApiError(response.status, rawMsg, activeModelId);

    // Retry 1: Incompatible thinkingConfig (e.g., thinkingBudget on Gemini 3+/4+ or unsupported model)
    if (
      response.status === 400 &&
      useThinking &&
      (lower.includes('thinking') || lower.includes('thought') || lower.includes('budget') || lower.includes('level'))
    ) {
      useThinking = false;
      continue;
    }

    // Retry 2: google_search grounding tool not enabled on this key/model
    if (
      response.status === 400 &&
      useSearchTool &&
      (lower.includes('google_search') || lower.includes('search') || lower.includes('tool'))
    ) {
      useSearchTool = false;
      continue;
    }

    // Retry 3: Model retired/not found (404) OR zero-quota model (429 limit: 0) → auto-pick available model!
    if (
      !triedModelFallback &&
      (response.status === 404 ||
        (response.status === 429 && lower.includes('limit: 0')) ||
        (response.status === 400 && lower.includes('not found')))
    ) {
      triedModelFallback = true;
      const discovered = await discoverGeminiModels(settings);
      if (discovered.ok && discovered.models.length > 0) {
        const nextModel = pickBestFallbackModel(discovered.models, activeModelId);
        if (nextModel) {
          activeModelId = nextModel;
          useThinking = false; // safest on fallback model
          continue;
        }
      }
    }

    callbacks.onError(lastError);
    return;
  }

  if (!response || !response.ok) {
    callbacks.onError(lastError || 'Gemini API request failed.');
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    callbacks.onError('Streaming is not supported in this browser response.');
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let fullThinking = '';
  const citationMap = new Map<string, Citation>();

  const processLine = (line: string): boolean => {
    const res = parseSseLine(line, citationMap);
    if (res.error) {
      callbacks.onError(res.error);
      return false;
    }
    fullText += res.textDelta;
    fullThinking += res.thinkingDelta;
    if (res.newCitation) {
      callbacks.onCitations(Array.from(citationMap.values()));
    }
    if (res.textDelta || res.thinkingDelta) {
      callbacks.onChunk(fullText, fullThinking);
    }
    return true;
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!processLine(line)) return;
      }
    }
    // Flush any remaining trailing SSE line without final newline
    if (buffer.trim()) {
      if (!processLine(buffer)) return;
    }
  } catch (err) {
    if (signal.aborted) return;
    callbacks.onError(err instanceof Error ? err.message : 'Stream interrupted.');
    return;
  }

  callbacks.onComplete({
    text: fullText || 'No text response returned. Try switching models in Settings → API & Models.',
    thinking: fullThinking,
    citations: Array.from(citationMap.values()),
    followUps: deriveFollowUps(fullText),
  });
}

function deriveFollowUps(text: string): string[] {
  if (/```/.test(text)) {
    return ['Add error handling and comments', 'Explain how this code works step by step', 'Convert this into a reusable component'];
  }
  if (/\|.+\|/.test(text)) {
    return ['Summarize the top recommendation', 'Add pricing or timeline tradeoffs', 'Explain this in simple Hinglish'];
  }
  return ['Give a practical example', 'Summarize in 3 short bullet points', 'Explain deeper step by step'];
}

export async function testGeminiConnection(settings: AppSettings): Promise<{
  ok: boolean;
  message: string;
  models?: string[];
}> {
  const discovered = await discoverGeminiModels(settings);
  return {
    ok: discovered.ok,
    message: discovered.message,
    models: discovered.models,
  };
}

export async function generateGeminiImage(options: {
  prompt: string;
  style: string;
  aspectRatio: string;
  settings: AppSettings;
}): Promise<{ dataUrl: string }> {
  const { prompt, style, aspectRatio, settings } = options;
  const key = cleanApiKey(settings.apiKey);
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  const endpoint = `${baseUrl}/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(key)}`;

  const fullPrompt = `${prompt}. Visual style: ${style}. High clarity, balanced composition, no text artifacts.`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instances: [{ prompt: fullPrompt }],
      parameters: { sampleCount: 1, aspectRatio },
    }),
  });

  if (!res.ok) {
    const msg = await readErrorMessage(res);
    throw new Error(`Imagen API error (${res.status}): ${msg}`);
  }

  const json = (await res.json()) as {
    predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }>;
  };
  const pred = json.predictions?.[0];
  if (!pred?.bytesBase64Encoded) {
    throw new Error('No image returned by Imagen API.');
  }
  const mime = pred.mimeType || 'image/png';
  return { dataUrl: `data:${mime};base64,${pred.bytesBase64Encoded}` };
}
