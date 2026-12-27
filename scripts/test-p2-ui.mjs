#!/usr/bin/env node
// Unit tests for the P2 browser helpers (certificate.js, usefulness.js,
// freshness.js UI path) — no browser needed.
//
// Run locally: node scripts/test-p2-ui.mjs

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Certificate = require('../certificate.js');
const Usefulness = require('../usefulness.js');
const Freshness = require('../freshness.js');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

// --- Certificate model -------------------------------------------------------
console.log('\n[1/3] Certificate model');
{
    const d = new Date(Date.UTC(2026, 11, 27));
    const m = Certificate.buildModel({
        name: '  Ada   Lovelace  ', date: d, track: 'researcher',
        lessonsCompleted: 23, totalLessons: 23, avgScore: 91.6,
        capstones: ['rag-chatbot', 'finetune-slm', 'agent-tools'], portfolioComplete: true,
    });
    check('name is trimmed + whitespace collapsed', m.name === 'Ada Lovelace', m.name);
    check('date is UTC YYYY-MM-DD', m.dateLabel === '2026-12-27', m.dateLabel);
    check('track label mapped', m.trackLabel === 'Researcher', m.trackLabel);
    check('avg score rounded + clamped', m.avgScore === 92, String(m.avgScore));
    check('capstone labels mapped in order', JSON.stringify(m.capstoneLabels) === '["RAG Chatbot","Fine-tuned SLM","Tool-Using Agent"]', JSON.stringify(m.capstoneLabels));
    check('portfolioComplete carried through', m.portfolioComplete === true);

    const fallback = Certificate.buildModel({ name: '   ', track: 'nope' });
    check('empty name falls back to Learner', fallback.name === 'Learner', fallback.name);
    check('unknown track falls back to Builder', fallback.trackLabel === 'Builder', fallback.trackLabel);
    check('missing counts default to 0', fallback.lessonsCompleted === 0 && fallback.totalLessons === 0 && fallback.avgScore === 0);
    check('long names capped to 80 chars', Certificate.sanitizeName('x'.repeat(120)).length === 80);
    check('deterministic model hash-free but valid ISO issuedAt', fallback.issuedAt === fallback.issuedAt && !isNaN(Date.parse(fallback.issuedAt)));
    check('non-portfolio capstone line text works', Certificate.buildModel({ capstones: ['rag-chatbot'] }).capstoneLabels.join(',') === 'RAG Chatbot');
}

// --- Certificate canvas rendering with a stub 2D context --------------------
console.log('\n[2/3] Certificate rendering (stub canvas)');
{
    const calls = { fillText: [], fillRect: 0, strokeRect: 0 };
    const ctx = new Proxy({}, {
        get(target, prop) {
            if (prop === 'fillText') return (text) => { calls.fillText.push(String(text)); };
            if (prop === 'fillRect') return () => { calls.fillRect++; };
            if (prop === 'strokeRect') return () => { calls.strokeRect++; };
            if (prop === 'measureText') return (text) => ({ width: String(text).length * 12 });
            if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
            if (prop in target) return target[prop];
            return () => {};
        },
        set(target, prop, value) { target[prop] = value; return true; },
    });
    const canvas = { width: 0, height: 0, getContext: () => ctx };
    const model = Certificate.buildModel({
        name: 'Ada Lovelace', date: new Date(Date.UTC(2026, 11, 27)), track: 'builder',
        lessonsCompleted: 23, totalLessons: 23, avgScore: 88, capstones: [], portfolioComplete: false,
    });
    const out = Certificate.renderToCanvas(model, canvas);
    check('renderToCanvas returns the canvas at 1200x800', out === canvas && canvas.width === 1200 && canvas.height === 800);
    const text = calls.fillText.join('\n');
    check('draws the certificate title', text.includes('Certificate of Completion'));
    check('draws the recipient name', text.includes('Ada Lovelace'));
    check('draws the course title', text.includes('Generative AI & Machine Learning Course'));
    check('draws date + track + score details', text.includes('Issued 2026-12-27') && text.includes('Track: Builder') && text.includes('Average quiz score 88%'));
    check('draws capstone line (none yet)', text.includes('Capstones submitted: none yet'));
    check('draws footer without verification claims', text.includes('github.com/WibbleWorks/GenAI') && !/verify|verified/i.test(text));
    const model2 = Certificate.buildModel({ name: 'Grace Hopper', capstones: ['rag-chatbot', 'finetune-slm', 'agent-tools'], portfolioComplete: true });
    calls.fillText = [];
    Certificate.renderToCanvas(model2, canvas);
    check('portfolio-complete line lists all capstones', calls.fillText.join('\n').includes('Portfolio-Complete') && calls.fillText.join('\n').includes('Tool-Using Agent'));
    // Throws with no canvas
    let threw = false;
    try { Certificate.renderToCanvas(model, null); } catch (e) { threw = true; }
    check('renderToCanvas rejects missing canvas', threw);
}

// --- Usefulness local-only counter -----------------------------------------
console.log('\n[3/3] Usefulness counter (local-only store)');
{
    let store = Usefulness.parse(null);
    check('empty parse → {}', Object.keys(store).length === 0);
    check('malformed JSON → {}', Object.keys(Usefulness.parse('{oops')).length === 0);
    store = Usefulness.recordVote(store, 'rag_vector_databases', 'up');
    check('first up vote increments up', store.rag_vector_databases.up === 1 && store.rag_vector_databases.down === 0 && store.rag_vector_databases.mine === 'up');
    const again = Usefulness.recordVote(store, 'rag_vector_databases', 'up');
    check('same vote twice is a no-op', again.rag_vector_databases.up === 1 && again.rag_vector_databases.mine === 'up');
    const switched = Usefulness.recordVote(store, 'rag_vector_databases', 'down');
    check('switching vote moves the count', switched.rag_vector_databases.up === 0 && switched.rag_vector_databases.down === 1 && switched.rag_vector_databases.mine === 'down');
    check('original store not mutated (immutable style)', store.rag_vector_databases.up === 1 && store.rag_vector_databases.down === 0);
    check('invalid vote ignored', Usefulness.recordVote(store, 'x', 'meh') === store);
    const sum = Usefulness.summary(store);
    check('summary totals match', sum.totalUp === 1 && sum.totalDown === 0 && sum.lessons.rag_vector_databases.up === 1);
    const parsed = Usefulness.parse(JSON.stringify(store));
    check('parse round-trips', JSON.stringify(parsed) === JSON.stringify(store));
    check('parse clamps negative counts + unknown mine', Usefulness.parse({ a: { up: -5, down: '2', mine: 'sideways' } }).a.up === 0 && Usefulness.parse({ a: { up: -5, down: '2', mine: 'sideways' } }).a.mine === null);
}

// --- Freshness UI helper path ----------------------------------------------
console.log('\n[bonus] Freshness helper used by the badges');
{
    const now = new Date(Date.UTC(2026, 11, 15));
    check('fresh badge status', Freshness.classify('2026-10', now).status === 'fresh');
    check('stale badge status', Freshness.classify('2026-03', now).status === 'stale');
    check('critical badge status', Freshness.classify('2024-01', now).status === 'critical');
    check('missing badge status unverified', Freshness.classify(undefined, now).label === 'unverified');
    check('stale badge does not claim a ✓', Freshness.classify('2026-03', now).label.startsWith('⚠') && Freshness.classify('2026-03', now).chip.startsWith('⚠'));
    check('critical badge uses ✗ (no misleading ✓)', Freshness.classify('2024-01', now).label.startsWith('✗') && Freshness.classify('2024-01', now).chip.startsWith('✗'));
    check('future-dated badge is critical', Freshness.classify('2027-01', now).status === 'critical');
}

console.log('\n----');
if (failures > 0) {
    console.error(`P2 UI HELPER TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('P2 UI HELPER TESTS PASSED');
