// sw.js — service worker for offline mode (PLAN 2026-12 C4).
//
// Strategy:
//   - install: precache the app shell + all lesson JSON (offline-first baseline)
//   - navigations + same-origin GETs: NETWORK-FIRST with cache update; offline
//     falls back to the cached copy (so content edits reach returning users
//     without needing a version bump, while offline reload still works)
//   - cross-origin Pyodide runtime/packages (vendored CDN + PyPI wheels via
//     micropip): cache-first ONCE SEEN, cached on demand under CACHE_VERSION
//   - never caches user progress: auth-config.json is skipped and Supabase
//     requests are cross-origin and not whitelisted
//
// Bump CACHE_VERSION together with COURSE_DATA.meta.version / PWA.VERSION
// (scripts/test-pwa.mjs enforces the match; a bump also drops old caches).

const CACHE_VERSION = 'genai-v2.7.0';

const SHELL = [
    'index.html',
    'styles.css',
    'manifest.webmanifest',
    'icons/icon.svg',
    'freshness.js',
    'usefulness.js',
    'certificate.js',
    'review-queue.js',
    'pwa.js',
    'rubric.js',
    'notebook.js',
    'provider-toggle.js',
    'ai-animations.js',
    'quiz-system.js',
    'course-data.js',
    'lessons-fallback.js',
    'practical-examples.js',
    'loader.js',
    'main.js',
    'auth.js',
    'lessons/manifest.json',
    'lessons/beginner/ai_introduction.json',
    'lessons/beginner/ml_introduction.json',
    'lessons/beginner/neural_networks_intro.json',
    'lessons/beginner/ai_ethics.json',
    'lessons/beginner/math_refresher.json',
    'lessons/beginner/ai_assisted_engineering.json',
    'lessons/intermediate/practical_scikit.json',
    'lessons/intermediate/mlops_basics.json',
    'lessons/advanced/practical_tensorflow.json',
    'lessons/advanced/practical_transformers.json',
    'lessons/advanced/embeddings.json',
    'lessons/advanced/transfer_learning.json',
    'lessons/advanced/multimodal_llms.json',
    'lessons/advanced/local_on_device.json',
    'lessons/expert/prompt_engineering.json',
    'lessons/expert/reasoning_models.json',
    'lessons/expert/rag_vector_databases.json',
    'lessons/expert/fine_tuning_peft.json',
    'lessons/expert/llm_evaluation.json',
    'lessons/expert/llm_ops.json',
    'lessons/expert/practical_langchain.json',
    'lessons/expert/frontier_map.json',
    'lessons/research/practical_agents.json',
    'lessons/research/mcp_tool_integration.json',
    'lessons/research/langgraph_durable_agents.json',
    'lessons/research/ai_security_redteam.json',
    'lessons/research/capstone_rag_chatbot.json',
    'lessons/research/capstone_finetune.json',
    'lessons/research/capstone_agent.json',
    'lessons/research/capstone_mcp_agent.json'
];

// Runtime assets cached on demand while online (versioned under CACHE_VERSION).
const CACHEABLE_CROSS_ORIGIN = [
    /^https:\/\/cdn\.jsdelivr\.net\/pyodide\//,
    /^https:\/\/(?:pypi\.org|files\.pythonhosted\.org)\//,
    // WebLLM module bundle (model weights are cached by WebLLM's own Cache API backend).
    /^https:\/\/(?:esm\.run|cdn\.jsdelivr\.net\/npm\/@mlc-ai)\//,
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_VERSION)
            .then(cache => cache.addAll(SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(k => k.startsWith('genai-') && k !== CACHE_VERSION).map(k => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

function isCacheable(request) {
    if (request.method !== 'GET') return false;
    const url = new URL(request.url);
    if (url.origin === self.location.origin) {
        // Optional runtime config; never cache (and never progress/auth data).
        if (url.pathname.endsWith('/auth-config.json')) return false;
        return true;
    }
    return CACHEABLE_CROSS_ORIGIN.some(rx => rx.test(request.url));
}

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET' || req.headers.has('range')) return;
    const url = new URL(req.url);

    // Navigations: network-first (fresh index.html online), cache fallback offline.
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req).then(async resp => {
                // Only index.html (or the directory root) may replace the cached app shell.
                if (resp && resp.ok && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'))) {
                    const cache = await caches.open(CACHE_VERSION);
                    await cache.put('index.html', resp.clone());
                }
                return resp;
            }).catch(() => caches.match('index.html'))
        );
        return;
    }

    if (!isCacheable(req)) return;

    if (url.origin === self.location.origin) {
        // Same-origin assets (JS, CSS, lesson JSON, manifest): network-first
        // with cache update, falling back to the cached copy when offline.
        event.respondWith(
            fetch(req).then(async resp => {
                if (resp && resp.ok) {
                    const cache = await caches.open(CACHE_VERSION);
                    await cache.put(req, resp.clone());
                }
                return resp;
            }).catch(() => caches.match(req).then(cached => cached || new Response('', { status: 503, statusText: 'Offline' })))
        );
        return;
    }

    // Cross-origin Pyodide runtime/package assets: cache-first once seen.
    event.respondWith(
        caches.match(req).then(cached => {
            if (cached) return cached;
            return fetch(req).then(resp => {
                if (resp && (resp.ok || resp.type === 'opaque')) {
                    const copy = resp.clone();
                    event.waitUntil(caches.open(CACHE_VERSION).then(c => c.put(req, copy)));
                }
                return resp;
            });
        })
    );
});
