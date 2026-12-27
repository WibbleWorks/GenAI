#!/usr/bin/env node
// Freshness bot (plan 2026-12 C1 / D3). Uses the `gh` CLI (GH_TOKEN in CI).
//
// Modes:
//   --report <freshness-report.json>
//       Scheduled audit: opens one GitHub issue per *critical* lesson
//       (labels: stale-code, content). On re-runs only the bot-owned status
//       block between `<!-- freshness-bot-status:start/end -->` is refreshed,
//       so maintainer notes added to the template are preserved. Closes the
//       open issue when a lesson is fresh/stale again or vanishes from the
//       report.
//   --report <report.json> --pr <number> --changed-files <file>
//       PR advisory (never blocks): if this PR touches lesson JSON files whose
//       lesson is stale/critical, post one advisory comment (idempotent via a
//       hidden marker).
//
// Dedupe: issue bodies carry `<!-- freshness-bot:<lessonId> -->`; PR comments
// carry `<!-- freshness-advisory -->`. Issues are matched by marker only, and
// list failures abort (fail closed) rather than risking duplicates.
//
// Exported functions take an injectable `ghFn(args) -> stdout string` so
// scripts/test-freshness.mjs can exercise the whole flow offline.

import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADVISORY_MARKER = '<!-- freshness-advisory -->';
const STATUS_START = '<!-- freshness-bot-status:start -->';
const STATUS_END = '<!-- freshness-bot-status:end -->';
const issueMarker = (id) => `<!-- freshness-bot:${id} -->`;

function defaultGh(args) {
    return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function parseArgs(argv) {
    const a = { report: null, pr: null, changedFiles: null };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--report') a.report = argv[++i];
        else if (argv[i] === '--pr') a.pr = argv[++i];
        else if (argv[i] === '--changed-files') a.changedFiles = argv[++i];
    }
    return a;
}

export function issueTitle(l) {
    return `[Stale code] ${l.title} (${l.id}) - lesson content`;
}

// Bot-owned status lines (the only part refreshed on re-runs).
export function statusBlock(l, asof) {
    const age = l.ageMonths === null ? 'unknown' : `${l.ageMonths} months`;
    const lines = [
        `- **Lesson:** ${l.number}. ${l.title} (\`${l.path}\`)`,
        `- **lastVerified:** ${l.lastVerified || 'missing'}` + (l.rawLastVerified ? ` (stored value: \`${l.rawLastVerified}\`)` : ''),
        `- **Age:** ${age}`,
        `- **Classification:** ${l.classification}` + (l.futureDated ? ' (future-dated)' : ''),
        `- **Report as-of:** ${asof}`,
    ];
    if (l.postdates && l.postdates.length) {
        lines.push(`- **Block "Last verified" stamps newer than the lesson field:** ${l.postdates.join(', ')}`);
    }
    return lines.join('\n');
}

export function issueBody(l, asof) {
    return `${issueMarker(l.id)}
## Stale lesson: ${l.title} (${l.id})

${STATUS_START}
${statusBlock(l, asof)}
${STATUS_END}

### What currently fails?

<!-- The bot detects staleness by date only. Run the lesson's examples against
their pinned versions and check claims/links, then fill this in if something
broke. Notes you add here (and below) are preserved by future bot runs. -->

\`\`\`
# error output here (if any)
\`\`\`

### What changed upstream?

<!-- Link the upstream changelog / migration guide / release notes -->

### Suggested fix

1. Update the lesson content / pins if needed (edit \`lessons/<level>/<id>.json\` — JSON is the source of truth; run \`node scripts/extract-lessons.mjs\`).
2. Bump the lesson's \`lastVerified\` to the current YYYY-MM.
3. Bump any \`Last verified: YYYY-MM\` block stamps you actually re-verified.
4. Run \`node scripts/extract-lessons.mjs\` and the gates in \`docs/SUSTAINABILITY_PROCESS.md\`.
5. Close this issue once the lesson is fresh again.

_This issue is maintained automatically by \`scripts/freshness-bot.mjs\` (report as-of ${asof}). Only the bot status block above is rewritten on re-runs; your notes are kept._
`;
}

// Refresh ONLY the bot-owned status block of an existing issue body. Returns
// null when the body has no bot status markers (never overwrite a human body).
export function updateIssueBody(existingBody, l, asof) {
    const body = String(existingBody || '');
    const start = body.indexOf(STATUS_START);
    const end = body.indexOf(STATUS_END);
    if (start === -1 || end === -1 || end < start) return null;
    return body.slice(0, start)
        + STATUS_START + '\n' + statusBlock(l, asof) + '\n' + STATUS_END
        + body.slice(end + STATUS_END.length);
}

export function selectCritical(report) {
    return (report.lessons || []).filter(l => l.classification === 'critical');
}

export function touchedStale(report, changedFiles) {
    const changed = new Set(changedFiles || []);
    return (report.lessons || []).filter(l => changed.has(l.path) && l.classification !== 'fresh');
}

export function advisoryBody(report, touched) {
    const lines = touched.map(l => {
        const age = l.ageMonths === null ? 'unknown' : `${l.ageMonths} months`;
        return `- ${l.number}. **${l.title}** (\`${l.path}\`) — lastVerified ${l.lastVerified || 'missing'}, ${l.classification} (${age})`;
    }).join('\n');
    return `${ADVISORY_MARKER}
### Freshness advisory (non-blocking)

This PR touches lessons whose content was last verified more than 6 months ago (report as-of ${report.asof}):

${lines}

Per \`docs/IMPLEMENTATION_PLAN_2026-12.md\` D3 this is advisory only — it does not block merge. If you touched these lessons, consider re-verifying their code/claims and bumping \`lastVerified\` (and any block \`Last verified\` stamps) in the same PR; otherwise a maintainer can bump the stamp in the next quarterly audit.
`;
}

export function ensureLabels(ghFn) {
    const wanted = [
        { name: 'stale-code', color: 'd97706', description: 'Lesson content is stale or an example no longer runs' },
        { name: 'content', color: '0e8a16', description: 'Lesson content / curriculum' },
    ];
    let existing = [];
    try {
        const raw = ghFn(['label', 'list', '--limit', '200', '--json', 'name']);
        existing = (JSON.parse(raw || '[]') || []).map(x => x.name);
    } catch (e) {
        return; // label API unavailable: create call below reports it if needed
    }
    for (const l of wanted) {
        if (existing.includes(l.name)) continue;
        try {
            ghFn(['label', 'create', l.name, '--color', l.color, '--description', l.description]);
        } catch (e) { /* ignore: label may have been created concurrently */ }
    }
}

// Fail closed: a transient `gh issue list` error aborts the audit instead of
// looking like "no open issues" and creating duplicates.
export function listOpenStaleIssues(ghFn) {
    const raw = ghFn(['issue', 'list', '--state', 'open', '--label', 'stale-code', '--limit', '200', '--json', 'number,title,body']);
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) throw new Error('gh issue list returned unexpected JSON');
    return parsed;
}

// Match by the hidden marker only (never by title: a human-written issue could
// share a title fragment and must not be overwritten).
export function findOpenIssue(openIssues, id) {
    const marker = issueMarker(id);
    return openIssues.find(i => i.body && i.body.includes(marker)) || null;
}

// Scheduled audit: open one issue per critical lesson, refresh the bot status
// block on re-runs (preserving human edits), close resolved/vanished ones.
// Returns { opened: [ids], updated: [ids], closed: [ids] }.
export function runIssues(report, ghFn = defaultGh) {
    const result = { opened: [], updated: [], closed: [] };
    const openIssues = listOpenStaleIssues(ghFn);
    const critical = selectCritical(report);
    if (critical.length) ensureLabels(ghFn);

    for (const l of critical) {
        const title = issueTitle(l);
        const existing = findOpenIssue(openIssues, l.id);
        if (existing) {
            const merged = updateIssueBody(existing.body || '', l, report.asof);
            if (merged !== null) {
                // No --title: keep any maintainer retitle intact.
                ghFn(['issue', 'edit', String(existing.number), '--body', merged]);
            } else {
                // Marker present but no bot-owned block: never overwrite the body.
                ghFn(['issue', 'comment', String(existing.number), '--body',
                    `Freshness status (report as-of ${report.asof}):\n${statusBlock(l, report.asof)}`]);
            }
            result.updated.push(l.id);
        } else {
            ghFn(['issue', 'create', '--title', title, '--body', issueBody(l, report.asof), '--label', 'stale-code', '--label', 'content']);
            result.opened.push(l.id);
        }
    }

    // Close issues for lessons that now classify fresh/stale, or vanished from the report.
    // Guard: an empty/broken report (e.g. truncated manifest) must never mass-close issues.
    const reportLessons = Array.isArray(report.lessons) ? report.lessons : [];
    if (reportLessons.length > 0) {
        const byId = {};
        for (const l of reportLessons) byId[l.id] = l;
        for (const issue of openIssues) {
            const m = /<!-- freshness-bot:([A-Za-z0-9_-]+) -->/.exec(issue.body || '');
            if (!m) continue;
            const id = m[1];
            const lesson = byId[id];
            if (lesson && lesson.classification === 'critical') continue;
            const note = lesson
                ? `\`${id}\` now classifies **${lesson.classification}** (lastVerified ${lesson.lastVerified || 'missing'}, report as-of ${report.asof}).`
                : `\`${id}\` is no longer present in the freshness report (renamed or removed from lessons/manifest.json, report as-of ${report.asof}).`;
            ghFn(['issue', 'comment', String(issue.number), '--body',
                `Resolved automatically by \`scripts/freshness-bot.mjs\`: ${note}`]);
            ghFn(['issue', 'close', String(issue.number)]);
            result.closed.push(id);
        }
    }
    return result;
}

// PR advisory: one idempotent comment when the PR touches a stale/critical lesson.
// Fail closed: if existing comments cannot be read, abort instead of risking a duplicate.
// Returns { posted: boolean, lessons: [ids] }.
export function runPrAdvisory(report, pr, changedFiles, ghFn = defaultGh) {
    const touched = touchedStale(report, changedFiles);
    if (!touched.length) return { posted: false, lessons: [] };
    const raw = ghFn(['pr', 'view', String(pr), '--json', 'comments']);
    const parsed = JSON.parse(raw || '{}');
    const comments = parsed.comments || [];
    if (comments.some(c => c.body && c.body.includes(ADVISORY_MARKER))) {
        return { posted: false, lessons: touched.map(l => l.id), alreadyPresent: true };
    }
    ghFn(['pr', 'comment', String(pr), '--body', advisoryBody(report, touched)]);
    return { posted: true, lessons: touched.map(l => l.id) };
}

function main() {
    const args = parseArgs(process.argv.slice(2));
    if (!args.report) {
        console.error('Usage: node scripts/freshness-bot.mjs --report <report.json> [--pr <n> --changed-files <file>]');
        process.exit(2);
    }
    const report = JSON.parse(readFileSync(args.report, 'utf8'));
    if (args.pr) {
        let changed = [];
        if (args.changedFiles && existsSync(args.changedFiles)) {
            changed = readFileSync(args.changedFiles, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        } else {
            console.log(`freshness-bot: no changed-files file at ${args.changedFiles || '(unset)'}; skipping PR advisory`);
            return;
        }
        const res = runPrAdvisory(report, args.pr, changed);
        if (res.posted) console.log(`freshness-bot: posted advisory on PR #${args.pr} for ${res.lessons.join(', ')}`);
        else if (res.alreadyPresent) console.log(`freshness-bot: PR #${args.pr} already has a freshness advisory; skipping`);
        else console.log(`freshness-bot: PR #${args.pr} touches no stale/critical lesson files; no advisory`);
    } else {
        const res = runIssues(report);
        console.log(`freshness-bot: opened ${res.opened.length}, updated ${res.updated.length}, closed ${res.closed.length} (as of ${report.asof})`);
        if (res.opened.length) console.log(`  opened: ${res.opened.join(', ')}`);
        if (res.updated.length) console.log(`  updated: ${res.updated.join(', ')}`);
        if (res.closed.length) console.log(`  closed: ${res.closed.join(', ')}`);
    }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
    main();
}
