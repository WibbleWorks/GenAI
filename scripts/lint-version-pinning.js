#!/usr/bin/env node
// scripts/lint-version-pinning.js
//
// Roadmap T6.5 + P4 fix: scans every pip-install line in inline JS AND in all
// lesson JSON (content HTML, labChecks, provider variants, quiz code) for
// missing version pins. Any install line must pin every package
// (e.g. `pip install "transformers>=4.51" "torch>=2.4"`).
//
// Usage: node scripts/lint-version-pinning.js
// Exported: scanText(text, label) -> findings[] (used by test-lint-pinning.mjs)

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JS_FILES = ['practical-examples.js', 'course-data.js'];

const FLAGS = new Set(['-U', '--upgrade', '--force-reinstall', '--no-deps', '--quiet', '-q']);

function decodeHtml(s) {
    return String(s)
        .replace(/&gt;/g, '>')
        .replace(/&lt;/g, '<')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

function isPinnedToken(raw) {
    const t = raw.replace(/^["'\\]+|["'\\]+$/g, '').replace(/[),.;:]+$/g, '');
    if (!t) return { skip: true };
    if (FLAGS.has(t)) return { skip: true };
    if (t.startsWith('.') || t.startsWith('/')) return { skip: true };
    const pkg = t.replace(/\[[^\]]*\]/, '');
    if (!pkg) return { skip: true };
    // A version specifier or direct URL / VCS ref counts as pinned.
    return { skip: false, pinned: /(?:[><=!~]|@)/.test(t), token: t };
}

// Scan a block of text line-by-line. Returns [{line, text, unpinned[]}].
function scanText(text, label) {
    const findings = [];
    const lines = String(text || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // `<` is allowed inside specifiers like "pkg>=1,<2"; it only starts an HTML tag when followed by a letter or `/`.
        const re = /!?\s*pip\s+install\s+((?:[^<\n]|<(?![A-Za-z/]))+)/g;
        let m;
        while ((m = re.exec(line)) !== null) {
            let args = m[1];
            // Stop at HTML tags, comments, shell separators, or parenthetical notes.
            args = args.split(/(?:<\/?[A-Za-z])|[#;`(]/)[0];
            // Quoted groups (e.g. `pip install "foo>=1" "bar>=2,<3"`) stay together.
            const tokens = [];
            const tokRe = /"[^"]*"|'[^']*'|[^\s]+/g;
            let tm;
            while ((tm = tokRe.exec(args)) !== null) tokens.push(tm[0]);
            const unpinned = [];
            for (const raw of tokens) {
                const info = isPinnedToken(raw);
                if (info.skip) continue;
                if (!info.pinned) unpinned.push(info.token);
            }
            if (unpinned.length) findings.push({ file: label, line: i + 1, text: line.trim().slice(0, 240), unpinned });
        }
    }
    return findings;
}

// Every string value in a parsed JSON value (lesson content, labChecks, quiz code, variants...).
function collectStrings(value, out = []) {
    if (typeof value === 'string') { out.push(value); return out; }
    if (Array.isArray(value)) { value.forEach(v => collectStrings(v, out)); return out; }
    if (value && typeof value === 'object') { Object.values(value).forEach(v => collectStrings(v, out)); }
    return out;
}

function scanFile(file) {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full)) return [];
    if (file.endsWith('.json')) {
        let obj;
        try { obj = JSON.parse(fs.readFileSync(full, 'utf8')); } catch (e) { return []; }
        const findings = [];
        for (const s of collectStrings(obj)) findings.push(...scanText(decodeHtml(s), file));
        return findings;
    }
    return scanText(fs.readFileSync(full, 'utf8'), file);
}

function lessonJsonFiles() {
    const out = [];
    const levels = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
    for (const lvl of levels) {
        const dir = path.join(ROOT, 'lessons', lvl);
        if (!fs.existsSync(dir)) continue;
        for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort()) {
            out.push(`lessons/${lvl}/${f}`);
        }
    }
    return out;
}

function run() {
    const files = [...JS_FILES, ...lessonJsonFiles()];
    let failures = 0;
    for (const f of files) {
        const findings = scanFile(f);
        if (findings.length === 0) continue;
        failures += findings.length;
        console.error(`FAIL ${f}: ${findings.length} unpinned install(s):`);
        for (const x of findings) console.error(`  line ${x.line}: ${x.text} — ${x.unpinned.join(', ')}`);
    }
    if (failures > 0) {
        console.error(`\n${failures} unpinned pip install(s) found. Pin them and update the "Last verified" stamp.`);
        console.error('Example fix:  pip install foo            ->  pip install "foo>=1.2"');
        process.exit(1);
    }
    console.log(`OK  ${files.length} files (JS + ${files.length - JS_FILES.length} JSON lessons): all pip installs are version-pinned`);
}

if (require.main === module) run();
module.exports = { scanText, scanFile, collectStrings, decodeHtml, isPinnedToken };
