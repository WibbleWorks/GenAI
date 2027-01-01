# Generative AI & Machine Learning Course

**Project knowledge wiki:** [`wiki/index.md`](wiki/index.md) — compiled architecture and domain context.

An interactive, browser-based AI/ML course covering foundations, applied ML, deep learning, LLM systems, and a research-topics tier on agents, capstones, and the frontier map. Real Python execution in the browser via Pyodide; 30 lessons; 171 quiz questions (5–8 per lesson; multiple-choice, mcq-code spot-the-bug, code-completion and ordering types); 4 capstone projects with rubrics; spaced review, offline PWA support, per-lesson freshness badges, a downloadable completion certificate, in-app rubric self-grading, .ipynb notebook export and per-block provider variants. Quantum-AI is a standalone track in `quantum-course/` (theoretical/contested, per-claim citations).

> **Status:** 30 lessons across 5 levels, 171 quiz questions (5–8 per lesson, all shuffled with review mode, four question types), 4 end-to-end capstone projects with rubrics, 15 interactive animations (incl. the MCP message-flow trace and red-team trace), spaced-repetition review, offline PWA support (incl. cached Pyodide lab), weekly freshness bot + UI badges, downloadable completion certificate. See `docs/CRITICAL_REVIEW.md`, `docs/REMEDIATION_LOG.md`, `docs/CONTENT_ROADMAP.md`, `docs/CONTENT_MODEL.md`.

## Course Overview

The course is organized as a 5-level ladder. Each lesson has written content, an interactive animation/visualizer, and a knowledge-check quiz. Lessons are sequentially numbered 1-30. Lesson JSON files (`lessons/<level>/<id>.json`) are the single source of truth; `lessons-fallback.js` is generated as the offline fallback.

### Learning Path

**Level 1: AI & ML Foundations** (Beginner)
1. Introduction to AI
2. Introduction to ML
3. Neural Networks Intro
4. Responsible AI & Ethics
5. Math Refresher
6. AI-Assisted Engineering

**Level 2: Applied Machine Learning** (Intermediate)
7. Hands-on scikit-learn
8. MLOps Basics

**Level 3: Deep Learning & Transformers** (Advanced)
9. Hands-on TensorFlow
10. Hands-on Transformers
11. Embeddings & Vector Spaces
12. Transfer Learning
13. Multimodal LLMs
14. Local & On-Device Models

**Level 4: LLM Systems & Applications** (Expert)
15. Prompt Engineering
16. Reasoning Models & Test-Time Compute
17. RAG & Vector Databases
18. Fine-tuning & PEFT
19. LLM Evaluation
20. LLM Ops: Observability, Evals in CI, and Incident Response
21. Hands-on LangChain
22. Frontier Topics Map

**Level 5: Research Topics** (Research)
23. Building AI Agents
24. MCP: Connecting Agents to the Real World
25. LangGraph: Durable Agents
26. AI Security & Red-Teaming
27. Capstone: Mini RAG Chatbot
28. Capstone: Fine-tune a Small Model
29. Capstone: Build an Agent with Tools
30. Capstone: MCP-Connected Agent

## Features

### Interactive Learning
- **Adaptive Quizzes**: 5–8 questions per lesson, **60% pass threshold** (for 5-question quizzes the score ladder is 0/20/40/60/80/100 — all achievable; 6- and 8-question quizzes use their own even steps), four question types (multiple-choice, `mcq-code` spot-the-bug, `code-completion` with a normalized blank, `ordering` with keyboard-accessible Up/Down buttons and `aria-live` announcements). Every type scores 0/1 per question; question and option order shuffled per attempt to prevent memorization (Roadmap T5.7).
- **End-of-quiz Review mode** (Roadmap T5.8): see every question, your pick, the correct answer, and the explanation per question.
- **JSON-only lessons (D6)**: lessons are authored directly as JSON; `scripts/extract-lessons.mjs` validates them and regenerates `lessons/manifest.json` + the offline fallback bundle. The service worker caches both JSON and fallback for offline use.
- **Spaced review (C3)**: missed quiz questions enter a queue with SM-2-lite intervals (1 / 3 / 7 days); the sidebar **Review** surface shows what is due and starts a review quiz from those exact questions (persisted in progress/export/import/Supabase).
- **Offline PWA (C4)**: installable manifest + service worker precache the app shell and all 30 lesson JSON files; Pyodide runtime/packages are cached on demand under a versioned cache. An **“Offline ready”** indicator shows when the cache is active; reloading offline still renders the course and runs the Pyodide lab.
- **Capstone self-grade rubrics (C6)**: each capstone lesson renders its 5×4 REVIEWER rubric (pass ≥14/20 with ≥3 per row) with per-row evidence links; self-scores persist in progress — 4/4 capstones earn **Portfolio-Complete+** (3/3 base tier grandfathered).
- **Notebook export (C7)**: per-lesson **📓 Export .ipynb** builds an nbformat v4 notebook from the lesson's code blocks (Python cells; JS gets `%%javascript`; provider variant respected).
- **Provider toggle (C8)**: the sidebar "Code examples" selector swaps variant-bearing blocks between OpenAI-compatible, Anthropic and Ollama; Copy / Open in Colab / .ipynb export use the active variant.
- **Confidence Tracking**: monitors learning progress and confidence levels; mastered = confidence >= 80.
- **Resume**: the course remembers the last lesson you viewed and reopens it on reload.
- **Freshness badges (C1)**: every lesson shows a “✓ verified YYYY-MM” chip in the sidebar and lesson header — green under 6 months, amber 6–12 months, red after 12 (or when unverified). A weekly GitHub Actions bot opens/updates issues for critical lessons and posts non-blocking advisories on PRs that touch stale lessons.
- **Certificate of completion (C5)**: the completion modal renders a PNG certificate (name, date, track, lesson count, average score, submitted capstones) client-side — no server or verification theater. `certificateIssuedAt` is stored in progress.
- **“Was this lesson useful?” (C9)**: local-only thumbs up/down counter per lesson (never synced), included in progress export to feed the quarterly audit.

### Interactive Labs & Animations
- **Interactive AI Lab**: a code editor that runs **real Python in your browser via Pyodide** (numpy, pandas, scikit-learn, scipy supported). For TensorFlow, PyTorch, Transformers, quantum SDKs, and LangChain, falls back to a clearly labeled simulated preview with an "Open in Colab" link.
- **Animations**: 15 types — AI timeline, ML workflow, NN visualizer, classification boundary, clustering, NN trainer, transformer visualizer, LLM inference, agent simulator, **gradient descent playground** (LR/momentum/optimizer sliders), **build-a-transformer step-through**, **bias dashboard** (per-slice metrics), **2D loss-landscape contour**, **MCP message flow** (agent ↔ client ↔ server trace), and **red-team trace** (attack → control → verdict across four scenarios). All implemented with controls.
- **Mobile-friendly**: quiz and animations remain reachable on tablet and mobile via a slide-in nav drawer (Roadmap P15/P16 fix).
- **Reduced motion (C9)**: `prefers-reduced-motion` turns animation loops and auto-play into single static frames (timeline jumps to the final era, auto-gradient steps once, CSS transitions disabled).

### Per-code-block actions (Roadmap T3.5)
- Every code example in every lesson now has a **📋 Copy** button and a **☁️ Open in Colab** button. Open-in-Colab copies the code to your clipboard and opens a fresh Colab notebook - paste and run.

### Practical Examples
- **Version-pinned code samples**: every `pip install` is enforced by `scripts/lint-version-pinning.js`; each block has a "Last verified: YYYY-MM" stamp.
- **AI security & red-teaming (Lesson 26)**: OWASP Top 10 for LLM Applications 2026 + OWASP Agentic Top 10 2026 deep dives and a scored red-team artifact for the capstone agent (`expected/redteam.json` tags each case with `control` + `owasp`; `--report` writes JSON).
- **Modern APIs**: LangChain >=1.0 (`create_agent`, LCEL, `langchain_openai`, `invoke`), MCP Python SDK v2 (`MCPServer`, `mcp.Client`; 2026-07-28 stateless protocol) + `langchain.mcp` `MCPAdapter` (beta, `langchain[mcp]>=1.4.0`), Qiskit >=1.1 (`qiskit_aer`, `FidelityQuantumKernel`), HuggingFace `max_new_tokens`, Pyodide 0.26.2 runtime.
- **Cloud guides surfaced**: Colab, SageMaker, Vertex AI, Azure ML, IBM Quantum, Amazon Braket, Google Quantum, Azure Quantum (was dead code in Phase 1; rendered into lessons in Phase 8).

## Supported Libraries & Frameworks

### Classical AI/ML
- **scikit-learn** >= 1.5 - Classic machine learning algorithms
- **TensorFlow** >= 2.16 - Deep learning with Keras
- **PyTorch** - Meta's deep learning framework
- **HuggingFace Transformers** >= 4.51 - NLP and multimodal models
- **LangChain** >= 1.0 - LLM application framework (LCEL, `create_agent`)
- **MCP** - Model Context Protocol Python SDK v2 (`MCPServer`, `mcp.Client`) + `langchain.mcp` `MCPAdapter` (beta; legacy `langchain-mcp-adapters` is archived); stdlib server/client example in `examples/mcp/`

### Quantum Computing
- **Qiskit** >= 1.1 - IBM's quantum framework with ML extensions
- **PennyLane** >= 0.37 - Xanadu's quantum ML framework
- **TensorFlow Quantum** - Google's quantum deep learning library
- **Cirq** >= 1.4 - Google's quantum framework for NISQ devices

## Cloud Platforms

### Classical AI Cloud
- Google Colab, Amazon SageMaker, Google Vertex AI, Azure Machine Learning

### Quantum Cloud
- IBM Quantum (Qiskit Runtime, SamplerV2), Amazon Braket, Google Quantum AI, Azure Quantum

## File Structure

```
GenAI/
├── index.html              # Main course interface
├── styles.css              # Course styling and theme
├── freshness.js            # Shared “last verified” classifier (UI badges + bot)
├── certificate.js          # Client-side canvas completion certificate (PNG)
├── usefulness.js           # Local-only per-lesson usefulness counter
├── review-queue.js         # Spaced-repetition queue (SM-2-lite: 1/3/7 days)
├── rubric.js               # Capstone 5×4 self-grade rubrics (C6)
├── notebook.js             # nbformat v4 .ipynb builder (C7)
├── provider-toggle.js      # Per-code-block provider variants (C8)
├── lessons-fallback.js     # Generated offline fallback from lessons/*.json (D6)
├── pwa.js                  # Service-worker registration + offline status
├── sw.js                   # Service worker: app shell + lessons + Pyodide runtime cache
├── manifest.webmanifest    # PWA manifest (+ icons/icon.svg)
├── ai-animations.js        # 15 animation types
├── quiz-system.js          # Adaptive quiz: 4 question types, shuffle + review mode
├── course-data.js          # Foundations lessons (1-5)
├── practical-examples.js   # Interactive lab (AILab), labCheck/capstone widgets (no lesson bodies)
├── examples/mcp/           # Stdlib MCP stdio server + client + official-SDK interop smoke (CI)
├── main.js                 # Course controller, resume, placement test, learning paths, progress export/import
├── auth.js                 # Social login (Google/GitHub/email) + server-side progress sync via Supabase
├── auth-config.example.json # Template for Supabase config (copy to auth-config.json, gitignored)
├── README.md               # This file
├── docs/                   # Architecture, review, roadmap, schema, sustainability process
├── lessons/                # Source of truth: one JSON per lesson + manifest
├── scripts/                # CI: pin lint, schema/manifest/loader tests, freshness bot, unit tests (CI wiring)
├── tests/                  # Browser smoke + axe-core accessibility + offline reload test
└── .github/workflows/      # CI pipeline (syntax + version-pin + schema + smoke + a11y) + freshness.yml (weekly audit + PR advisory)
```

## Getting Started

1. **Open the Course**: Open `index.html` in any modern browser (Chrome, Firefox, Safari, Edge)
2. **Navigate**: Use the sidebar (or the ☰ menu on mobile) to explore levels and lessons
3. **Interact**: Try the animations, the interactive lab, and the code examples
4. **Test Yourself**: Complete the knowledge check at the end of each lesson
5. **Reinforce**: The system identifies weak areas and suggests review material
6. **Resume**: Close the tab and come back - you'll pick up where you left off

## Progress Tracking

The course tracks, in `localStorage`:
- Completed lessons
- Quiz scores and mastery levels (confidence >= 80 = mastered)
- Time spent learning
- Confidence levels per topic
- The last lesson you viewed (for resume)

## Technical Requirements

- **Browser**: Chrome, Firefox, Safari, or Edge (latest versions)
- **Internet**: Required only for cloud platform links (Colab, IBM Quantum, etc.)
- **Python**: Recommended for running code locally (Python 3.11+ — LangChain 1.x requires it; course CI uses 3.12)

## Capstone projects

The course ships with four end-to-end capstone projects, each with scaffolded code, a rubric, and a "Definition of Done":

| Lesson | Title | Vertical |
|--------|-------|----------|
| 27 | **Mini RAG Chatbot** | Ingest → chunk → embed → index → retrieve → MMR rerank → cite → serve (FastAPI) → eval (Ragas) |
| 28 | **Fine-tune a Small Model** | Data prep → QLoRA training → merge adapter → eval base vs fine-tuned → model card |
| 29 | **Build an Agent with Tools** | Define tools → create_agent + middleware → defense-in-depth safety → observability traces → red-team adversarial set (19 cases) |
| 30 | **MCP-Connected Agent** | Stdlib MCP server → client agent → out-of-model approval gate → traces → golden-set eval → red-team (14 cases) |

Every capstone has a 5-row×4-level self-grade rubric (≥14/20 with ≥3 every row to pass) rendered in-app, and a 5–6-question quiz. Passing all four (≥14/20 with ≥3 on every row) earns **Portfolio-Complete+** (the 3-capstone tier is grandfathered).

## Quality gates in CI

`.github/workflows/ci.yml` runs on every push/PR:
1. **Syntax check** — `node --check` on every JS source file.
2. **Version-pin lint** — `scripts/lint-version-pinning.js` flags any unpinned `pip install`.
3. **Smoke test** — `tests/smoke.mjs` boots the course headlessly (via Playwright when installed), renders every lesson, runs every quiz end-to-end, and starts every animation. Exits non-zero on any failure.

Run locally without Playwright:
```bash
python3 -m http.server 8765 &
node tests/smoke.mjs
```

## Progress persistence

Progress is stored in three layers (defense in depth):

1. **localStorage** — always works, even offline. Survives browser restarts but NOT "clear browsing data" / CCleaner.
2. **Export/import** — 💾 menu in the header lets users download a JSON backup and reload it later. CCleaner defense.
3. **Server-side sync** (optional) — if `auth-config.json` is present, users can sign in with Google, GitHub, or email OTP. Progress is stored in Supabase (PostgreSQL) and synced automatically on every save. Works across devices and browsers. See `docs/PROGRESS_ARCHITECTURE.md` for setup.

Without `auth-config.json`, the course runs in localStorage-only mode with the export/import bridge. No breaking change.

## Honest Limitations

This course is honest about what it doesn't cover:

- The **Pyodide runtime** supports scikit-learn / numpy / pandas / scipy. Lessons using TensorFlow / PyTorch / Transformers / quantum SDKs / cloud clients fall back to a clearly-labeled simulated preview with "Open in Colab" for real execution.
- **Server-side progress sync** requires a Supabase project (see `docs/PROGRESS_ARCHITECTURE.md`). Without it, progress is localStorage-only with the export/import bridge.
- **Content pipeline is JSON-only (D6):** `lessons/<level>/<id>.json` are the single source of truth; `lessons/manifest.json` and the offline fallback `lessons-fallback.js` are generated from them (`scripts/extract-lessons.mjs`, `--check` in CI). The service worker caches both JSON and fallback for offline use.
- See `docs/IMPLEMENTATION_PLAN_2026-12.md` for the current plan (supersedes `docs/CONTENT_ROADMAP.md` for new work).

## Documentation

| Document | What it covers |
|----------|---------------|
| `docs/CRITICAL_REVIEW.md` | The original critical review (70+ findings with severity) |
| `docs/REMEDIATION_LOG.md` | Every fix applied across 14 phases, with verification |
| `docs/CONTENT_ROADMAP.md` | The 6-tier improvement plan (all tiers now implemented) |
| `docs/CONTENT_MODEL.md` | The lesson shape + how to add a new lesson |
| `docs/lesson.schema.json` | JSON Schema validating every lesson's structure |
| `docs/SUSTAINABILITY_PROCESS.md` | Quarterly audit checklist + CI pipeline + axe-core |
| `docs/PROGRESS_ARCHITECTURE.md` | Social login + server-side progress (Supabase setup guide) |
| `docs/COURSE_ANALYSIS_2026-12.md` | December 2026 review vs. the current field: currency gaps, new-module proposals |
| `docs/IMPLEMENTATION_PLAN_2026-12.md` | Approved 2026-12 refresh plan (decisions D1–D6, phases P0–P4) |

## Getting Started for Operators

1. **Deploy**: copy all files to any static host (GitHub Pages, Netlify, S3, etc.). No build step.
2. **Optional — enable social login**: follow `docs/PROGRESS_ARCHITECTURE.md` (10 minutes, free Supabase project).
3. **CI**: `.github/workflows/ci.yml` runs 7 jobs on push/PR (syntax, pin lint, schema, manifest+unit tests, codeblocks, smoke+offline, a11y); `.github/workflows/freshness.yml` runs the weekly freshness audit + PR advisory.
4. **Edit content**: edit `lessons/<level>/<id>.json` directly, then run `node scripts/extract-lessons.mjs` to refresh `lessons/manifest.json` + `lessons-fallback.js`; see `docs/CONTENT_MODEL.md` for the lesson shape.

## License

Provided as educational material. Use, modify, and share for learning purposes.
