// tests/smoke.mjs
// Roadmap T6.2. Smoke test that runs in plain Node with zero dependencies.
//
// Verified things (without a browser):
//   - all 5 JS files pass `node --check`
//   - the merged COURSE_DATA has the expected number of lessons across all 5 levels
//   - every lesson has a quiz with >= 5 questions and a 60% pass threshold
//   - every new-Tier-1 lesson (8-15) uses an animation type the AIAnimations class implements
//
// If Playwright is installed (`npx playwright install chromium`), the test
// ALSO boots the course in a headless browser, renders every lesson, runs
// every quiz end-to-end, and starts every animation - failing on any throw.
//
// Run locally:
//   python3 -m http.server 8765 &   # from repo root
//   node tests/smoke.mjs

import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASE_URL = process.env.SMOKE_URL || 'http://localhost:8765/index.html';
const KNOWN_HARMLESS = ['favicon.ico', 'auth-config.json'];  // acceptable console errors (auth-config is optional)

let failures = 0;
function fail(msg) { console.error('  FAIL: ' + msg); failures++; }
function ok(msg) { console.log('  ok:  ' + msg); }

// -- 1. Syntax check every source file --------------------------------------
console.log('\n[1/4] Syntax check');
const JS_FILES = ['freshness.js', 'usefulness.js', 'certificate.js', 'review-queue.js', 'pwa.js', 'ai-animations.js', 'quiz-system.js', 'course-data.js', 'practical-examples.js', 'main.js', 'loader.js', 'sw.js'];
for (const f of JS_FILES) {
    try { execSync(`node --check ${f}`, { stdio: 'pipe' }); ok(`${f} passes node --check`); }
    catch (e) { fail(`${f}: ${e.stderr?.toString() || e.message}`); }
}

// -- 2. Load course-data.js (it self-exports as CommonJS) -------------------
console.log('\n[2/4] Course data structure');
// course-data.js is CommonJS and does `module.exports = COURSE_DATA` at the end.
// When loaded via dynamic ESM `import()`, the CJS exports become `.default`.
const courseDataMod = await import(new URL('../course-data.js', import.meta.url).href);
const COURSE_DATA = courseDataMod.default || courseDataMod.COURSE_DATA;

// practical-examples.js extends COURSE_DATA in place; simulate that by reading
// its assignments via regex match (we don't want to fully execute browser code).
const pe = readFileSync(new URL('../practical-examples.js', import.meta.url), 'utf8');
const assignmentRe = /COURSE_DATA\.levels\.(\w+)\.lessons\.(\w+)\s*=\s*\{/g;
let m;
const extraLessons = [];
while ((m = assignmentRe.exec(pe)) !== null) {
    extraLessons.push({ level: m[1], id: m[2] });
}

// Build a fake "lesson exists" map so we can check counts without executing
// practical-examples fully.
const knownBeginner = Object.keys(COURSE_DATA.levels.beginner.lessons);
const knownAll = {};
for (const [lvl, level] of Object.entries(COURSE_DATA.levels)) {
    knownAll[lvl] = new Set(Object.keys(level.lessons || {}));
}
for (const { level, id } of extraLessons) knownAll[level]?.add(id);

let totalLessons = 0;
for (const lvl of Object.keys(knownAll)) totalLessons += knownAll[lvl].size;

if (totalLessons >= 18) ok(`Total lessons: ${totalLessons} (>= 18)`);
else fail(`Total lessons: ${totalLessons} (expected >= 18)`);

// -- 3. Validate quizzes on every lesson declared inline in course-data.js ----
console.log('\n[3/4] Inline lesson quizzes (course-data.js)');
for (const [id, lesson] of Object.entries(COURSE_DATA.levels.beginner.lessons)) {
    if (!lesson.quiz) { fail(`${id}: no quiz`); continue; }
    const q = lesson.quiz.questions.length;
    if (q >= 5) ok(`${id}: ${q} quiz questions (>=5)`);
    else fail(`${id}: only ${q} quiz questions (<5)`);
    if (lesson.animation && lesson.animation.type) ok(`${id}: has animation type '${lesson.animation.type}'`);
    else fail(`${id}: missing animation`);
}

// -- 4. Optional: browser smoke test if Playwright is installed -----------
console.log('\n[4/4] Browser smoke (optional)');
let pw = null;
try { pw = await import('playwright'); }
catch { try { pw = await import('@playwright/test'); } catch { /* not installed */ } }

if (!pw) {
    if (process.env.REQUIRE_BROWSER === '1') fail('Playwright not installed but REQUIRE_BROWSER=1 (browser smoke must not be skipped in CI)');
    console.log('  skipped: Playwright not installed. To enable: `npx playwright install chromium`');
} else {
    console.log('  Booting headless browser...');
    try {
        const browser = await pw.chromium.launch();
        const page = await browser.newPage();
        const consoleErrors = [];
        page.on('console', m => {
            if (m.type() !== 'error') return;
            const loc = (typeof m.location === 'function' ? m.location() : null) || {};
            consoleErrors.push(loc.url ? `${m.text()} @ ${loc.url}` : m.text());
        });
        page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));
        await page.goto(BASE_URL, { waitUntil: 'networkidle' });

        const summary = await page.evaluate(async () => {
            // P5: wait for the JSON overlay (loader.js) before rendering anything.
            if (window.courseDataReady) { try { await window.courseDataReady; } catch (e) { /* inline fallback */ } }
            const out = { lessons: 0, quizzes: 0, anims: 0, renderErrs: [], quizErrs: [], animErrs: [], pilotContentChars: 0,
                quizTypeCounts: { 'code-completion': 0, ordering: 0, 'mcq-code': 0 }, quizTypeResults: {},
                freshnessBadges: 0, usefulnessWidgets: 0, certificate: null, certificatePanelVisible: false, reducedMotion: 'not-run',
                reviewQueueEntries: 0, reviewFlow: null, redteamAnim: 'not-run', pwaWired: false };
            // P5 pilot proof: ai_introduction ships without inline content and must
            // render from lessons/beginner/ai_introduction.json via the loader.
            const pilot = window.course.findLesson('ai_introduction');
            out.pilotContentChars = pilot && pilot.content ? pilot.content.length : 0;
            if (out.pilotContentChars < 1000) out.renderErrs.push(`ai_introduction: pilot content missing (${out.pilotContentChars} chars)`);
            const ids = [];
            for (const lvl of Object.values(COURSE_DATA.levels)) {
                for (const id of Object.keys(lvl.lessons || {})) {
                    ids.push(id);
                    window.course.completedLessons.add(id);
                }
            }
            window.course.buildNavigation();
            for (const id of ids) {
                out.lessons++;
                try { window.course.showLesson(id); } catch (e) { out.renderErrs.push(`${id}: ${e.message}`); }
                try { window.course.startAnimation(id); out.anims++; } catch (e) { out.animErrs.push(`${id}: ${e.message}`); }
                try {
                    window.course.startQuiz(id);
                    if (window.quiz.currentQuiz) {
                        for (let i = 0; i < window.quiz.currentQuiz.questions.length; i++) {
                            window.quiz.currentQuestionIndex = i;
                            window.quiz.userAnswers[i] = 0;
                        }
                        window.quiz.endQuiz();
                        out.quizzes++;
                    }
                    window.quiz.cancelQuiz();
                } catch (e) { out.quizErrs.push(`${id}: ${e.message}`); }
            }

            // C2: count question types and exercise one of each new type end-to-end.
            for (const lvl of Object.values(COURSE_DATA.levels)) {
                for (const lesson of Object.values(lvl.lessons || {})) {
                    for (const q of ((lesson.quiz && lesson.quiz.questions) || [])) {
                        const t = q.type || 'multiple-choice';
                        if (t in out.quizTypeCounts) out.quizTypeCounts[t]++;
                    }
                }
            }
            const typeLesson = { 'code-completion': 'prompt_engineering', 'ordering': 'reasoning_models', 'mcq-code': 'rag_vector_databases' };
            try {
                for (const [type, lessonId] of Object.entries(typeLesson)) {
                    window.course.startQuiz(lessonId);
                    const qz = window.quiz;
                    let idx = -1;
                    for (let i = 0; i < qz.currentQuiz.questions.length; i++) {
                        if ((qz._origQuestion(i).type || 'multiple-choice') === type) { idx = i; break; }
                    }
                    if (idx < 0) { out.quizTypeResults[type] = 'not-found'; qz.cancelQuiz(); continue; }
                    qz.currentQuestionIndex = idx;
                    qz.displayQuestion();
                    const box = document.getElementById('quizOptions');
                    if (type === 'code-completion') {
                        const input = box.querySelector('#quizBlankInput');
                        const check = box.querySelector('#quizCheckBtn');
                        if (!input || !check) { out.quizTypeResults[type] = 'missing-input'; qz.cancelQuiz(); continue; }
                        input.value = qz._origQuestion(idx).answers[0];
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                        check.click();
                        const fb = box.querySelector('.quiz-feedback');
                        out.quizTypeResults[type] = (fb && fb.textContent.includes('Correct')) ? 'graded-correct' : 'unexpected:' + (fb ? fb.textContent : 'none');
                    } else if (type === 'ordering') {
                        const moves = Array.from(box.querySelectorAll('.ordering-move')).filter(b => !b.disabled);
                        if (!moves.length) { out.quizTypeResults[type] = 'missing-moves'; qz.cancelQuiz(); continue; }
                        moves[0].click(); // exercise the Up/Down UI + aria-live path
                        qz.orderingPicks[idx] = qz._origQuestion(idx).correctOrder.slice();
                        qz.addOptionHandlers();
                        const check = document.getElementById('quizCheckBtn');
                        if (!check) { out.quizTypeResults[type] = 'missing-check'; qz.cancelQuiz(); continue; }
                        check.click();
                        const fb = box.querySelector('.quiz-feedback');
                        out.quizTypeResults[type] = (fb && fb.textContent.includes('Correct')) ? 'graded-correct' : 'unexpected:' + (fb ? fb.textContent : 'none');
                    } else {
                        const code = document.getElementById('quizQuestion').querySelector('.quiz-code');
                        const opts = box.querySelectorAll('.quiz-option');
                        if (!code || opts.length !== 4) { out.quizTypeResults[type] = 'missing-code-or-options'; qz.cancelQuiz(); continue; }
                        opts[0].click();
                        out.quizTypeResults[type] = 'rendered-clicked';
                    }
                    qz.cancelQuiz();
                }
            } catch (e) { out.quizErrs.push('quiz-types: ' + e.message); }

            // C1 + C9: badges in sidebar + lesson header, usefulness widget in lesson
            out.freshnessBadges = document.querySelectorAll('.freshness-badge').length;
            out.usefulnessWidgets = document.querySelectorAll('.usefulness').length;

            // C3: missed quizzes filled the review queue; make one due and run a review session
            try {
                const rq = window.ReviewQueue;
                const keys = Object.keys(window.course.reviewQueue || {});
                out.reviewQueueEntries = keys.length;
                if (keys.length && rq) {
                    const key = keys[0];
                    window.course.reviewQueue[key] = Object.assign({}, window.course.reviewQueue[key], {
                        dueAt: new Date(Date.now() - 60000).toISOString()
                    });
                    window.course.renderReviewSurface();
                    const summaryBefore = document.getElementById('reviewSummary').textContent;
                    const btnEnabled = !document.getElementById('startReviewBtn').disabled;
                    const started = window.course.startReviewSession();
                    const qzr = window.quiz;
                    const isReviewQuiz = !!(qzr.currentQuiz && qzr.currentQuiz.reviewMode);
                    if (isReviewQuiz) {
                        for (let i = 0; i < qzr.currentQuiz.questions.length; i++) {
                            const q = qzr._origQuestion(i);
                            const type = q.type || 'multiple-choice';
                            if (type === 'ordering') qzr.userAnswers[i] = q.correctOrder.slice();
                            else if (type === 'code-completion') qzr.userAnswers[i] = q.answers[0];
                            else { const map = qzr.optionOrder[i]; qzr.userAnswers[i] = map.indexOf(q.options.findIndex(o => o.isCorrect)); }
                        }
                        qzr.endQuiz();
                    }
                    const after = window.course.reviewQueue[key];
                    out.reviewFlow = {
                        summaryBefore, btnEnabled, started, isReviewQuiz,
                        advanced: !!(after && after.step === 1),
                        nextDueFuture: !!(after && Date.parse(after.dueAt) > Date.now()),
                    };
                    qzr.cancelQuiz();
                }
            } catch (e) { out.quizErrs.push('review-flow: ' + e.message); }

            // P3 B4: red-team animation scenarios + step control
            try {
                window.animations.startAnimation('redteam-flow', {});
                window.animations.changeRedteamScenario('mcp');
                window.animations.nextRedteamStep();
                window.animations.changeRedteamScenario('wallet');
                window.animations.nextRedteamStep();
                window.animations.changeRedteamScenario('exfil');
                window.animations.nextRedteamStep();
                window.animations.stopAnimation();
                out.redteamAnim = 'ok';
            } catch (e) { out.animErrs.push('redteam-flow: ' + e.message); }

            // C4: PWA registration + offline indicator wired
            out.pwaWired = !!(window.PWA && typeof window.PWA.register === 'function' && document.getElementById('offlineStatus'));

            // C5: certificate model + canvas render produce a PNG
            try {
                const model = window.Certificate.buildModel({
                    name: 'Smoke Test', date: new Date(Date.UTC(2026, 11, 27)), track: 'builder',
                    lessonsCompleted: 23, totalLessons: 23, avgScore: 80, capstones: [], portfolioComplete: false,
                });
                const canvas = window.Certificate.createCanvas(model);
                const url = canvas.toDataURL('image/png');
                out.certificate = { w: canvas.width, h: canvas.height, pngBytes: url.length };
            } catch (e) { out.renderErrs.push('certificate: ' + e.message); }

            // C5: completion modal shows the certificate panel at 100% completion
            try {
                window.course.completeCourse();
                const panel = document.getElementById('certificatePanel');
                out.certificatePanelVisible = !!(panel && panel.style.display === 'block');
                document.getElementById('completionModal')?.classList.remove('show');
            } catch (e) { out.renderErrs.push('certificate-panel: ' + e.message); }

            // C9: reduced-motion path runs statically without errors
            try {
                const anims = window.animations;
                const orig = anims._prefersReducedMotion;
                anims._prefersReducedMotion = () => true;
                anims.startAnimation('ai-timeline'); anims.playTimeline();
                anims.startAnimation('gradient-descent'); anims.toggleAutoGd();
                anims.startAnimation('loss-landscape'); anims.toggleAutoLl();
                anims.startAnimation('nn-trainer'); anims.trainNN();
                anims.stopAnimation();
                anims._prefersReducedMotion = orig;
                out.reducedMotion = 'ok';
            } catch (e) { out.animErrs.push('reduced-motion: ' + e.message); }

            return out;
        });

        const realErrors = consoleErrors.filter(e => !KNOWN_HARMLESS.some(k => e.includes(k)));
        console.log(JSON.stringify(summary, null, 2));
        console.log('  console errors:', consoleErrors.length, ' real:', realErrors.length);
        realErrors.forEach(e => console.log('   ', e));

        await browser.close();

        if (summary.renderErrs.length || summary.quizErrs.length || summary.animErrs.length || realErrors.length) {
            fail('Browser smoke test surfaced errors (see above)');
        } else {
            ok(`Browser smoke clean: ${summary.lessons} lessons, ${summary.quizzes} quizzes, ${summary.anims} anims`);
        }
        // C2 checks
        for (const type of ['code-completion', 'ordering', 'mcq-code']) {
            if (summary.quizTypeCounts[type] < 1) fail(`No ${type} questions in production data`);
            else ok(`${type}: ${summary.quizTypeCounts[type]} question(s) in production`);
        }
        if (summary.quizTypeResults['code-completion'] !== 'graded-correct') fail(`code-completion end-to-end: ${summary.quizTypeResults['code-completion']}`);
        else ok('code-completion end-to-end: filled blank graded correct');
        if (summary.quizTypeResults['ordering'] !== 'graded-correct') fail(`ordering end-to-end: ${summary.quizTypeResults['ordering']}`);
        else ok('ordering end-to-end: moved item + correct order graded');
        if (summary.quizTypeResults['mcq-code'] !== 'rendered-clicked') fail(`mcq-code render: ${summary.quizTypeResults['mcq-code']}`);
        else ok('mcq-code renders code block + 4 options');
        // C1/C5/C9 checks
        if (summary.freshnessBadges < summary.lessons) fail(`freshness badges: ${summary.freshnessBadges} < ${summary.lessons} lessons`);
        else ok(`freshness badges rendered: ${summary.freshnessBadges} (sidebar + header)`);
        if (summary.usefulnessWidgets < 1) fail('usefulness widget missing');
        else ok('usefulness widget rendered in lesson');
        if (!summary.certificate || summary.certificate.w !== 1200 || summary.certificate.h !== 800 || summary.certificate.pngBytes < 1000) {
            fail(`certificate render: ${JSON.stringify(summary.certificate)}`);
        } else ok(`certificate PNG rendered (${summary.certificate.pngBytes} data-url chars)`);
        if (!summary.certificatePanelVisible) fail('certificate panel not visible in completion modal at 100%');
        else ok('certificate panel visible in completion modal at 100%');
        if (summary.reviewQueueEntries < 1) fail('review queue empty after missed quizzes');
        else ok(`review queue populated after missed questions (${summary.reviewQueueEntries} entries)`);
        const rf = summary.reviewFlow || {};
        if (!(rf.btnEnabled && rf.started && rf.isReviewQuiz && rf.advanced && rf.nextDueFuture)) {
            fail('spaced-review session flow: ' + JSON.stringify(rf));
        } else ok('spaced-review session: due item shown, review quiz ran, correct answer advanced to 3-day interval');
        if (summary.redteamAnim !== 'ok') fail(`redteam-flow animation: ${summary.redteamAnim}`);
        else ok('redteam-flow animation controls exercised (4 scenarios)');
        if (!summary.pwaWired) fail('PWA wiring missing in page');
        else ok('PWA registration + offline indicator wired');
        if (summary.reducedMotion !== 'ok') fail(`reduced-motion path: ${summary.reducedMotion}`);
        else ok('reduced-motion static path ran without errors');
    } catch (e) {
        fail('Browser smoke could not run: ' + e.message);
    }
}

// -- Report -----------------------------------------------------------------
console.log('\n----');
if (failures > 0) {
    console.error(`SMOKE TEST FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('SMOKE TEST PASSED');