# Course Structure

The Generative AI & Machine Learning Course is a static, file-served web course with no build step. Its content is a five-level ladder of 30 sequentially numbered lessons (`number` 1–30, no gaps) described by `COURSE_DATA` level metadata in `course-data.js` and the JSON lessons under `lessons/<level>/<id>.json`.

- **Level 1 — AI & ML Foundations (beginner):** lessons 1–6, from AI/ML introductions and neural networks through responsible AI, a math refresher, and an optional AI-assisted engineering lesson.
- **Level 2 — Applied Machine Learning (intermediate):** lessons 7–8, hands-on scikit-learn and MLOps basics.
- **Level 3 — Deep Learning & Transformers (advanced):** lessons 9–14, TensorFlow, Transformers, embeddings, transfer learning, multimodal LLMs, and local/on-device models.
- **Level 4 — LLM Systems & Applications (expert):** lessons 15–22, prompt engineering (including context engineering), reasoning models, RAG, fine-tuning/PEFT, evaluation, LLM ops, LangChain 1.x, and the frontier map.
- **Level 5 — Research Topics (research):** lessons 23–30, covering agents, MCP, durable LangGraph agents, AI security/red-teaming, and four capstones.

Every lesson pairs HTML `content` with an interactive `animation` and a quiz, and may add autograded `labChecks`, learning `tracks` metadata (`builder`, `researcher`, `leader` — displayed as Manager), and `capstone` metadata. The four end-to-end capstones are Mini RAG Chatbot, Fine-tune a Small Model, Build an Agent with Tools, and MCP-Connected Agent, each with starter/solution/reviewer/submission documentation under `capstones/<slug>/`.

The course also bundles a standalone quantum-AI track in `quantum-course/`. It is deliberately outside the core `lessons/manifest.json` whitelist so it never leaks into the main course sidebar, and it is excluded from the freshness bot report and UI badges.

Current metadata (`course-data.js`) reports `meta.version` `2.7.0`; `README.md` advertises 30 lessons, 171 quiz questions, 15 animation types, and 4 capstones. The app shell is `index.html`; see [Content Model](content-model.md) for how lesson JSON is shaped and loaded, [Assessment and Review](assessment-and-review.md) for the learner-facing features, and [Runtime and Client Modules](../tools/runtime-and-client-modules.md) for the script load order.

Last updated: 2027-01-01 | Sources: README.md, course-data.js, lessons/manifest.json, docs/IMPLEMENTATION_PLAN_2026-12.md, docs/CONTENT_MODEL.md
