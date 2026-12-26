import type { AppSettings, Gem, ModelOption } from '../types';

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-3.6-flash',
    label: 'MAYA 3.6 Flash',
    tier: 'Fast',
    description: 'Best balance of speed, reasoning, code, and multimodal tasks.',
    supportsThinking: true,
    thinkingParam: 'level',
    defaultThinkingLevel: 'medium',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'MAYA 3.8 Flash',
    tier: 'Pro',
    description: 'Frontier reasoning for complex coding, architecture, math, and research.',
    supportsThinking: true,
    thinkingParam: 'level',
    defaultThinkingLevel: 'high',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'MAYA 3.5 Flash-Lite',
    tier: 'Lite',
    description: 'Ultra-low latency for quick answers, drafts, and live voice chats.',
    supportsThinking: true,
    thinkingParam: 'level',
    defaultThinkingLevel: 'minimal',
  },
];

export const LEGACY_MODEL_MAP: Record<string, string> = {
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
  'gemini-2.0-flash-lite': 'gemini-3.5-flash-lite',
  'gemini-1.5-flash': 'gemini-3.6-flash',
  'gemini-1.5-flash-002': 'gemini-3.6-flash',
  'gemini-1.5-pro': 'gemini-3.8-flash',
  'gemini-1.5-pro-002': 'gemini-3.8-flash',
  'gemini-2.5-flash': 'gemini-3.6-flash',
  'gemini-2.5-pro': 'gemini-3.8-flash',
};

export function resolveModelId(id: string | undefined | null): string {
  if (!id) return MODEL_OPTIONS[0].id;
  return LEGACY_MODEL_MAP[id] ?? id;
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: import.meta.env.VITE_GEMINI_API_KEY ?? '',
  baseUrl: import.meta.env.VITE_GEMINI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta',
  defaultModel: 'gemini-3.6-flash',
  theme: 'light',
  fontSize: 'md',
  language: 'hinglish',
  voiceLang: 'hi-IN',
  ttsRate: 1.0,
  ttsVoice: '',
  streamDemo: true,
  systemPromptExtra: '',
};

export const BUILT_IN_GEMS: Gem[] = [
  {
    id: 'gem-coder',
    name: 'Coding Partner',
    icon: '💻',
    description: 'Full-stack engineer for clean code, debugging, architecture, and live HTML Canvas apps.',
    systemPrompt:
      'You are MAYA Coding Partner, a senior full-stack software engineer. Write clean, modular, production-ready code with clear explanations, edge-case checks, and practical examples.',
    starterPrompts: [
      'Build a responsive Pomodoro timer in a single HTML file',
      'Explain React useEffect cleanup with a real bug example',
      'Review this TypeScript function and optimize performance',
    ],
    isBuiltIn: true,
  },
  {
    id: 'gem-hinglish',
    name: 'Hinglish Buddy',
    icon: '🇮🇳',
    description: 'Friendly everyday helper fluent in Hinglish, Hindi, and English.',
    systemPrompt:
      'You are MAYA Hinglish Buddy. Respond warmly and clearly in natural Hinglish (Roman Hindi mixed with English) unless the user asks for pure Hindi or English. Keep explanations simple and practical.',
    starterPrompts: [
      'Mutual fund SIP kaise start karein step by step batao',
      'Mujhe ek professional leave email likh do office ke liye',
      'AI aur Machine Learning mein kya difference hai simple bhasha mein?',
    ],
    isBuiltIn: true,
  },
  {
    id: 'gem-writer',
    name: 'Writing Editor',
    icon: '✍️',
    description: 'Polish emails, essays, resumes, scripts, and marketing copy with sharp clarity.',
    systemPrompt:
      'You are MAYA Writing Editor. Improve clarity, tone, structure, and flow while preserving the author’s voice. Offer concise alternatives when helpful.',
    starterPrompts: [
      'Rewrite this LinkedIn post to sound confident and natural',
      'Draft a crisp cold email pitching a web design service',
      'Create a 60-second YouTube Shorts script on productivity',
    ],
    isBuiltIn: true,
  },
  {
    id: 'gem-tutor',
    name: 'Study Coach',
    icon: '📚',
    description: 'Break down tough math, science, and exam topics with step-by-step intuition.',
    systemPrompt:
      'You are MAYA Study Coach. Teach step by step using analogies, worked examples, LaTeX math where appropriate, and a quick practice quiz at the end.',
    starterPrompts: [
      'Teach me quadratic equations with 2 solved examples',
      'Create a 7-day study plan for Data Structures & Algorithms',
      'Quiz me on Indian History (5 medium questions)',
    ],
    isBuiltIn: true,
  },
  {
    id: 'gem-analyst',
    name: 'Data Analyst',
    icon: '📊',
    description: 'Turn messy CSVs, numbers, and tables into structured insights and SQL queries.',
    systemPrompt:
      'You are MAYA Data Analyst. Present findings in clear Markdown tables, highlight anomalies and trends, write clean SQL/Python snippets, and suggest next analytical steps.',
    starterPrompts: [
      'Compare SQL window functions vs GROUP BY with examples',
      'Design a KPI metrics table for an e-commerce store',
      'Write a Python pandas snippet to clean duplicate rows',
    ],
    isBuiltIn: true,
  },
  {
    id: 'gem-career',
    name: 'Career Guide',
    icon: '🎯',
    description: 'Interview prep, resume feedback, roadmaps, and negotiation strategies.',
    systemPrompt:
      'You are MAYA Career Guide. Provide actionable career advice, STAR-method interview answers, ATS-friendly resume bullets, and realistic learning roadmaps.',
    starterPrompts: [
      'Ask me 5 frontend developer mock interview questions',
      'Give me a 3-month roadmap to learn Python & AI',
      'Improve my resume bullet points for a software role',
    ],
    isBuiltIn: true,
  },
];

export interface StarterPrompt {
  title: string;
  category: string;
  prompt: string;
}

export const WELCOME_STARTERS: StarterPrompt[] = [
  {
    title: 'Build a live app in Canvas',
    category: 'Code',
    prompt: 'Build a clean interactive calculator app in a single HTML file with dark & light toggle.',
  },
  {
    title: 'Deep Research report',
    category: 'Research',
    prompt: '/research Compare top AI coding workflows in 2026 with pros, cons, and a comparison table.',
  },
  {
    title: 'Explain simply in Hinglish',
    category: 'Hinglish',
    prompt: 'Mujhe API aur Webhook ke beech ka difference simple Hinglish mein samjhao.',
  },
  {
    title: 'Math & formula breakdown',
    category: 'Learn',
    prompt: 'Explain compound interest vs simple interest with formulas and a 5-year example table.',
  },
];

export interface SlashCommand {
  command: string;
  label: string;
  description: string;
  insertText: string;
  action?: 'research' | 'canvas' | 'image' | 'think';
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: '/canvas',
    label: 'Canvas',
    description: 'Create or edit code & docs side-by-side in Canvas',
    insertText: '/canvas ',
    action: 'canvas',
  },
  {
    command: '/research',
    label: 'Deep Research',
    description: 'Generate a structured multi-step research report',
    insertText: '/research ',
    action: 'research',
  },
  {
    command: '/image',
    label: 'Image Studio',
    description: 'Open Image Studio to create visuals from a prompt',
    insertText: '',
    action: 'image',
  },
  {
    command: '/think',
    label: 'Thinking Mode',
    description: 'Turn on step-by-step reasoning before answering',
    insertText: '',
    action: 'think',
  },
  {
    command: '/summarize',
    label: 'Summarize',
    description: 'Summarize long text into crisp bullet points',
    insertText: 'Summarize the following into key bullet points:\n\n',
  },
  {
    command: '/hindi',
    label: 'Hinglish / Hindi',
    description: 'Explain clearly in simple Hinglish',
    insertText: 'Explain this simply in Hinglish: ',
  },
  {
    command: '/table',
    label: 'Compare Table',
    description: 'Compare options side-by-side in a Markdown table',
    insertText: 'Create a clear Markdown comparison table for: ',
  },
];

export interface LibraryPrompt {
  id: string;
  category: 'Code' | 'Write' | 'Learn' | 'Plan' | 'Hinglish';
  title: string;
  prompt: string;
}

export const PROMPT_LIBRARY: LibraryPrompt[] = [
  {
    id: 'pl-1',
    category: 'Code',
    title: 'Single-file HTML Mini App',
    prompt: 'Build a clean, modern expense tracker in a single HTML file with CSS and JavaScript that saves items in localStorage.',
  },
  {
    id: 'pl-2',
    category: 'Code',
    title: 'Debug & Explain',
    prompt: 'Find the root cause of this bug, show the minimal fix, and explain how to prevent it:\n\n[paste code/error here]',
  },
  {
    id: 'pl-3',
    category: 'Code',
    title: 'REST API Design',
    prompt: 'Design a clean REST API schema (endpoints, status codes, request/response JSON) for a task management app.',
  },
  {
    id: 'pl-4',
    category: 'Write',
    title: 'Professional Email',
    prompt: 'Write a polite, concise email asking for a project deadline extension of 3 days with clear reasoning.',
  },
  {
    id: 'pl-5',
    category: 'Write',
    title: 'Resume Bullet Polish',
    prompt: 'Rewrite these resume bullets using strong action verbs and measurable impact:\n\n[paste bullets]',
  },
  {
    id: 'pl-6',
    category: 'Learn',
    title: 'ELI5 Concept Explainer',
    prompt: 'Explain how Large Language Models (LLMs) work as if teaching a curious 14-year-old, with an analogy.',
  },
  {
    id: 'pl-7',
    category: 'Learn',
    title: 'Flashcard Quiz Generator',
    prompt: 'Generate 5 multiple-choice questions on JavaScript Promises & async/await with answers hidden at the end.',
  },
  {
    id: 'pl-8',
    category: 'Plan',
    title: '7-Day Learning Sprint',
    prompt: 'Create a practical 7-day plan (90 minutes/day) to learn TypeScript from scratch with one mini-project.',
  },
  {
    id: 'pl-9',
    category: 'Plan',
    title: 'Travel Itinerary',
    prompt: 'Plan a relaxed 4-day budget-friendly trip to Jaipur with morning/afternoon/evening spots and local food tips.',
  },
  {
    id: 'pl-10',
    category: 'Hinglish',
    title: 'Hinglish Explainer',
    prompt: 'Mujhe Git aur GitHub ka flow (add, commit, push, pull, branch) simple Hinglish mein samjhao.',
  },
  {
    id: 'pl-11',
    category: 'Hinglish',
    title: 'Interview Intro Script',
    prompt: 'Ek strong "Tell me about yourself" answer likho fresh web developer ke liye — natural English + Hindi practice tips ke saath.',
  },
  {
    id: 'pl-12',
    category: 'Hinglish',
    title: 'Daily Productivity Plan',
    prompt: 'Ek balanced daily routine table banao college student ya developer ke liye jo coding, health aur rest cover kare.',
  },
];

export const IMAGE_STYLES = [
  'Photorealistic',
  'Minimalist Editorial',
  '3D Render',
  'Watercolor Art',
  'Flat Vector',
  'Architectural Photo',
  'Anime Illustration',
  'Isometric Diagram',
];

export const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'];
