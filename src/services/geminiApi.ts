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
  const baseUrl = (settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/models/${encodeURIComponent(model.id)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(settings.apiKey.trim())}`;

  const contents = history
    .filter((m) => m.role === 'user' || (m.role === 'assistant' && m.content.trim() && !m.error))
    .slice(-24) // keep context manageable
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: messageToGeminiParts(m),
    }));

  const generationConfig: Record<string, unknown> = {
    temperature: tools.deepResearch ? 0.45 : 0.7,
    maxOutputTokens: tools.deepResearch ? 8192 : 4096,
  };

  if (tools.thinking && model.supportsThinking) {
    generationConfig.thinkingConfig = {
      includeThoughts: true,
      thinkingBudget: model.defaultThinkingBudget ?? 2048,
    };
  }

  const body: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction({ gem, memories, settings, tools }) }],
    },
    contents,
    generationConfig,
  };

  if (tools.webSearch || tools.deepResearch) {
    body.tools = [{ google_search: {} }];
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal.aborted) return;
    callbacks.onError(err instanceof Error ? err.message : 'Network request failed.');
    return;
  }

  if (!response.ok) {
    let detail = `Gemini API error (${response.status})`;
    try {
      const json = (await response.json()) as { error?: { message?: string } };
      if (json.error?.message) detail = json.error.message;
    } catch {
      // ignore parse failure
    }
    callbacks.onError(detail);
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

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        let parsed: {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string; thought?: boolean }>;
            };
            groundingMetadata?: {
              groundingChunks?: Array<{
                web?: { uri?: string; title?: string };
              }>;
            };
          }>;
          error?: { message?: string };
        };

        try {
          parsed = JSON.parse(payload);
        } catch {
          continue;
        }

        if (parsed.error?.message) {
          callbacks.onError(parsed.error.message);
          return;
        }

        const candidate = parsed.candidates?.[0];
        const parts = candidate?.content?.parts ?? [];
        for (const part of parts) {
          if (!part.text) continue;
          if (part.thought) {
            fullThinking += part.text;
          } else {
            fullText += part.text;
          }
        }

        const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
        let foundNewCitation = false;
        for (const chunk of chunks) {
          const url = chunk.web?.uri;
          if (url && !citationMap.has(url)) {
            citationMap.set(url, {
              title: chunk.web?.title || new URL(url).hostname,
              url,
            });
            foundNewCitation = true;
          }
        }
        if (foundNewCitation) {
          callbacks.onCitations(Array.from(citationMap.values()));
        }

        callbacks.onChunk(fullText, fullThinking);
      }
    }
  } catch (err) {
    if (signal.aborted) return;
    callbacks.onError(err instanceof Error ? err.message : 'Stream interrupted.');
    return;
  }

  callbacks.onComplete({
    text: fullText || 'No text response returned. Try another prompt or check the selected model.',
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

export async function testGeminiConnection(settings: AppSettings): Promise<{ ok: boolean; message: string }> {
  const key = settings.apiKey.trim();
  if (!key) {
    return { ok: false, message: 'Please enter a Gemini API key first.' };
  }
  const baseUrl = (settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  try {
    const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(key)}`);
    if (!res.ok) {
      let msg = `Connection failed (HTTP ${res.status})`;
      try {
        const data = (await res.json()) as { error?: { message?: string } };
        if (data.error?.message) msg = data.error.message;
      } catch {
        // ignore
      }
      return { ok: false, message: msg };
    }
    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    const count = data.models?.length ?? 0;
    return { ok: true, message: `Connected! ${count} Gemini models available.` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Network error.' };
  }
}

export async function generateGeminiImage(options: {
  prompt: string;
  style: string;
  aspectRatio: string;
  settings: AppSettings;
}): Promise<{ dataUrl: string }> {
  const { prompt, style, aspectRatio, settings } = options;
  const baseUrl = (settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(settings.apiKey.trim())}`;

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
    let msg = `Imagen API error (${res.status})`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json.error?.message) msg = json.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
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
