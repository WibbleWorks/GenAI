// notebook.js — per-lesson Jupyter notebook (.ipynb) builder (PLAN 2026-12 C7).
//
// Assembles nbformat v4 JSON from a lesson's code blocks (the rendered
// `.code-source` blocks, so C8's active provider variant is what gets exported).
// Python blocks become code cells; javascript/bash blocks get the matching
// %%language cell magic; text/markdown blocks become markdown fenced blocks.
// UMD: window.Notebook browser, module.exports Node (scripts/test-p4-ui.mjs).

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.Notebook = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    function toSourceLines(text) {
        var s = String(text == null ? '' : text).replace(/\r\n/g, '\n');
        var parts = s.split('\n');
        return parts.map(function (line, i) {
            return i < parts.length - 1 ? line + '\n' : line;
        });
    }

    function markdownCell(text) {
        return { cell_type: 'markdown', metadata: {}, source: toSourceLines(text) };
    }

    function codeCell(code, language) {
        var lang = String(language || 'python').toLowerCase();
        var src = String(code).replace(/\r\n/g, '\n');
        if (lang !== 'python' && lang !== 'py') {
            var magic = lang === 'js' ? 'javascript' : lang;
            src = '%%' + magic + '\n' + src;
        }
        return { cell_type: 'code', execution_count: null, metadata: {}, outputs: [], source: toSourceLines(src) };
    }

    // blocks: [{ caption?, code, language? }]
    function buildNotebook(title, subtitle, blocks) {
        var cells = [markdownCell('# ' + (title || 'Lesson') + (subtitle ? '\n\n' + subtitle : ''))];
        (Array.isArray(blocks) ? blocks : []).forEach(function (b) {
            if (!b || typeof b.code !== 'string' || !b.code.trim()) return;
            var lang = String(b.language || 'python').toLowerCase();
            if (lang === 'text' || lang === 'markdown' || lang === 'md') {
                cells.push(markdownCell((b.caption ? '**' + b.caption + '**\n\n' : '') + '```\n' + b.code + '\n```'));
            } else {
                if (b.caption) cells.push(markdownCell('**' + b.caption + '**'));
                cells.push(codeCell(b.code, lang));
            }
        });
        return {
            cells: cells,
            metadata: {
                kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
                language_info: { name: 'python', version: '3.x' },
            },
            nbformat: 4,
            nbformat_minor: 4,
        };
    }

    function slugify(text) {
        return String(text || 'lesson').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'lesson';
    }

    return { buildNotebook: buildNotebook, slugify: slugify, toSourceLines: toSourceLines };
});
