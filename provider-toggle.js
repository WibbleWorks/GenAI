// provider-toggle.js — per-code-block provider variants (PLAN 2026-12 C8).
//
// A code block opts in with `data-variants` on `.code-example`:
//   data-variants='{"openai":"...","anthropic":"...","ollama":"..."}'
// The active provider (localStorage `aiCourseProvider`) selects the variant;
// `.code-source` and the visible <code> are swapped, so Copy, Open in Colab
// and .ipynb export all pick up the active variant automatically.
// Blocks without data-variants are untouched.
//
// UMD: window.ProviderToggle browser, module.exports Node (scripts/test-p4-ui.mjs).

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.ProviderToggle = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    var PROVIDERS = ['openai', 'anthropic', 'ollama'];
    var LABELS = { openai: 'OpenAI-compatible', anthropic: 'Anthropic', ollama: 'Ollama' };
    var STORAGE_KEY = 'aiCourseProvider';

    function normalize(p) {
        return PROVIDERS.indexOf(String(p)) >= 0 ? String(p) : 'openai';
    }

    function storageOrDefault(storage) {
        if (storage) return storage;
        try {
            if (typeof localStorage !== 'undefined') return localStorage;
        } catch (e) { /* access denied */ }
        return null;
    }

    function getActive(storage) {
        var st = storageOrDefault(storage);
        try {
            return normalize(st ? st.getItem(STORAGE_KEY) : 'openai');
        } catch (e) {
            return 'openai';
        }
    }

    function setActive(provider, storage) {
        var p = normalize(provider);
        var st = storageOrDefault(storage);
        try { if (st) st.setItem(STORAGE_KEY, p); } catch (e) { /* ignore */ }
        return p;
    }

    function parseVariants(attr) {
        if (!attr) return null;
        try {
            var obj = typeof attr === 'string' ? JSON.parse(attr) : attr;
            if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
            return obj;
        } catch (e) {
            return null;
        }
    }

    function resolveCode(variants, provider) {
        if (!variants) return null;
        var p = normalize(provider);
        if (typeof variants[p] === 'string') return variants[p];
        if (typeof variants.openai === 'string') return variants.openai;
        return null;
    }

    // Apply the active provider to every variant-bearing code block in container.
    // Returns the number of blocks updated.
    function apply(container, provider) {
        var p = normalize(provider);
        if (!container || typeof container.querySelectorAll !== 'function') return 0;
        var count = 0;
        container.querySelectorAll('.code-example[data-variants]').forEach(function (el) {
            var variants = parseVariants(el.getAttribute('data-variants'));
            var code = resolveCode(variants, p);
            if (code == null) return;
            var src = el.querySelector('.code-source');
            var codeEl = el.querySelector('pre code');
            if (src) src.textContent = code;
            if (codeEl) codeEl.textContent = code;
            el.setAttribute('data-active-provider', p);
            var tag = el.querySelector('.code-provider-tag');
            if (!tag && typeof document !== 'undefined') {
                tag = document.createElement('span');
                tag.className = 'code-provider-tag';
                var host = el.querySelector('.code-caption') || el;
                host.appendChild(tag);
            }
            if (tag) tag.textContent = LABELS[p];
            count++;
        });
        return count;
    }

    return {
        PROVIDERS: PROVIDERS,
        LABELS: LABELS,
        STORAGE_KEY: STORAGE_KEY,
        normalize: normalize,
        getActive: getActive,
        setActive: setActive,
        parseVariants: parseVariants,
        resolveCode: resolveCode,
        apply: apply,
    };
});
