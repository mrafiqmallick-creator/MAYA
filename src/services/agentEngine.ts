import type {
  AgentRun,
  AgentStep,
  AppSettings,
  Gem,
  MemoryItem,
  ModelOption,
} from '../types';
import { streamGeminiResponse } from './geminiApi';
import { uid } from '../utils/id';

const AGENT_HISTORY_KEY = 'maya_v1_agent_runs';

export interface AssistantTemplate {
  id: string;
  label: string;
  icon: string;
  description: string;
  placeholder: string;
  systemGoal: string;
}

export const ASSISTANT_TEMPLATES: AssistantTemplate[] = [
  {
    id: 'asst-email',
    label: 'Email & Reply Pro',
    icon: '✉️',
    description: 'Draft polished emails, follow-ups, or polite declines in seconds.',
    placeholder: 'e.g., Write a follow-up email to a client after sending a website quote',
    systemGoal: 'Draft a crisp, professional email with subject line, body, and one shorter alternative.',
  },
  {
    id: 'asst-study',
    label: 'Study & Exam Coach',
    icon: '🎓',
    description: 'Turn any syllabus topic into notes, formulas, and a quick quiz.',
    placeholder: 'e.g., Operating Systems deadlocks — explain with examples & 5 MCQs',
    systemGoal: 'Create concise revision notes, real-world analogy, key formulas/points, and a 5-question practice quiz with answers.',
  },
  {
    id: 'asst-code',
    label: 'Code Reviewer',
    icon: '🛠️',
    description: 'Audit code for bugs, security risks, and cleaner architecture.',
    placeholder: 'Paste your code or describe the bug you want fixed…',
    systemGoal: 'Review for bugs, edge cases, performance, and readability. Provide the improved code and concise bullet rationale.',
  },
  {
    id: 'asst-biz',
    label: 'Startup & Business Planner',
    icon: '🚀',
    description: 'Validate ideas, pricing, target audience, and launch checklist.',
    placeholder: 'e.g., Validate a ₹99/month AI resume helper app for Indian college students',
    systemGoal: 'Provide a structured validation brief: Target Audience, Value Prop, Pricing, Risks, and 7-day MVP launch steps.',
  },
  {
    id: 'asst-hinglish',
    label: 'Hinglish Communicator',
    icon: '🇮🇳',
    description: 'Translate, simplify, or rewrite any message in natural Hinglish.',
    placeholder: 'Paste text to convert into clear Hinglish / Hindi / English…',
    systemGoal: 'Rewrite clearly in natural Hinglish (Roman Hindi + English) plus a crisp English version.',
  },
  {
    id: 'asst-meeting',
    label: 'Notes to Action Items',
    icon: '✅',
    description: 'Convert messy meeting notes into decisions, owners, and deadlines.',
    placeholder: 'Paste raw notes or voice transcript here…',
    systemGoal: 'Extract Summary, Key Decisions, and an Action Items Markdown table with Owner, Task, Priority, and Next Step.',
  },
];

export const AGENT_GOAL_PRESETS = [
  'Launch a clean personal portfolio website in 7 days',
  'Create a 30-day YouTube Shorts growth plan for tech & AI',
  'Build an execution roadmap for a ₹99 SaaS micro-product in India',
  'Design a 14-day Full-Stack Web Dev interview prep sprint',
];

export function loadAgentRuns(): AgentRun[] {
  try {
    const raw = localStorage.getItem(AGENT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AgentRun[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAgentRuns(runs: AgentRun[]): void {
  try {
    localStorage.setItem(AGENT_HISTORY_KEY, JSON.stringify(runs.slice(0, 20)));
  } catch {
    // ignore quota errors
  }
}

export function buildAgentPlan(goal: string): AgentStep[] {
  return [
    {
      id: uid('st'),
      title: '1. Clarify Goal & Scope',
      instruction: `Define clear success criteria, assumptions, target audience, and constraints for the goal: "${goal}". Output concise bullets.`,
      output: '',
      status: 'pending',
    },
    {
      id: uid('st'),
      title: '2. Research & Strategy',
      instruction: `Create the recommended strategy, key tools/stack, and a crisp Markdown comparison table of approaches for: "${goal}".`,
      output: '',
      status: 'pending',
    },
    {
      id: uid('st'),
      title: '3. Actionable Execution Plan',
      instruction: `Produce a concrete step-by-step execution checklist with timeline, deliverables, and exact first actions for: "${goal}".`,
      output: '',
      status: 'pending',
    },
    {
      id: uid('st'),
      title: '4. Quality Check & Risks',
      instruction: `Identify top 3 risks, common mistakes to avoid, and a final verification checklist to ensure "${goal}" succeeds.`,
      output: '',
      status: 'pending',
    },
  ];
}

function buildDemoStepOutput(goal: string, stepIndex: number): string {
  if (stepIndex === 0) {
    return `### Scope & Success Criteria\n- **Primary Goal:** ${goal}\n- **Target Outcome:** Clear, shippable deliverable ready for real users.\n- **Key Constraints:** Focus on high-impact essentials first (MVP mindset), fast feedback loops.\n- **Success Metric:** Working milestone completed & verified within the planned timeline.`;
  }
  if (stepIndex === 1) {
    return `### Recommended Strategy\n\n| Option | Effort | Impact | Best When |\n| :--- | :---: | :---: | :--- |\n| **Lean MVP First** | Low | High | Launching quickly & gathering real feedback |\n| **Full Custom Build** | High | High | Long-term scale with stable requirements |\n| **Hybrid Automation** | Medium | High | Combining AI templates with manual polish |\n\n**Agent Recommendation:** Start with **Lean MVP First**, validate with 5–10 real users, then scale features.`;
  }
  if (stepIndex === 2) {
    return `### Step-by-Step Execution Checklist\n1. **Day 1 — Setup:** Define core deliverable structure and prepare assets/tools.\n2. **Day 2–3 — Core Build:** Complete the primary user-facing flow end-to-end.\n3. **Day 4 — Polish & Edge Cases:** Improve clarity, mobile responsiveness, and error handling.\n4. **Day 5 — Test & Share:** Gather feedback from early users and fix top 3 friction points.\n5. **Day 6–7 — Launch:** Publish cleanly, track key metrics, and document next iteration.\n\n*Tip: Connect your Gemini API key in Settings for custom live Agent outputs tailored to your exact context.*`;
  }
  return `### Risk Audit & Verification\n- **Scope Creep:** Cut optional extras until the core goal works reliably.\n- **Quality Gaps:** Test on mobile + desktop before sharing publicly.\n- **Missing Feedback Loop:** Add a simple way for users to report bugs or request improvements.\n\n**Final Check:** Ready to export this report to **Chat** or **Canvas**!`;
}

export async function runAgentStep(params: {
  goal: string;
  step: AgentStep;
  stepIndex: number;
  previousOutputs: string;
  settings: AppSettings;
  model: ModelOption;
  gem: Gem | null;
  memories: MemoryItem[];
  signal: AbortSignal;
  onChunk: (text: string) => void;
}): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const { goal, step, stepIndex, previousOutputs, settings, model, gem, memories, signal, onChunk } = params;

  if (settings.apiKey.trim()) {
    const prompt = [
      `You are MAYA Autonomous AI Agent executing step "${step.title}" for the user's goal.`,
      `GOAL: ${goal}`,
      previousOutputs ? `PREVIOUS STEP CONTEXT:\n${previousOutputs.slice(-2400)}` : '',
      `CURRENT STEP TASK: ${step.instruction}`,
      'Respond directly with clean, actionable Markdown.',
    ]
      .filter(Boolean)
      .join('\n\n');

    return new Promise((resolve) => {
      void streamGeminiResponse({
        history: [{ id: uid('ag'), role: 'user', content: prompt, createdAt: Date.now() }],
        settings,
        model,
        gem,
        memories,
        tools: { thinking: false, webSearch: false, deepResearch: false, canvasMode: false },
        signal,
        callbacks: {
          onChunk: (txt) => onChunk(txt),
          onCitations: () => undefined,
          onComplete: (res) => resolve({ ok: true, text: res.text }),
          onError: (err) => resolve({ ok: false, error: err }),
        },
      });
    });
  }

  // Smooth local demo step streaming
  const demoText = buildDemoStepOutput(goal, stepIndex);
  const chunks = demoText.match(/.{1,24}/gs) ?? [demoText];
  let acc = '';
  for (const ch of chunks) {
    if (signal.aborted) return { ok: false, error: 'Stopped by user.' };
    acc += ch;
    onChunk(acc);
    await new Promise<void>((r) => setTimeout(r, 14));
  }
  return { ok: true, text: demoText };
}
