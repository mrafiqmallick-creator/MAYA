# MAYA — Gemini-Style AI Assistant (A to Z)

**MAYA** is a full-featured, Gemini-inspired AI workspace built with **React + TypeScript + Vite + Vanilla CSS**. It works immediately out of the box in **Demo Mode**, and unlocks full live AI responses the moment you add your **Gemini API key** in Settings (or `.env`).

## Features

- **Streaming AI Chat** — Real-time SSE streaming from `gemini-2.5-flash`, `gemini-2.5-pro`, and `gemini-2.0-flash` (plus smooth Hinglish/English Demo Mode)
- **Thinking / Reasoning Trace** — Toggleable step-by-step thinking mode with collapsible thought accordion
- **Web Search Grounding & Citations** — Enable Google Search grounding and view clickable source chips
- **Deep Research Mode** — Structured multi-section reports with comparison tables and summaries
- **Side-by-Side Canvas** — Edit code/HTML/SVG/Markdown alongside a live sandboxed iframe preview with quick AI refinement buttons & file download
- **Gems (Custom AI Assistants)** — 6 built-in Gems (Coding Partner, Hinglish Buddy, Writing Editor, Study Coach, Data Analyst, Career Guide) + create/edit/delete your own
- **Multimodal Input** — Drag-and-drop, file picker, clipboard paste, and **Camera Capture** for images, PDFs, code, CSV, Markdown, and audio
- **Voice & MAYA Live** — Speech-to-Text mic input (`hi-IN`, `en-IN`, `en-US`, etc.), Read Aloud (TTS) on every reply, and full-screen **MAYA Live** orb voice conversation mode
- **Image Studio** — Generate visuals with **Imagen 3** (live API key) or local artistic Demo previews, with gallery management, download, and insert-to-chat
- **Rich Markdown, Math & Code** — GitHub-flavored Markdown, KaTeX equations (`$...$` / `$$...$$`), `highlight.js` syntax highlighting, copy & Preview/Canvas buttons
- **Prompt Branching & Editing** — Edit any user message to re-run, regenerate drafts with `< 1/2 >` version switching, feedback thumbs, follow-up chips
- **Saved Info (Memory)** — Persistent personal facts & preferences injected automatically into every conversation
- **Slash Commands & Shortcuts** — `/canvas`, `/research`, `/image`, `/think`, `/summarize`, `/hindi`, `/table` + `Ctrl+K` search, `Alt+N` new chat, `Esc` stop/close
- **Themes, Export & Privacy** — Light/Dark/System themes, font sizing, chat export (`.md`, `.json`, Print PDF), full backup export/import JSON, all stored locally in your browser

## Quick Start

```bash
npm install
npm run dev
```

To enable live Gemini API responses:
1. Get a free key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Click **Demo Mode** (top bar) → **Settings → API & Models**, paste your key, and click **Test Connection**.
   *(Or copy `.env.example` to `.env` and set `VITE_GEMINI_API_KEY`.)*

## Production Build

```bash
npm run build
npm run preview
```

## Accounts, Plans, India UPI (₹99 Lifetime) & Owner Approval

- **Register, Login, Forgot & Change Password:** Full account flow with per-user salted SHA-256 password hashing and security-question recovery.
- **Free Plan (₹0):** 20 messages/day, Flash models, 6 built-in Gems, 2 Image Studio generations/day, up to 3 Saved Info facts, Markdown export.
- **Lifetime Premium (₹99 one-time — permanent lock):**
  - **AI Assistant Pro** (Email Pro, Study Coach, Code Reviewer, Business Planner, Hinglish Communicator, Notes → Action Items)
  - **Autonomous AI Agent** (Multi-step Goal Planner & Executor with live progress, copy, Save to Chat, Canvas export, and run history)
  - Unlimited chat, `MAYA 2.5 Pro`, Deep Research, Google Search grounding, custom Gems, unlimited Image Studio & Canvas AI refine, JSON/PDF export & full backups.
- **One-Time Purchase Lock (No Re-Buy):** Once a user's email has an approved Lifetime Premium plan (or while a payment is pending), the checkout form is permanently locked with a **Purchased — Lifetime Active** badge and downloadable receipt.
- **Original UPI Checkout (`8092024496@ybl`):** Real scannable UPI QR code and `upi://pay` deep link for ₹99. Submitting a 12-digit UTR sets the request to **Pending Owner Approval** — zero fake auto-unlock.
- **Owner Free Access (`mrafiqmallick@gmail.com`):** Registering/logging in with the owner email grants automatic free Lifetime access and unlocks the **Owner Approval Panel** (UTR check, approve/reject/revoke, manual grant, optional SHA-256 passcode lock, CSV export).

> **Important:** In this frontend-only build, auth hashes, payment requests, and approvals live in browser `localStorage` (single-device). For real multi-device users, email OTP password resets, and tamper-proof payment locks, connect Firebase Auth + Firestore (or a server-side payment gateway like Razorpay/Cashfree with webhooks).

> **Note:** API keys entered in Settings are stored only in your browser's `localStorage` and are never included when exporting backups.
