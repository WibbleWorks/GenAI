#!/usr/bin/env node
// scripts/check-crossrefs.mjs — semantic lesson cross-reference check (P4).
//
// Scans lesson JSON strings, capstone docs/scripts, README and current docs for
// "Lesson N" / "Lessons N, M (Label), ..." references and asserts:
//   1. every referenced lesson number exists (1..N, from lessons/manifest.json)
//   2. when a reference includes a capitalized parenthetical label, e.g.
//      "Lesson 17 (RAG)", the label shares a meaningful token with the target
//      lesson's title/id (catches stale numbers after renumbering).
//
// Run: node scripts/check-crossrefs.mjs

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'lessons/manifest.json'), 'utf8'));
const byNumber = new Map();
for (const e of manifest.lessons) {
    const l = JSON.parse(readFileSync(join(ROOT, e.path), 'utf8'));
    byNumber.set(l.number, l);
}
const maxLesson = Math.max(...byNumber.keys());
const STOP = new Set(['lesson', 'lessons', 'the', 'and', 'of', 'a', 'an', 'to', 'vs', 'for', 'with', 'on', 'in', 'its', 'how', 'what']);
const GENERIC = new Set(['ai', 'ml', 'llm', 'llms', 'models', 'model', 'tools', 'eval']);

function tokens(s) {
    return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w));
}
function tokenMatches(word, targetWords) {
    if (word.length < 3) return false;
    return targetWords.some(tw => tw === word || tw.startsWith(word) || (word.length >= 4 && word.startsWith(tw.slice(0, 4)) && tw.length >= 4));
}
function labelMatchesLesson(label, lesson) {
    const lw = tokens(label).filter(w => !GENERIC.has(w));
    if (lw.length === 0) return true; // only generic words (e.g. "LLM Eval")
    const all = tokens(label);
    const target = tokens(lesson.title + ' ' + lesson.id);
    return all.some(w => tokenMatches(w, target));
}

function collectStrings(value, out = []) {
    if (typeof value === 'string') out.push(value);
    else if (Array.isArray(value)) value.forEach(v => collectStrings(v, out));
    else if (value && typeof value === 'object') Object.values(value).forEach(v => collectStrings(v, out));
    return out;
}

const files = [];
for (const e of manifest.lessons) {
    const l = JSON.parse(readFileSync(join(ROOT, e.path), 'utf8'));
    for (const s of collectStrings(l)) files.push({ label: e.path, text: s.replace(/<[^>]+>/g, ' ') });
}
function walk(dir, exts, out = []) {
    if (!existsSync(dir)) return out;
    for (const f of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, f.name);
        if (f.isDirectory()) walk(p, exts, out);
        else if (exts.some(x => f.name.endsWith(x))) out.push(p);
    }
    return out;
}
for (const p of walk(join(ROOT, 'capstones'), ['.md', '.py'])) {
    files.push({ label: p.slice(ROOT.length + 1), text: readFileSync(p, 'utf8') });
}
for (const rel of ['README.md', 'docs/CONTENT_MODEL.md', 'docs/SUSTAINABILITY_PROCESS.md', 'docs/PROGRESS_ARCHITECTURE.md', 'quantum-course/README.md']) {
    const p = join(ROOT, rel);
    if (existsSync(p)) files.push({ label: rel, text: readFileSync(p, 'utf8') });
}

// Parse "Lesson(s) <numbers> [(Label)] [, and ...]" phrases.
const phraseRe = /\bLessons?\s+((?:\d+(?:\s*[a-z])?\s*(?:\([^)]{1,90}\))?\s*(?:(?:,|and|&|-|–|—)\s*)?)+)/gi;
const itemRe = /(\d+)(?:\s*[a-z])?\s*(?:\(([^)]{1,90})\))?/g;

const errors = [];
let checked = 0;
let labeled = 0;
for (const { label, text } of files) {
    let m;
    phraseRe.lastIndex = 0;
    while ((m = phraseRe.exec(text)) !== null) {
        const phrase = m[1];
        let im;
        itemRe.lastIndex = 0;
        while ((im = itemRe.exec(phrase)) !== null) {
            const num = parseInt(im[1], 10);
            const lab = im[2] ? im[2].trim() : '';
            checked++;
            const lesson = byNumber.get(num);
            if (!lesson) {
                errors.push(`${label}: Lesson ${num} does not exist (1..${maxLesson}) — "${m[0].slice(0, 80)}"`);
                continue;
            }
            // Only semantic-check capitalized labels (descriptive lowercase clauses are skipped).
            if (lab && /^[A-Z0-9]/.test(lab)) {
                labeled++;
                if (!labelMatchesLesson(lab, lesson)) {
                    errors.push(`${label}: "Lesson ${num} (${lab})" does not match #${num} "${lesson.title}" (${lesson.id})`);
                }
            }
        }
    }
}

if (errors.length) {
    for (const e of errors) console.error('  FAIL: ' + e);
    console.error(`CROSSREF CHECK FAILED (${errors.length} mismatch(es), ${checked} references checked)`);
    process.exit(1);
}
console.log(`CROSSREF CHECK PASSED (${checked} Lesson refs across ${files.length} sources; ${labeled} labeled refs verified)`);
