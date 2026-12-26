import type {
  Attachment,
  Citation,
  ComposerTools,
  Gem,
  MemoryItem,
} from '../types';
import type { StreamCallbacks } from './geminiApi';

const SAMPLE_CALCULATOR_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MAYA Calculator</title>
  <style>
    :root { --bg: #f0f4f9; --card: #ffffff; --ink: #1f1f1f; --muted: #5f6368; --btn: #e9eef6; --acc: #0b57d0; --acc-ink: #fff; }
    body.dark { --bg: #131314; --card: #1e1f20; --ink: #e3e3e3; --muted: #9aa0a6; --btn: #282a2c; --acc: #a8c7fa; --acc-ink: #062e6f; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--ink); transition: background .2s; }
    .calc { width: 300px; background: var(--card); border-radius: 24px; padding: 20px; box-shadow: 0 12px 32px rgba(0,0,0,.1); }
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 13px; color: var(--muted); }
    .toggle { border: 1px solid var(--btn); background: var(--btn); color: var(--ink); border-radius: 99px; padding: 4px 10px; cursor: pointer; font-size: 12px; }
    .display { text-align: right; padding: 14px 8px; margin-bottom: 12px; }
    .expr { font-size: 13px; color: var(--muted); min-height: 18px; }
    .val { font-size: 34px; font-weight: 600; overflow-x: auto; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    button.key { height: 52px; border: none; border-radius: 14px; background: var(--btn); color: var(--ink); font-size: 17px; font-weight: 500; cursor: pointer; }
    button.key:hover { filter: brightness(0.95); }
    button.op { background: #d3e3fd; color: #041e49; }
    body.dark button.op { background: #004a77; color: #c2e7ff; }
    button.eq { background: var(--acc); color: var(--acc-ink); grid-column: span 2; }
  </style>
</head>
<body>
  <div class="calc">
    <div class="head">
      <span>MAYA Calculator</span>
      <button class="toggle" onclick="document.body.classList.toggle('dark')">Theme</button>
    </div>
    <div class="display">
      <div class="expr" id="expr"></div>
      <div class="val" id="val">0</div>
    </div>
    <div class="grid">
      <button class="key" onclick="clr()">C</button>
      <button class="key" onclick="del()">⌫</button>
      <button class="key op" onclick="add('%')">%</button>
      <button class="key op" onclick="add('/')">÷</button>
      <button class="key" onclick="add('7')">7</button>
      <button class="key" onclick="add('8')">8</button>
      <button class="key" onclick="add('9')">9</button>
      <button class="key op" onclick="add('*')">×</button>
      <button class="key" onclick="add('4')">4</button>
      <button class="key" onclick="add('5')">5</button>
      <button class="key" onclick="add('6')">6</button>
      <button class="key op" onclick="add('-')">−</button>
      <button class="key" onclick="add('1')">1</button>
      <button class="key" onclick="add('2')">2</button>
      <button class="key" onclick="add('3')">3</button>
      <button class="key op" onclick="add('+')">+</button>
      <button class="key" onclick="add('0')">0</button>
      <button class="key" onclick="add('.')">.</button>
      <button class="key eq" onclick="calc()">=</button>
    </div>
  </div>
  <script>
    let cur = '';
    const v = document.getElementById('val');
    const e = document.getElementById('expr');
    function add(ch) { cur += ch; v.textContent = cur || '0'; }
    function clr() { cur = ''; e.textContent = ''; v.textContent = '0'; }
    function del() { cur = cur.slice(0, -1); v.textContent = cur || '0'; }
    function calc() {
      try {
        const res = Function('"use strict";return (' + cur + ')')();
        e.textContent = cur + ' =';
        cur = String(Number(res.toFixed(8)));
        v.textContent = cur;
      } catch { v.textContent = 'Error'; cur = ''; }
    }
  </script>
</body>
</html>`;

const SAMPLE_POMODORO_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Focus Timer</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f0f4f9; color: #1f1f1f; }
    .card { width: 320px; background: #fff; border-radius: 24px; padding: 28px; text-align: center; box-shadow: 0 12px 32px rgba(0,0,0,.08); }
    .modes { display: inline-flex; background: #f0f4f9; padding: 4px; border-radius: 99px; gap: 4px; margin-bottom: 22px; }
    .modes button { border: none; background: transparent; padding: 6px 14px; border-radius: 99px; cursor: pointer; font-weight: 500; color: #444746; }
    .modes button.active { background: #fff; color: #0b57d0; box-shadow: 0 1px 4px rgba(0,0,0,.1); }
    .time { font-size: 54px; font-weight: 700; letter-spacing: -2px; font-variant-numeric: tabular-nums; margin-bottom: 22px; }
    .btns { display: flex; gap: 10px; justify-content: center; }
    .primary { background: #0b57d0; color: #fff; border: none; border-radius: 99px; padding: 10px 26px; font-size: 15px; font-weight: 600; cursor: pointer; }
    .sec { background: #e9eef6; color: #1f1f1f; border: none; border-radius: 99px; padding: 10px 18px; font-size: 15px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <div class="modes">
      <button class="active" onclick="setMode(25, this)">Focus</button>
      <button onclick="setMode(5, this)">Short</button>
      <button onclick="setMode(15, this)">Long</button>
    </div>
    <div class="time" id="t">25:00</div>
    <div class="btns">
      <button class="primary" id="go" onclick="toggle()">Start</button>
      <button class="sec" onclick="reset()">Reset</button>
    </div>
  </div>
  <script>
    let mins = 25, secs = 1500, timer = null;
    const t = document.getElementById('t'), go = document.getElementById('go');
    const draw = () => t.textContent = String(Math.floor(secs/60)).padStart(2,'0') + ':' + String(secs%60).padStart(2,'0');
    function setMode(m, btn) { clearInterval(timer); timer = null; mins = m; secs = m*60; go.textContent = 'Start'; document.querySelectorAll('.modes button').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); draw(); }
    function toggle() {
      if (timer) { clearInterval(timer); timer = null; go.textContent = 'Resume'; return; }
      go.textContent = 'Pause';
      timer = setInterval(() => { if (secs > 0) { secs--; draw(); } else { clearInterval(timer); timer = null; go.textContent = 'Done'; } }, 1000);
    }
    function reset() { clearInterval(timer); timer = null; secs = mins*60; go.textContent = 'Start'; draw(); }
  </script>
</body>
</html>`;

interface DemoDraft {
  thinking: string;
  text: string;
  citations: Citation[];
  followUps: string[];
}

function buildDemoDraft(opts: {
  prompt: string;
  attachments: Attachment[];
  tools: ComposerTools;
  gem: Gem | null;
  memories: MemoryItem[];
}): DemoDraft {
  const { prompt, attachments, tools, gem, memories } = opts;
  const q = prompt.toLowerCase();
  const isHinglish =
    /\b(hai|hain|kya|kaise|mujhe|batao|samjhao|bhai|karna|karo|mein|ka|ki|ke|aur|nhi|nahi|acha|shukriya|banao|likh)\b/i.test(
      prompt,
    );

  const memNote =
    memories.length > 0
      ? `\n\n> **Saved Info applied:** ${memories.map((m) => m.text).slice(0, 3).join(' • ')}`
      : '';

  const attNote =
    attachments.length > 0
      ? `\n\n### Attached Files Detected\n${attachments
          .map(
            (a) =>
              `- **${a.name}** (${a.kind}, ${Math.max(1, Math.round(a.size / 1024))} KB)${
                a.textContent ? ` — ${a.textContent.split('\n').length} lines read` : ''
              }`,
          )
          .join('\n')}`
      : '';

  const thinking = `1. Intent detected: ${
    tools.deepResearch
      ? 'Deep Research report'
      : q.includes('calculator') || q.includes('pomodoro') || q.includes('html') || tools.canvasMode
        ? 'Interactive Canvas code generation'
        : isHinglish
          ? 'Hinglish explanation'
          : 'Structured assistant response'
  }
2. Active persona: ${gem ? gem.name : 'MAYA Default'}
3. Tools active: thinking=${tools.thinking}, webSearch=${tools.webSearch}, deepResearch=${tools.deepResearch}, canvas=${tools.canvasMode}
4. Mode: Local Demo Preview (add your Gemini API key in Settings for live Gemini 2.5 responses).`;

  // 1. Deep Research
  if (tools.deepResearch || q.startsWith('/research')) {
    const topic = prompt.replace(/^\/research\s*/i, '').trim() || 'Modern AI Coding Workflows (2026)';
    return {
      thinking,
      text: `## Deep Research Report: ${topic}

### 1. Executive Summary
This structured preview demonstrates MAYA's **Deep Research** layout. Connect your Gemini API key in **Settings → API** to run live grounded web research on **${topic}**.

### 2. Comparison Matrix

| Approach | Strength | Tradeoff | Best For |
| :--- | :--- | :--- | :--- |
| **Agentic Chat + Canvas** | Instant iteration, side-by-side preview | Requires clear prompts | Prototyping, UI & docs |
| **IDE Copilot + Tests** | Deep repo context, fast refactoring | Setup overhead | Production codebases |
| **CLI Automation Agents** | Multi-file edits & batch checks | Needs careful review | Migrations & DevOps |

### 3. Key Findings
1. **Context quality beats prompt length** — concise specs + real examples yield cleaner outputs.
2. **Fast verification loops** (live preview, unit tests, lint checks) catch bugs dramatically earlier.
3. **Human review remains critical** for security, data privacy, and architecture decisions.

### 4. Recommended Next Steps
- Start with **Canvas mode** for single-file interactive prototypes.
- Add your **Gemini API key** in Settings to turn on live Google Search grounding and citations.${memNote}`,
      citations: [
        { title: 'Google AI Studio — Gemini API Docs', url: 'https://ai.google.dev/gemini-api/docs' },
        { title: 'Gemini Grounding with Google Search', url: 'https://ai.google.dev/gemini-api/docs/grounding' },
      ],
      followUps: [
        'Turn this into an executive slide outline',
        'Explain the key tradeoffs in simple Hinglish',
        'Open a template in Canvas',
      ],
    };
  }

  // 2. Interactive Calculator / Canvas HTML Demo
  if (q.includes('calculator') || (tools.canvasMode && q.includes('calc'))) {
    return {
      thinking,
      text: `Here's a clean, single-file interactive **Calculator** with Light/Dark theme switching. Click **Preview** on the code block below to test it live right inside **MAYA Canvas**!

\`\`\`html
${SAMPLE_CALCULATOR_HTML}
\`\`\`

### What's included
- Clean Light & Dark mode toggle
- Keyboard-friendly layout with percentage, clear, and backspace
- Crisp rounded card UI with zero external dependencies${memNote}`,
      citations: [],
      followUps: [
        'Add keyboard number input support',
        'Add a calculation history drawer',
        'Convert it into a scientific calculator',
      ],
    };
  }

  // 3. Pomodoro Timer
  if (q.includes('pomodoro') || q.includes('timer')) {
    return {
      thinking,
      text: `Here's a clean, single-file **Pomodoro Focus Timer**. Click **Preview** on the code block to run it live in **Canvas**!

\`\`\`html
${SAMPLE_POMODORO_HTML}
\`\`\`

- Switch seamlessly between **Focus (25m)**, **Short Break (5m)**, and **Long Break (15m)**.
- Clean tabular numerals prevent layout jitter while counting down.${memNote}`,
      citations: [],
      followUps: ['Add a sound alert when time ends', 'Save completed focus sessions', 'Add a dark theme toggle'],
    };
  }

  // 4. API vs Webhook (Hinglish)
  if (q.includes('api') && q.includes('webhook')) {
    return {
      thinking,
      text: `### API aur Webhook mein difference (Simple Hinglish mein)

Ek real-life example se samjho — **Food Delivery App**:

| Concept | Real-life Example | Technical Meaning |
| :--- | :--- | :--- |
| **API** *(Pull)* | Tum baar-baar check karte ho: *"Order aaya kya?"* | Client server ko request bhejta hai jab data chahiye. |
| **Webhook** *(Push)* | Restaurant khud bell baja deta hai: *"Order ready hai!"* | Event hone par server khud tumhare URL ko notify karta hai. |

### Kab kya use karein?
- **API use karo** jab tumhe *on-demand* data chahiye (login, fetch profile, search products).
- **Webhook use karo** jab *real-time event* chahiye (payment successful, GitHub push, new message received).

*Demo Preview — apni Gemini API key **Settings** mein add karke live AI replies pa sakte ho.*${memNote}`,
      citations: [],
      followUps: ['Ek real payment webhook example dikhao', 'REST API aur GraphQL mein farq batao', 'Webhook ko secure kaise karte hain?'],
    };
  }

  // 5. Math / Compound Interest
  if (q.includes('compound interest') || q.includes('formula') || q.includes('quadratic')) {
    return {
      thinking,
      text: `### Simple Interest vs Compound Interest

#### Formulas
- **Simple Interest (SI):**
$$SI = \\frac{P \\times R \\times T}{100}$$

- **Compound Interest (CI):**
$$A = P \\left(1 + \\frac{R}{100}\\right)^T, \\quad CI = A - P$$

#### 5-Year Example (₹10,000 at 10% per year)

| Year | Simple Interest Total | Compound Interest Total | Extra Gain |
| :---: | :---: | :---: | :---: |
| 1 | ₹11,000 | ₹11,000 | ₹0 |
| 2 | ₹12,000 | ₹12,100 | ₹100 |
| 3 | ₹13,000 | ₹13,310 | ₹310 |
| 4 | ₹14,000 | ₹14,641 | ₹641 |
| 5 | ₹15,000 | ₹16,105 | ₹1,105 |

Notice how **compounding accelerates** every year because you earn interest on previous interest too!${memNote}`,
      citations: [],
      followUps: ['Calculate for ₹50,000 at 12% for 10 years', 'Explain SIP compounding formula', 'Explain in simple Hinglish'],
    };
  }

  // 6. General Hinglish reply
  if (isHinglish) {
    return {
      thinking,
      text: `Namaste! Main **MAYA** hoon — aapka Gemini-style AI assistant.

Aapne pucha: **"${prompt.slice(0, 120)}${prompt.length > 120 ? '…' : ''}"**${attNote}

### Abhi aap MAYA mein kya-kya try kar sakte ho:
- **Live Gemini AI:** Top-right badge ya **Settings → API** mein apni Gemini API key dalkar **Gemini 2.5 Flash / Pro** streaming start karo.
- **Canvas Mode:** Koi bhi HTML/CSS/JS app code side-by-side edit aur live **Preview** karo.
- **MAYA Live (Voice):** Headphone/Wave icon dabakar hands-free bolke baat karo (Hindi + English support!).
- **Custom Gems:** Coding Partner, Hinglish Buddy, Study Coach jaise assistants use karo ya khud ka naya Gem banao.
- **Image Studio:** Sidebar se Image Studio kholkar prompts se images banao & download karo.
- **Slash Commands:** Composer mein \`/\` type karke quick tools access karo (\`/canvas\`, \`/research\`, \`/image\`, \`/hindi\`).${memNote}

> *Note: Yeh abhi **Demo Mode** mein chal raha hai taaki aap bina kisi setup ke saare A-to-Z features test kar sakein.*`,
      citations: tools.webSearch
        ? [{ title: 'Google AI Studio — Get Gemini API Key', url: 'https://aistudio.google.com/apikey' }]
        : [],
      followUps: [
        'Build a clean interactive calculator app in a single HTML file with dark & light toggle.',
        '/research Compare top AI coding workflows in 2026',
        'Explain compound interest vs simple interest with formulas',
      ],
    };
  }

  // 7. Default English reply
  return {
    thinking,
    text: `You're currently previewing **MAYA** in **Demo Mode** (all UI & workflows work instantly with zero setup!).

**Your prompt:** _"${prompt.slice(0, 140)}${prompt.length > 140 ? '…' : ''}"_${attNote}

### How to unlock live AI answers
1. Click the **Demo Mode** pill in the top bar (or open **Settings → API**).
2. Paste your **Gemini API key** from Google AI Studio.
3. Hit **Test Connection** — MAYA will immediately stream live responses from **Gemini 2.5 Flash / Pro** with thinking traces, Google Search grounding, multimodal vision, and PDF/file analysis.

### Quick demos you can run right now
- Try **"Build a clean interactive calculator app"** to test the live **Canvas Preview**.
- Try **\`/research\`** to preview a structured **Deep Research** report with tables & citations.
- Click the **Live Voice** button in the top bar to try hands-free speech chat.${memNote}`,
    citations: tools.webSearch
      ? [{ title: 'Google AI Studio — API Keys', url: 'https://aistudio.google.com/apikey' }]
      : [],
    followUps: [
      'Build a clean interactive calculator app in a single HTML file with dark & light toggle.',
      'Mujhe API aur Webhook ke beech ka difference simple Hinglish mein samjhao.',
      'Explain compound interest vs simple interest with formulas and a 5-year example table.',
    ],
  };
}

export async function streamDemoResponse(options: {
  prompt: string;
  attachments: Attachment[];
  tools: ComposerTools;
  gem: Gem | null;
  memories: MemoryItem[];
  stream: boolean;
  signal: AbortSignal;
  callbacks: StreamCallbacks;
}): Promise<void> {
  const { prompt, attachments, tools, gem, memories, stream, signal, callbacks } = options;
  const draft = buildDemoDraft({ prompt, attachments, tools, gem, memories });

  if (draft.citations.length > 0) {
    callbacks.onCitations(draft.citations);
  }

  if (!stream) {
    callbacks.onChunk(draft.text, tools.thinking ? draft.thinking : '');
    callbacks.onComplete({
      text: draft.text,
      thinking: tools.thinking ? draft.thinking : '',
      citations: draft.citations,
      followUps: draft.followUps,
    });
    return;
  }

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const id = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => {
        clearTimeout(id);
        resolve();
      }, { once: true });
    });

  // Stream thinking trace first if enabled
  let shownThinking = '';
  if (tools.thinking) {
    const thinkChunks = draft.thinking.match(/.{1,18}/gs) ?? [];
    for (const chunk of thinkChunks) {
      if (signal.aborted) return;
      shownThinking += chunk;
      callbacks.onChunk('', shownThinking);
      await sleep(16);
    }
  }

  // Stream answer text smoothly
  const chunks = draft.text.match(/.{1,22}/gs) ?? [draft.text];
  let shownText = '';
  for (const chunk of chunks) {
    if (signal.aborted) return;
    shownText += chunk;
    callbacks.onChunk(shownText, shownThinking);
    await sleep(14);
  }

  callbacks.onComplete({
    text: draft.text,
    thinking: shownThinking,
    citations: draft.citations,
    followUps: draft.followUps,
  });
}

/**
 * Generates an artistic SVG preview rendered to a PNG-compatible data URL for Demo Mode
 * inside Image Studio when no Gemini/Imagen API key is configured.
 */
export function generateDemoArtDataUrl(prompt: string, style: string, aspectRatio: string): string {
  const dims: Record<string, [number, number]> = {
    '1:1': [768, 768],
    '16:9': [960, 540],
    '9:16': [540, 960],
    '4:3': [800, 600],
    '3:4': [600, 800],
  };
  const [w, h] = dims[aspectRatio] ?? [768, 768];

  let hash = 0;
  for (let i = 0; i < prompt.length; i++) {
    hash = (hash * 31 + prompt.charCodeAt(i)) >>> 0;
  }

  const palettes = [
    ['#0b57d0', '#38bdf8', '#e0f2fe', '#0f172a'],
    ['#0f766e', '#2dd4bf', '#ccfbf1', '#134e4a'],
    ['#1d4ed8', '#60a5fa', '#dbeafe', '#172554'],
    ['#b45309', '#fbbf24', '#fef3c7', '#451a03'],
    ['#334155', '#94a3b8', '#f1f5f9', '#0f172a'],
  ];
  const pal = palettes[hash % palettes.length];
  const cx1 = Math.round(w * (0.25 + ((hash >> 3) % 35) / 100));
  const cy1 = Math.round(h * (0.25 + ((hash >> 5) % 35) / 100));
  const cx2 = Math.round(w * (0.55 + ((hash >> 7) % 30) / 100));
  const cy2 = Math.round(h * (0.45 + ((hash >> 9) % 35) / 100));
  const r1 = Math.round(Math.min(w, h) * 0.34);
  const r2 = Math.round(Math.min(w, h) * 0.24);
  const safePrompt = prompt.slice(0, 64).replace(/[<>&"']/g, '');
  const safeStyle = style.replace(/[<>&"']/g, '');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal[3]}"/>
      <stop offset="100%" stop-color="${pal[0]}"/>
    </linearGradient>
    <radialGradient id="g1" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${pal[2]}" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="${pal[1]}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${pal[1]}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="${pal[0]}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <circle cx="${cx1}" cy="${cy1}" r="${r1}" fill="url(#g1)"/>
  <circle cx="${cx2}" cy="${cy2}" r="${r2}" fill="url(#g2)"/>
  <rect x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.7)}" width="${Math.round(w * 0.84)}" height="${Math.round(h * 0.22)}" rx="22" fill="rgba(15,23,42,0.52)"/>
  <text x="${Math.round(w * 0.12)}" y="${Math.round(h * 0.775)}" font-family="Inter,system-ui,sans-serif" font-size="${Math.round(Math.min(w, h) * 0.032)}" font-weight="600" fill="#93c5fd">DEMO PREVIEW · ${safeStyle.toUpperCase()}</text>
  <text x="${Math.round(w * 0.12)}" y="${Math.round(h * 0.835)}" font-family="Inter,system-ui,sans-serif" font-size="${Math.round(Math.min(w, h) * 0.036)}" font-weight="500" fill="#ffffff">${safePrompt}</text>
  <text x="${Math.round(w * 0.12)}" y="${Math.round(h * 0.885)}" font-family="Inter,system-ui,sans-serif" font-size="${Math.round(Math.min(w, h) * 0.025)}" fill="rgba(255,255,255,0.75)">Add Gemini API key in Settings for live Imagen 3 generation</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
