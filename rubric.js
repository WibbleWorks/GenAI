// rubric.js — capstone 5×4 self-grade rubrics (PLAN 2026-12 C6).
//
// Mirrors each capstone REVIEWER.md / SUBMISSION.md rubric rows. Each row is
// scored 0–4; pass requires total >= 14/20 with >= 3 in every row.
// UMD: window.Rubric browser, module.exports Node (scripts/test-p4-ui.mjs).

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.Rubric = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    var MAX_ROW = 4;
    var PASS_TOTAL = 14;
    var MIN_ROW = 3;

    var RUBRICS = {
        'rag-chatbot': {
            title: 'Mini RAG Chatbot',
            rows: [
                { key: 'retrieval', label: 'Retrieval' },
                { key: 'citations', label: 'Citations' },
                { key: 'serving', label: 'Serving' },
                { key: 'eval', label: 'Evaluation' },
                { key: 'reproducibility', label: 'Reproducibility' },
            ],
        },
        'finetune-slm': {
            title: 'Fine-tune a Small Model',
            rows: [
                { key: 'data', label: 'Data prep' },
                { key: 'training', label: 'Training' },
                { key: 'eval', label: 'Evaluation' },
                { key: 'card', label: 'Model card' },
                { key: 'repro', label: 'Reproducibility' },
            ],
        },
        'agent-tools': {
            title: 'Build an Agent with Tools',
            rows: [
                { key: 'tools', label: 'Tools' },
                { key: 'safety', label: 'Safety' },
                { key: 'observability', label: 'Observability' },
                { key: 'redteam', label: 'Red-team' },
                { key: 'repro', label: 'Reproducibility' },
            ],
        },
        'mcp-agent': {
            title: 'MCP-Connected Agent',
            rows: [
                { key: 'server', label: 'MCP server' },
                { key: 'client', label: 'Agent client' },
                { key: 'safety', label: 'Safety (authorization + approval)' },
                { key: 'observability', label: 'Observability & golden-set eval' },
                { key: 'redteam', label: 'Red-team & reproducibility' },
            ],
        },
    };

    function getRubric(id) {
        return RUBRICS[id] || null;
    }

    // Validate + sum scores for a rubric. Returns null if any row is missing/invalid.
    function totalScore(rubricId, scores) {
        var rubric = getRubric(rubricId);
        if (!rubric || !scores || typeof scores !== 'object') return null;
        var total = 0;
        for (var i = 0; i < rubric.rows.length; i++) {
            var raw = scores[rubric.rows[i].key];
            if (raw === null || raw === undefined || raw === '') return null;
            var v = Number(raw);
            if (!Number.isInteger(v) || v < 0 || v > MAX_ROW) return null;
            total += v;
        }
        return total;
    }

    function passed(rubricId, scores) {
        var rubric = getRubric(rubricId);
        var total = totalScore(rubricId, scores);
        if (!rubric || total === null) return false;
        if (total < PASS_TOTAL) return false;
        return rubric.rows.every(function (r) { return Number(scores[r.key]) >= MIN_ROW; });
    }

    function emptyScores(rubricId) {
        var rubric = getRubric(rubricId);
        var out = {};
        if (rubric) rubric.rows.forEach(function (r) { out[r.key] = null; });
        return out;
    }

    return {
        RUBRICS: RUBRICS,
        MAX_ROW: MAX_ROW,
        PASS_TOTAL: PASS_TOTAL,
        MIN_ROW: MIN_ROW,
        MAX_TOTAL: 20,
        getRubric: getRubric,
        totalScore: totalScore,
        passed: passed,
        emptyScores: emptyScores,
    };
});
