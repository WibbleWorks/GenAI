// Generative AI & Machine Learning Course - Main System
// ======================================================

class AICourse {
    constructor() {
        // Course state
        this.currentLessonId = null;
        this.currentLevel = 'beginner';
        this.completedLessons = new Set();
        this.scores = {};
        this.weakAreas = [];
        this.strengths = [];
        this.timeSpent = 0;
        this.confidenceLevels = {};
        this.labChecksPassed = {}; // P1: {lessonId: [checkId]} persisted like scores
        this.capstonesSubmitted = {}; // P2: {capstoneId: {selfScore, link, date}}
        // PLAN 2026-12 P2 (C5/C9): certificate issue record + local-only usefulness votes
        this.certificateIssuedAt = null;
        this.certificateName = '';
        this.usefulness = this.loadUsefulness();
        // C3: spaced-repetition queue (additive progress field, SM-2-lite)
        this.reviewQueue = {};
        this.startTime = Date.now();
        
        // DOM elements
        this.lessonContainer = null;
        this.courseNav = null;
        this.progressFill = null;
        this.progressText = null;
        this.currentScoreEl = null;
        this.completedLessonsEl = null;
        this.masteredTopicsEl = null;
        this.avgScoreEl = null;
        this.confidenceLevelEl = null;
        
        // Systems
        this.animations = null;
        this.quiz = null;
        this.courseData = null;
        
        // Timeline
        this.activityLog = [];
        
        this.init();
    }
    
    async init() {
        console.log('Initializing Generative AI & ML Course...');

        // Get DOM elements
        this.lessonContainer = document.getElementById('lessonContainer');
        this.courseNav = document.getElementById('courseNav');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.currentScoreEl = document.getElementById('currentScore');
        this.completedLessonsEl = document.getElementById('completedLessons');
        this.masteredTopicsEl = document.getElementById('masteredTopics');
        this.avgScoreEl = document.getElementById('avgScore');
        this.confidenceLevelEl = document.getElementById('confidenceLevel');

        // Load course data (P5: overlay JSON lessons first — JSON wins).
        this.loadCourseData();
        try {
            if (window.courseDataReady) {
                const jsonLessons = await window.courseDataReady;
                if (jsonLessons && jsonLessons.length && window.applyJsonLessons) {
                    const res = window.applyJsonLessons(this.courseData, jsonLessons);
                    console.log(`[loader] JSON overlay applied: ${res.applied.length} lessons` +
                        (res.missing.length ? ` (ignored unknown: ${res.missing.join(',')})` : ''));
                    // Overlay mutates the shared COURSE_DATA object in place;
                    // this.courseData already sees it (same reference).
                }
            }
        } catch (e) {
            console.warn('[loader] JSON overlay skipped, inline fallback:', e.message);
        }

        // Initialize systems
        this.animations = window.animations || null;
        this.quiz = window.quiz || null;

        // Load saved progress
        this.loadProgress();

        // Build navigation
        this.buildNavigation();
        this.renderReviewSurface();

        // Resume the last-viewed lesson if we have one, else fall back to first lesson
        const resumeLessonId = this.currentLessonId && this.findLesson(this.currentLessonId)
            ? this.currentLessonId
            : (this.getFirstLesson() ? this.getFirstLesson().id : null);

        if (resumeLessonId) {
            this.showLesson(resumeLessonId);
        }

        // T5.3 - Placement test: on first visit (zero completed lessons and
        // no record of having been offered the test), show a one-time overlay
        // inviting the user to test out of Foundations. Passing auto-completes
        // lessons 1-5 (AI Intro, ML Intro, NN Intro, Ethics, Math Refresher).
        if (this.completedLessons.size === 0 && !this._placementOffered()) {
            // Defer so the loading screen is hidden first
            setTimeout(() => this.offerPlacementTest(), 300);
        }

        // Hide loading screen
        const loadingScreen = document.getElementById('loadingScreen');
        if (loadingScreen) {
            loadingScreen.style.display = 'none';
        }

        // C4: register the service worker and show the offline-ready indicator.
        if (window.PWA && window.PWA.register) {
            window.PWA.register((state) => this.updateOfflineStatus(state));
        }

        // Set up interval to track time
        setInterval(() => this.updateTime(), 1000);

        // Add event listeners
        this.setupEventListeners();

        // T5.4 - Restore the learning-path badge if previously chosen
        this._restoreLearningPath();

        // Mobile nav toggle
        const navToggle = document.getElementById('navToggle');
        const sidebar = document.querySelector('.sidebar');
        if (navToggle && sidebar) {
            navToggle.addEventListener('click', () => {
                sidebar.classList.toggle('mobile-open');
            });
            // Close drawer when a nav item is clicked (mobile)
            sidebar.addEventListener('click', (e) => {
                if (e.target.closest('.nav-item') && window.innerWidth <= 900) {
                    sidebar.classList.remove('mobile-open');
                }
            });
        }
    }

    findLesson(lessonId) {
        if (!this.courseData) return null;
        for (const level of Object.values(this.courseData.levels)) {
            if (level.lessons && level.lessons[lessonId]) {
                return level.lessons[lessonId];
            }
        }
        return null;
    }

    // T5.3 - Placement test plumbing. We persist a single boolean in
    // localStorage so we only ever auto-offer the test once per browser.
    _placementOffered() {
        try { return localStorage.getItem('aiCoursePlacementOffered') === '1'; }
        catch (e) { return false; }
    }
    _markPlacementOffered() {
        try { localStorage.setItem('aiCoursePlacementOffered', '1'); }
        catch (e) { /* ignore quota */ }
    }

    offerPlacementTest() {
        // Don't offer if the user has any completed lessons or has dismissed before
        if (this.completedLessons.size > 0 || this._placementOffered()) return;
        this._markPlacementOffered();

        const overlay = document.createElement('div');
        overlay.id = 'placementOverlay';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(15, 23, 42, 0.85);
            display: flex; align-items: center; justify-content: center;
            z-index: 20000; padding: 1rem;
        `;
        overlay.innerHTML = `
            <div style="background: var(--surface-color); border-radius: 12px; padding: 2rem; max-width: 540px; box-shadow: var(--shadow-lg);">
                <h2 style="color: var(--ai-blue); margin-bottom: 0.5rem;">🎓 Welcome</h2>
                <p style="color: var(--text-secondary); margin-bottom: 1rem;">
                    Two quick choices to tailor the course to you. Both are reversible from the header.
                </p>

                <h3 style="color: var(--text-primary); font-size: 0.95rem; margin: 1rem 0 0.5rem;">1. Pick a learning path</h3>
                <p style="color: var(--text-muted); font-size: 0.8rem; margin-bottom: 0.75rem;">
                    Same content - different recommended order and emphasis in the side panel.
                </p>
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.5rem; margin-bottom: 1.25rem;">
                    <label style="padding: 0.75rem; background: var(--surface-light); border-radius: 8px; border: 2px solid var(--ai-blue); cursor: pointer;">
                        <input type="radio" name="path" value="builder" checked style="margin-bottom: 0.4rem;">
                        <strong>🔧 Builder</strong>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Code-first. Applied ML → LLM Systems → Capstone. Less theory, more shipping.</div>
                    </label>
                    <label style="padding: 0.75rem; background: var(--surface-light); border-radius: 8px; border: 2px solid transparent; cursor: pointer;">
                        <input type="radio" name="path" value="researcher" style="margin-bottom: 0.4rem;">
                        <strong>🔬 Researcher</strong>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Math-first. Math Refresher → DL → Eval → Research topics. Theory + rigor.</div>
                    </label>
                    <label style="padding: 0.75rem; background: var(--surface-light); border-radius: 8px; border: 2px solid transparent; cursor: pointer;">
                        <input type="radio" name="path" value="leader" style="margin-bottom: 0.4rem;">
                        <strong>📊 Manager</strong>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Eval-first. Ethics → Eval → RAG → MLOps. Strategy + decisions, less code.</div>
                    </label>
                </div>

                <h3 style="color: var(--text-primary); font-size: 0.95rem; margin: 1rem 0 0.5rem;">2. Already know the foundations?</h3>
                <p style="color: var(--text-muted); font-size: 0.8rem; margin-bottom: 0.75rem;">
                    Take a placement test to skip Lessons 1-5 (5 core questions, pass at 60%, + 1 track bonus).
                </p>
                <div style="display: flex; gap: 0.75rem;">
                    <button class="btn-primary" id="placementStart" style="flex: 1;">📋 Take placement test</button>
                    <button class="btn-secondary" id="placementSkip" style="flex: 1;">Start from Lesson 1</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        // Highlight the selected path's label border
        overlay.querySelectorAll('input[name="path"]').forEach(r => {
            r.addEventListener('change', (e) => {
                overlay.querySelectorAll('input[name="path"]').forEach(other => {
                    other.parentElement.style.border = '2px solid transparent';
                });
                e.target.parentElement.style.border = '2px solid var(--ai-blue)';
            });
        });

        const choosePath = () => {
            const checked = overlay.querySelector('input[name="path"]:checked');
            const path = checked ? checked.value : 'builder';
            this.setLearningPath(path);
        };

        overlay.querySelector('#placementStart')?.addEventListener('click', () => {
            choosePath();
            overlay.remove();
            this.startPlacementTest();
        });
        overlay.querySelector('#placementSkip')?.addEventListener('click', () => {
            choosePath();
            overlay.remove();
        });
    }

    // Persist the learning path + badge. P3: Next-Lesson skips lessons optional
    // for the path (getAdjacentLessons) and the sidebar tags them; content is
    // never forked. 'leader' id displays as Manager (PLAN D-track).
    setLearningPath(path) {
        const valid = ['builder', 'researcher', 'leader'];
        if (!valid.includes(path)) path = 'builder';
        this.learningPath = path;
        try { localStorage.setItem('aiCourseLearningPath', path); } catch (e) { /* quota */ }

        // Show a path badge in the header next to the progress text
        const labels = { builder: '🔧 Builder', researcher: '🔬 Researcher', leader: '📊 Manager' };
        let badge = document.getElementById('pathBadge');
        if (!badge) {
            badge = document.createElement('span');
            badge.id = 'pathBadge';
            badge.style.cssText = 'margin-left: 0.75rem; padding: 0.15rem 0.5rem; background: var(--primary-bg); color: #c5d4e3; border: 1px solid var(--ai-blue); border-radius: 9999px; font-size: 0.75rem; font-weight: 600;';
            const progress = document.querySelector('.progress-container');
            if (progress) progress.appendChild(badge);
        }

        // Recommended first lesson per path
        const startByPath = {
            builder: 'practical_scikit',     // Lesson 7: scikit-learn
            researcher: 'math_refresher',    // Lesson 5: Math refresher (optional but emphasized)
            leader: 'ai_ethics'              // Lesson 4: Ethics
        };
        // We don't auto-jump (the user might want placement test first),
        // but log the suggested starting point so it's visible in the console.
        const recId = startByPath[path] || startByPath.builder;
        const rec = this.findLesson(recId);
        if (rec) this.logActivity(`Learning path: ${path}. Recommended start: Lesson ${rec.number} - ${rec.title}`);
    }

    // Restore the path badge and stored value on reload.
    _restoreLearningPath() {
        let path = 'builder';
        try { path = localStorage.getItem('aiCourseLearningPath') || 'builder'; } catch (e) { /* quota */ }
        this.learningPath = path;
        const labels = { builder: '🔧 Builder', researcher: '🔬 Researcher', leader: '📊 Manager' };
        let badge = document.getElementById('pathBadge');
        if (!badge) {
            badge = document.createElement('span');
            badge.id = 'pathBadge';
            badge.style.cssText = 'margin-left: 0.75rem; padding: 0.15rem 0.5rem; background: var(--primary-bg); color: #c5d4e3; border: 1px solid var(--ai-blue); border-radius: 9999px; font-size: 0.75rem; font-weight: 600;';
            const progress = document.querySelector('.progress-container');
            if (progress) progress.appendChild(badge);
        }
        this.updatePathBadge();
    }

    // The placement test draws one question from each of the 5 Foundations
    // quizzes (Lessons 1-5) so passing requires breadth, not one topic.
    startPlacementTest() {
        const foundationsIds = ['ai_introduction', 'ml_introduction', 'neural_networks_intro', 'ai_ethics', 'math_refresher'];
        const questions = [];
        for (const id of foundationsIds) {
            const lesson = this.findLesson(id);
            if (!lesson || !lesson.quiz || !lesson.quiz.questions.length) continue;
            // Use the first question from each lesson's quiz (deterministic; the
            // quiz system shuffles at runtime, but the placement test is its own
            // path so we just pick one per topic).
            const q = lesson.quiz.questions[0];
            questions.push({ ...q, concept: q.concept || id });
        }
        if (questions.length === 0) return;

        // P3: one track-specific bonus question. Scored separately as a track
        // signal — it never affects the 60% pass/fail on the core five.
        const BONUS = {
            builder: {
                id: 'qb', type: 'multiple-choice', concept: 'Debugging',
                question: 'This snippet fails: model.fit(X_train) with an error about y. What is wrong?',
                options: [
                    { text: 'fit needs both features and labels: model.fit(X_train, y_train)', isCorrect: true },
                    { text: 'The model needs more data', isCorrect: false },
                    { text: 'Wrong model class entirely', isCorrect: false },
                    { text: 'Features must be scaled first', isCorrect: false }
                ],
                explanation: 'Supervised fit takes (X, y). The error names the missing labels.',
                difficulty: 2
            },
            researcher: {
                id: 'qb', type: 'multiple-choice', concept: 'Gradients',
                question: 'For L(w) = (w-3)^2, gradient descent w -= lr*2(w-3) from w=0 with a small lr converges to?',
                options: [
                    { text: '3 (the minimum)', isCorrect: true },
                    { text: '0 (the start)', isCorrect: false },
                    { text: 'It diverges', isCorrect: false },
                    { text: '-3', isCorrect: false }
                ],
                explanation: 'The gradient 2(w-3) is zero at w=3, the unique minimum.',
                difficulty: 2
            },
            leader: {
                id: 'qb', type: 'multiple-choice', concept: 'Slice triage',
                question: 'Model: 95% overall accuracy but 60% on one customer segment. First move?',
                options: [
                    { text: 'Hold the launch; investigate the slice (data, labels, impact) before shipping', isCorrect: true },
                    { text: 'Ship — 95% overall is enough', isCorrect: false },
                    { text: 'Delete the segment from eval', isCorrect: false },
                    { text: 'Collect more random data', isCorrect: false }
                ],
                explanation: 'Aggregate metrics hide slice failures (Lesson 4). Diagnose before deciding.',
                difficulty: 2
            }
        };
        const bonusQ = { ...(BONUS[this.learningPath] || BONUS.builder), bonus: true };
        questions.push(bonusQ);

        const overlay = document.createElement('div');
        overlay.id = 'placementTest';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(15, 23, 42, 0.95);
            display: flex; align-items: flex-start; justify-content: center;
            z-index: 20000; padding: 2rem 1rem; overflow-y: auto;
        `;
        const passingScore = 60;
        const total = questions.length;
        const answers = new Array(total).fill(null);

        const render = () => {
            let body = `<div style="background: var(--surface-color); border-radius: 12px; padding: 2rem; max-width: 640px; width: 100%;">`;
            body += `<h2 style="color: var(--ai-blue); margin-bottom: 0.5rem;">📋 Placement Test</h2>`;
            body += `<p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 1.5rem;">5 core questions + 1 ${this.learningPath || 'builder'}-track bonus (signal only). Pass at ${passingScore}% on the core five to skip Foundations.</p>`;
            questions.forEach((q, qi) => {
                body += `<div style="margin: 1.25rem 0; padding: 1rem; background: var(--surface-light); border-radius: 8px;">`;
                body += `<p style="font-weight: 600; margin-bottom: 0.75rem;">Q${qi + 1}. ${q.question}</p>`;
                q.options.forEach((opt, oi) => {
                    const selected = answers[qi] === oi;
                    const isAnswered = answers[qi] !== null;
                    let cls = 'quiz-option';
                    if (selected) cls += ' selected';
                    body += `<div class="${cls}" data-q="${qi}" data-o="${oi}" role="button" tabindex="0" style="padding: 0.5rem; margin: 0.25rem 0; border-radius: 6px; cursor: pointer;">${String.fromCharCode(65 + oi)}. ${opt.text}</div>`;
                });
                body += `</div>`;
            });
            body += `<button class="btn-primary" id="placementSubmit" style="width: 100%; margin-top: 1rem;">Submit placement test</button>`;
            body += `<button class="btn-secondary" id="placementCancel" style="width: 100%; margin-top: 0.5rem;">Cancel</button>`;
            body += `</div>`;
            overlay.innerHTML = body;

            overlay.querySelectorAll('.quiz-option').forEach(el => {
                const handle = () => {
                    const qi = parseInt(el.dataset.q, 10);
                    const oi = parseInt(el.dataset.o, 10);
                    if (answers[qi] !== null) return; // lock once answered
                    answers[qi] = oi;
                    el.parentElement.querySelectorAll('.quiz-option').forEach(o => o.classList.remove('selected'));
                    el.classList.add('selected');
                };
                el.addEventListener('click', handle);
                el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handle(); } });
            });

            overlay.querySelector('#placementSubmit')?.addEventListener('click', () => {
                if (answers.some(a => a === null)) {
                    alert('Please answer all questions before submitting.');
                    return;
                }
                // P3: pass/fail on the core five only; bonus is a track signal.
                let correct = 0, bonusCorrect = false;
                questions.forEach((q, qi) => {
                    if (q.bonus) { bonusCorrect = q.options[answers[qi]].isCorrect; return; }
                    if (q.options[answers[qi]].isCorrect) correct++;
                });
                const coreTotal = total - 1;
                const score = Math.round((correct / coreTotal) * 100);
                this.scorePlacementTest(score, correct, coreTotal, passingScore, foundationsIds, bonusCorrect);
                overlay.remove();
            });
            overlay.querySelector('#placementCancel')?.addEventListener('click', () => overlay.remove());
        };
        render();
        document.body.appendChild(overlay);
    }

    // On pass, mark all Foundations lessons complete with a synthetic 100%
    // score so the rest of the course's prereq gating opens up.
    scorePlacementTest(score, correct, total, passingScore, foundationsIds, bonusCorrect) {
        const passed = score >= passingScore;
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(15, 23, 42, 0.85);
            display: flex; align-items: center; justify-content: center;
            z-index: 20000; padding: 1rem;
        `;
        overlay.innerHTML = `
            <div style="background: var(--surface-color); border-radius: 12px; padding: 2rem; max-width: 420px; text-align: center;">
                <h2 style="color: ${passed ? 'var(--ai-green)' : 'var(--ai-orange)'}; margin-bottom: 0.5rem;">
                    ${passed ? '🎉 Passed!' : '📚 Keep going'}
                </h2>
                <p style="color: var(--text-secondary); margin-bottom: 1.5rem;">
                    You scored ${score}% (${correct} of ${total}).
                    ${passed
                        ? 'Foundations (Lessons 1-5) marked complete. Jump to Lesson 7.'
                        : 'You need 60% to skip Foundations. Start from Lesson 1 - you can retake the test any time from the nav header.'}
                    <br><span style="font-size: 0.85rem; color: var(--text-muted);">Track bonus (${this.learningPath || 'builder'}): ${bonusCorrect ? 'correct ✓' : 'missed'} — signal only, not scored.</span>
                </p>
                <button class="btn-primary" id="placementDone" style="width: 100%;">${passed ? 'Jump to Lesson 7' : 'Start from Lesson 1'}</button>
            </div>
        `;
        document.body.appendChild(overlay);

        if (passed) {
            // Mark all 5 Foundations lessons complete with a synthetic 100% score,
            // so the next-tier lessons unlock. Log it so it's visible in the activity feed.
            foundationsIds.forEach(id => {
                this.completedLessons.add(id);
                this.scores[id] = 100;
                this.confidenceLevels[id] = 100; // mastered
            });
            this.saveProgress();
            this.updateNavigation();
            this.updateProgress();
            this.logActivity(`Placement test passed (${score}%, bonus ${bonusCorrect ? 'correct' : 'missed'}); Foundations marked complete`);
        } else {
            this.logActivity(`Placement test failed (${score}%, bonus ${bonusCorrect ? 'correct' : 'missed'}); starting from Lesson 1`);
        }

        overlay.querySelector('#placementDone')?.addEventListener('click', () => {
            overlay.remove();
            // On pass jump to Lesson 7 (scikit-learn); on fail start at Lesson 1.
            // Either way the user is now in the course proper.
            const targetId = passed ? 'practical_scikit' : 'ai_introduction';
            if (this.findLesson(targetId)) this.showLesson(targetId);
        });
    }

    getFirstLesson() {
        if (!this.courseData) return null;

        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];

        for (const levelKey of levelOrder) {
            const level = this.courseData.levels[levelKey];
            if (level && level.lessons) {
                const firstLessonId = Object.keys(level.lessons)[0];
                if (firstLessonId) {
                    return level.lessons[firstLessonId];
                }
            }
        }
        
        return null;
    }
    
    loadCourseData() {
        if (typeof COURSE_DATA !== 'undefined') {
            this.courseData = COURSE_DATA;
            console.log('Course data loaded successfully');
        } else {
            console.error('Course data not found');
            this.courseData = { levels: {} };
        }
    }
    
    loadProgress() {
        try {
            const saved = localStorage.getItem('aiCourseProgress');
            if (saved) {
                const progress = JSON.parse(saved);
                this.completedLessons = new Set(progress.completedLessons || []);
                this.scores = progress.scores || {};
                this.weakAreas = progress.weakAreas || [];
                this.timeSpent = progress.timeSpent || 0;
                this.confidenceLevels = progress.confidenceLevels || {};
                this.currentLessonId = progress.currentLessonId || null;
                this.labChecksPassed = progress.labChecksPassed || {};
                this.capstonesSubmitted = progress.capstonesSubmitted || {};
                this.certificateIssuedAt = progress.certificateIssuedAt || null;
                this.certificateName = progress.certificateName || '';
                this.reviewQueue = (window.ReviewQueue && window.ReviewQueue.parse)
                    ? window.ReviewQueue.parse(progress.reviewQueue) : (progress.reviewQueue || {});
                // Absent key = save written before the P2 gate existed (grandfather path).
                this._loadedWithoutCapstoneKey = !('capstonesSubmitted' in progress);
                // P5: schema version + id aliases. v1 saves predate the field.
                this.progressVersion = progress.version || 1;
                const aliases = { quantum_ai_intersection: 'frontier_map' };
                for (const [oldId, newId] of Object.entries(aliases)) {
                    if (this.completedLessons.has(oldId) && this.findLesson(newId)) {
                        this.completedLessons.add(newId);
                    }
                }
                console.log('Progress loaded:', progress);
            }
        } catch (e) {
            console.log('No saved progress found');
        }
    }

    saveProgress() {
        try {
            const progress = {
                version: 2, // P5: progress schema version (migrations in loadProgress)
                completedLessons: Array.from(this.completedLessons),
                scores: this.scores,
                weakAreas: this.weakAreas,
                timeSpent: this.timeSpent,
                confidenceLevels: this.confidenceLevels,
                currentLessonId: this.currentLessonId,
                learningPath: this.learningPath,
                labChecksPassed: this.labChecksPassed,
                capstonesSubmitted: this.capstonesSubmitted,
                certificateIssuedAt: this.certificateIssuedAt,
                certificateName: this.certificateName,
                reviewQueue: this.reviewQueue
            };
            localStorage.setItem('aiCourseProgress', JSON.stringify(progress));
            // Also push to Supabase if the user is logged in (auth.js)
            if (window.authSync && window.authSync.isEnabled && window.authSync.isEnabled()) {
                window.authSync.syncToServer();
            }
        } catch (e) {
            console.error('Failed to save progress:', e);
        }
    }
    
    setupEventListeners() {
        // Panel toggle
        const togglePanel = document.getElementById('togglePanel');
        const interactivePanel = document.getElementById('interactivePanel');

        if (togglePanel && interactivePanel) {
            togglePanel.addEventListener('click', () => {
                const isHidden = interactivePanel.style.display === 'none';
                interactivePanel.style.display = isHidden ? 'flex' : 'none';
                togglePanel.textContent = isHidden ? '▶' : '◀';
            });
        }

        // Modal closes - animation modal
        const closeModal = document.querySelector('#animationModal .close-modal');
        const animationModal = document.getElementById('animationModal');

        if (closeModal && animationModal) {
            closeModal.addEventListener('click', () => {
                animationModal.classList.remove('show');
            });
        }

        // Completion modal close (the modal was missing a close button in the original HTML;
        // index.html now has one). Handle outside-click for both modals.
        const completionModal = document.getElementById('completionModal');
        const closeCompletion = completionModal?.querySelector('.close-modal');
        const restartCourse = document.getElementById('restartCourse');
        const continueLearning = document.getElementById('continueLearning');

        if (closeCompletion) {
            closeCompletion.addEventListener('click', () => {
                completionModal.classList.remove('show');
            });
        }

        if (restartCourse) {
            restartCourse.addEventListener('click', () => {
                completionModal.classList.remove('show');
                this.restartCourse();
            });
        }

        if (continueLearning) {
            continueLearning.addEventListener('click', () => {
                completionModal.classList.remove('show');
            });
        }

        // Outside-click dismissal for both modals
        window.addEventListener('click', (e) => {
            if (e.target === animationModal) {
                animationModal.classList.remove('show');
            }
            if (e.target === completionModal) {
                completionModal.classList.remove('show');
            }
        });

        // Esc key dismisses modals
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (animationModal) animationModal.classList.remove('show');
                if (completionModal) completionModal.classList.remove('show');
            }
        });

        // Progress menu: export / import / reset
        const exportBtn = document.getElementById('exportProgress');
        const importBtn = document.getElementById('importProgress');
        const resetBtn = document.getElementById('resetProgress');
        const importFileInput = document.getElementById('importFileInput');

        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportProgress());
        }
        if (importBtn) {
            importBtn.addEventListener('click', () => importFileInput?.click());
        }
        if (importFileInput) {
            importFileInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) this.importProgress(file);
                e.target.value = ''; // allow re-importing the same file
            });
        }
        if (resetBtn) {
            resetBtn.addEventListener('click', () => this.confirmResetProgress());
        }
        // C5: certificate download from the completion modal
        const downloadCert = document.getElementById('downloadCertificate');
        if (downloadCert) {
            downloadCert.addEventListener('click', () => this.downloadCertificate());
        }
        // C3: spaced review surface
        const startReviewBtn = document.getElementById('startReviewBtn');
        if (startReviewBtn) {
            startReviewBtn.addEventListener('click', () => this.startReviewSession());
        }
        // C8: provider selector for variant-bearing code blocks
        const providerSelect = document.getElementById('providerToggle');
        if (providerSelect && window.ProviderToggle) {
            providerSelect.value = window.ProviderToggle.getActive();
            providerSelect.addEventListener('change', (e) => {
                window.ProviderToggle.setActive(e.target.value);
                this.applyProvider();
                this.logActivity(`Code examples provider: ${e.target.value}`);
            });
        }
    }

    // Export all progress as a downloadable JSON file.
    // Works with CCleaner: download before clearing cache, import after.
    // Works with multiple users: each user keeps their own JSON file.
    exportProgress() {
        try {
            const data = {
                version: '2.7.0',
                exportedAt: new Date().toISOString(),
                learningPath: this.learningPath || 'builder',
                completedLessons: Array.from(this.completedLessons),
                scores: this.scores,
                weakAreas: this.weakAreas,
                timeSpent: this.timeSpent,
                confidenceLevels: this.confidenceLevels,
                currentLessonId: this.currentLessonId,
                certificateIssuedAt: this.certificateIssuedAt,
                certificateName: this.certificateName,
                reviewQueue: this.reviewQueue,
                capstonesSubmitted: this.capstonesSubmitted,
                usefulness: (window.Usefulness && window.Usefulness.summary)
                    ? window.Usefulness.summary(this.usefulness || {}) : undefined,
            };
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const date = new Date().toISOString().slice(0, 10);
            a.download = `ai-course-progress-${date}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            this.logActivity('Progress exported to file');
        } catch (e) {
            console.error('Export failed:', e);
            alert('Could not export progress: ' + e.message);
        }
    }

    // Import progress from a previously downloaded JSON file.
    async importProgress(file) {
        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (!data || !Array.isArray(data.completedLessons)) {
                throw new Error('Invalid progress file format');
            }

            this.completedLessons = new Set(data.completedLessons);
            this.scores = data.scores || {};
            this.weakAreas = data.weakAreas || [];
            this.timeSpent = data.timeSpent || 0;
            this.confidenceLevels = data.confidenceLevels || {};
            this.currentLessonId = data.currentLessonId || null;
            this.certificateIssuedAt = data.certificateIssuedAt || null;
            this.certificateName = data.certificateName || '';
            this.reviewQueue = (window.ReviewQueue && window.ReviewQueue.parse)
                ? window.ReviewQueue.parse(data.reviewQueue) : (data.reviewQueue || {});
            if (data.capstonesSubmitted && typeof data.capstonesSubmitted === 'object') {
                this.capstonesSubmitted = data.capstonesSubmitted;
            }

            if (data.learningPath) {
                this.setLearningPath(data.learningPath);
            }

            this.saveProgress();
            this.buildNavigation();
            this.updateProgress();
            this.renderReviewSurface();

            // Resume the lesson
            const resumeId = this.currentLessonId && this.findLesson(this.currentLessonId)
                ? this.currentLessonId
                : (this.getFirstLesson() ? this.getFirstLesson().id : null);
            if (resumeId) this.showLesson(resumeId);

            this.logActivity(`Progress imported from ${file.name}`);

            // Confirm to the user
            const count = this.completedLessons.size;
            const total = Object.keys(this.scores).length;
            alert(`Progress loaded: ${count} lessons completed, ${total} quiz scores, ${Math.round(this.timeSpent / 60)} minutes spent.`);
        } catch (e) {
            console.error('Import failed:', e);
            alert('Could not load progress: ' + e.message);
        }
    }

    // Confirm before nuking all progress (more polite than instant destroy).
    confirmResetProgress() {
        if (this.completedLessons.size === 0) {
            alert('No progress to reset.');
            return;
        }
        if (confirm(`This will permanently delete ${this.completedLessons.size} completed lessons and all quiz scores. Export first if you want a backup.\n\nContinue?`)) {
            this.restartCourse();
        }
    }
    
    buildNavigation() {
        if (!this.courseNav || !this.courseData) return;
        
        let html = '';
        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
        
        levelOrder.forEach(levelKey => {
            const level = this.courseData.levels[levelKey];
            if (!level) return;
            
            // Add level header
            html += `
                <li class="nav-section-header" style="border-left: 3px solid ${level.color};">
                    <span style="color: var(--text-primary); font-weight: 600;">${level.icon} ${level.name}</span>
                </li>
            `;
            
            // Add lessons
            if (level.lessons) {
                Object.values(level.lessons).forEach(lesson => {
                    const isCompleted = this.completedLessons.has(lesson.id);
                    const isCurrent = this.currentLessonId === lesson.id;
                    const isUnlocked =
                        (lesson.prerequisites.length === 0 || 
                         lesson.prerequisites.every(prereq => this.completedLessons.has(prereq)));
                    
                    let classes = 'nav-item';
                    if (isCompleted) classes += ' completed';
                    if (isCurrent) classes += ' active';
                    if (!isUnlocked) classes += ' locked';
                    
                    // P3: dim + tag lessons optional for the current track
                    const trackNote = this.trackStatus(lesson) === 'optional'
                        ? '<span class="track-tag" title="Optional for your current track">· optional</span>' : '';
                    if (trackNote) classes += ' track-optional';
                    const fresh = this.freshnessInfo(lesson);
                    const freshBadge = `<span class="freshness-badge ${fresh.status}" title="Last verified ${fresh.lastVerified || 'unknown'}">${fresh.chip}</span>`;

                    html += `
                        <li class="${classes}" data-lesson="${lesson.id}" tabindex="0" aria-label="${isUnlocked ? 'Open lesson' : 'Locked lesson'}: ${lesson.number}. ${lesson.title}">
                            <span class="nav-indicator" aria-hidden="true"></span>
                            <span class="lesson-title">${lesson.number}. ${lesson.title}</span>
                            ${trackNote}
                            ${freshBadge}
                            ${lesson.level ? `<span class="level-badge ${lesson.level}">${lesson.level.toUpperCase()}</span>` : ''}
                        </li>
                    `;
                });
            }
        });

        this.courseNav.innerHTML = html;

        // Add event listeners (click + keyboard activation)
        document.querySelectorAll('.nav-item').forEach(item => {
            const open = () => {
                const lessonId = item.dataset.lesson;
                if (lessonId && !item.classList.contains('locked')) {
                    this.showLesson(lessonId);
                }
            };
            item.addEventListener('click', open);
            item.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    open();
                }
            });
        });
    }
    
    showLesson(lessonId) {
        if (!this.courseData || !this.lessonContainer) return;

        // If switching lessons, cancel any in-progress quiz (and its timer)
        if (this.currentLessonId !== lessonId && this.quiz && this.quiz.currentQuiz) {
            this.quiz.cancelQuiz();
        }

        this.currentLessonId = lessonId;

        // Find the lesson
        let lesson = null;
        let levelKey = null;

        for (const [level, data] of Object.entries(this.courseData.levels)) {
            if (data.lessons && data.lessons[lessonId]) {
                lesson = data.lessons[lessonId];
                levelKey = level;
                break;
            }
        }

        if (!lesson) {
            console.error('Lesson not found:', lessonId);
            return;
        }

        this.currentLevel = levelKey;

        // Compute prev/next lessons for navigation buttons
        const nav = this.getAdjacentLessons(lessonId);
        const fresh = this.freshnessInfo(lesson);
        const useful = this._usefulnessFor(lessonId);
        const dueReviews = (window.ReviewQueue && this.reviewQueue)
            ? window.ReviewQueue.dueItems(this.reviewQueue, new Date()).length : 0;

        // Update lesson content
        const content = `
            <div class="lesson-header">
                <div class="lesson-number">${lesson.number}</div>
                <div>
                    <h2 class="lesson-title">${lesson.title}</h2>
                    <p class="lesson-subtitle">${lesson.subtitle}</p>
                </div>
                <div class="lesson-badges">
                    <div class="level-badge ${levelKey}">${levelKey.toUpperCase()}</div>
                    <span class="freshness-badge ${fresh.status}" title="Last verified ${fresh.lastVerified || 'unknown'}">${fresh.label}</span>
                </div>
            </div>

            <div class="lesson-content">
                ${lesson.content}
            </div>

            <div class="usefulness" data-usefulness="${lessonId}">
                <span class="usefulness-q">Was this lesson useful?</span>
                <button type="button" class="usefulness-btn" data-vote="up" aria-pressed="${useful.mine === 'up'}"><span aria-hidden="true">👍</span> Yes <span class="usefulness-count" data-count="up">${useful.up}</span></button>
                <button type="button" class="usefulness-btn" data-vote="down" aria-pressed="${useful.mine === 'down'}"><span aria-hidden="true">👎</span> No <span class="usefulness-count" data-count="down">${useful.down}</span></button>
                <span class="usefulness-status" role="status" aria-live="polite">${useful.mine ? 'Saved locally: ' + (useful.mine === 'up' ? 'Yes' : 'No') : ''}</span>
            </div>

            <div style="display: flex; gap: 1rem; margin-top: 2rem; justify-content: center; flex-wrap: wrap;">
                <button class="btn-primary" onclick="course.startQuiz('${lessonId}')">
                    📝 Start Knowledge Check
                </button>
                ${lesson.animation ?
                    `<button class="btn-secondary" onclick="course.startAnimation('${lessonId}')">
                        🎮 Interactive Lab
                    </button>` : ''}
                ${dueReviews > 0 ?
                    `<button class="btn-secondary lesson-review-btn" onclick="course.startReviewSession()" title="Spaced review across lessons">
                        🔁 Spaced review (${dueReviews} due)
                    </button>` : ''}
                <button class="btn-secondary" onclick="course.exportNotebook('${lessonId}')">
                    📓 Export .ipynb
                </button>
            </div>

            <div class="lesson-nav-buttons" style="display: flex; justify-content: space-between; gap: 1rem; margin-top: 2rem; padding-top: 1.5rem; border-top: 1px solid var(--border-color);">
                <button class="btn-secondary" ${nav.prev ? `onclick="course.showLesson('${nav.prev.id}')"` : 'disabled style="opacity:0.4; cursor:not-allowed;"'}>
                    ← Previous: ${nav.prev ? nav.prev.title : 'Start of course'}
                </button>
                <button class="btn-primary" ${nav.next ? `onclick="course.showLesson('${nav.next.id}')"` : 'disabled style="opacity:0.4; cursor:not-allowed;"'}>
                    ${nav.next ? `Next: ${nav.next.title} →` : 'Course complete →'}
                </button>
            </div>
        `;

        this.lessonContainer.innerHTML = content;

        // C9: local-only usefulness votes (handlers re-attached per render)
        this.lessonContainer.querySelectorAll('.usefulness-btn').forEach(btn => {
            btn.addEventListener('click', () => this.recordUsefulness(lessonId, btn.dataset.vote));
        });

        // Mount any interactive-lab placeholders in the rendered lesson
        if (window.mountInteractiveLabs) {
            window.mountInteractiveLabs(this.lessonContainer);
        }

        // Mount autograded labChecks placeholders (P1)
        if (window.mountLabChecks) {
            window.mountLabChecks(this.lessonContainer);
        }

        // Mount capstone submission widgets (P2 / C6 rubric)
        if (window.mountCapstoneSubmit) {
            window.mountCapstoneSubmit(this.lessonContainer);
        }

        // C8: apply the active provider variant to code blocks in this lesson
        this.applyProvider();

        // Start animation if specified
        if (lesson.animation) {
            this.startAnimation(lessonId);
        }

        // Update navigation
        this.updateNavigation();

        // Update progress
        this.updateProgress();

        // Mark as current
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.lesson === lessonId) {
                item.classList.add('active');
            }
        });

        // Scroll to top
        this.lessonContainer.scrollTop = 0;

        // Persist the current lesson for resume-on-reload
        this.saveProgress();

        // Log activity
        this.logActivity(`Started lesson: ${lesson.title}`);
    }

    // P3: track emphasis for a lesson under the current path.
    // Missing tracks metadata (old saves/tests) defaults to recommended.
    trackStatus(lesson) {
        const path = this.learningPath || 'builder';
        if (!lesson || !lesson.tracks) return 'recommended';
        return lesson.tracks[path] || 'recommended';
    }

    // Flat lesson order shared by nav + track-route walking (P3).
    flatLessons() {
        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
        const flat = [];
        levelOrder.forEach(levelKey => {
            const level = this.courseData.levels[levelKey];
            if (!level || !level.lessons) return;
            Object.values(level.lessons).forEach(l => flat.push(l));
        });
        return flat;
    }

    // Required-lesson route for a path: flat order minus optionals (P3).
    trackRoute(path) {
        const saved = this.learningPath;
        this.learningPath = path;
        const route = this.flatLessons().filter(l => this.trackStatus(l) !== 'optional');
        this.learningPath = saved;
        return route;
    }

    // Return the previous and next lessons. Next skips lessons optional for
    // the current path (P3 track sequencing); prev stays adjacent so learners
    // can always step back. Same content, different order — never a fork.
    getAdjacentLessons(lessonId) {
        const flat = this.flatLessons();
        const idx = flat.findIndex(l => l.id === lessonId);
        let next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;
        if (next && this.trackStatus(next) === 'optional') {
            const route = this.trackRoute(this.learningPath || 'builder').map(l => l.id);
            const pos = route.indexOf(lessonId);
            const nextId = pos >= 0 && pos < route.length - 1 ? route[pos + 1] : null;
            next = nextId ? flat.find(l => l.id === nextId) || null : null;
        }
        return {
            prev: idx > 0 ? flat[idx - 1] : null,
            next
        };
    }
    
    // C4: offline-ready indicator (shown once the service worker precache is active).
    updateOfflineStatus(state) {
        const el = document.getElementById('offlineStatus');
        if (!el) return;
        if (state === 'ready') {
            el.hidden = false;
            el.className = 'offline-status ready';
            el.textContent = '✓ Offline ready';
        } else if (state === 'offline') {
            el.hidden = false;
            el.className = 'offline-status offline';
            el.textContent = '⚠ Offline mode';
        } else {
            el.hidden = true;
        }
    }

    // C1: freshness classification for a lesson's lastVerified month
    // (green <6 mo, amber 6-12, red >12 / missing). Shared logic in freshness.js.
    freshnessInfo(lesson) {
        if (window.Freshness) return window.Freshness.classify(lesson && lesson.lastVerified, new Date());
        return { status: 'critical', lastVerified: null, ageMonths: null, label: 'unverified', chip: '? unverified' };
    }

    // C9: local-only "was this useful?" store (never synced with progress)
    loadUsefulness() {
        try {
            const raw = localStorage.getItem('aiCourseUsefulness');
            return (window.Usefulness && window.Usefulness.parse) ? window.Usefulness.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    _usefulnessFor(lessonId) {
        return (this.usefulness && this.usefulness[lessonId]) || { up: 0, down: 0, mine: null };
    }

    recordUsefulness(lessonId, vote) {
        if (!window.Usefulness || !window.Usefulness.recordVote) return;
        this.usefulness = window.Usefulness.recordVote(this.usefulness || {}, lessonId, vote);
        try {
            localStorage.setItem('aiCourseUsefulness', JSON.stringify(this.usefulness));
        } catch (e) { /* storage full / private mode: keep in-memory */ }
        if (!this.lessonContainer) return;
        const widget = this.lessonContainer.querySelector(`[data-usefulness="${lessonId}"]`);
        if (!widget) return;
        const entry = this._usefulnessFor(lessonId);
        widget.querySelectorAll('.usefulness-btn').forEach(btn => {
            const isMine = btn.dataset.vote === entry.mine;
            btn.setAttribute('aria-pressed', isMine ? 'true' : 'false');
            btn.classList.toggle('active', isMine);
        });
        const upEl = widget.querySelector('[data-count="up"]');
        if (upEl) upEl.textContent = entry.up;
        const downEl = widget.querySelector('[data-count="down"]');
        if (downEl) downEl.textContent = entry.down;
        const status = widget.querySelector('.usefulness-status');
        if (status) status.textContent = `Saved locally: ${entry.mine === 'up' ? 'Yes' : 'No'}`;
    }

    // C5: data passed to the certificate renderer (from live progress).
    certificateInput(name) {
        const gate = this.capstoneGate();
        const total = this.getAllLessonIds().length;
        const scoreValues = Object.values(this.scores || {});
        const avg = scoreValues.length ? Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length) : 0;
        return {
            name,
            date: new Date(),
            track: this.learningPath || 'builder',
            lessonsCompleted: this.completedLessons.size,
            totalLessons: total,
            avgScore: avg,
            capstones: gate.passedIds,
            portfolioComplete: gate.allDone,
            portfolioBase: gate.baseDone,
            version: (this.courseData && this.courseData.meta && this.courseData.meta.version) || undefined,
        };
    }

    downloadCertificate() {
        const input = document.getElementById('certificateName');
        const status = document.getElementById('certificateStatus');
        const name = input ? input.value.trim() : '';
        if (!name) {
            if (status) status.textContent = 'Enter your name for the certificate first.';
            if (input) input.focus();
            return false;
        }
        if (!window.Certificate || !window.Certificate.createCanvas) {
            if (status) status.textContent = 'Certificate renderer failed to load.';
            return false;
        }
        try {
            const model = window.Certificate.buildModel(this.certificateInput(name));
            const canvas = window.Certificate.createCanvas(model);
            const dataUrl = canvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `genai-course-certificate-${model.dateLabel}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            this.certificateIssuedAt = new Date().toISOString();
            this.certificateName = model.name;
            this.saveProgress();
            if (status) status.textContent = `Certificate downloaded (${model.dateLabel}).`;
            this.logActivity('Downloaded course completion certificate');
            return true;
        } catch (e) {
            console.error('Certificate generation failed:', e);
            if (status) status.textContent = 'Could not generate certificate: ' + e.message;
            return false;
        }
    }

    // C8: swap variant-bearing code blocks to the active provider.
    applyProvider() {
        if (!window.ProviderToggle || !this.lessonContainer) return;
        window.ProviderToggle.apply(this.lessonContainer, window.ProviderToggle.getActive());
    }

    // C7: export the rendered lesson's code blocks as an nbformat v4 .ipynb.
    exportNotebook(lessonId) {
        const lesson = this.findLesson(lessonId);
        if (!lesson || !window.Notebook) return false;
        try {
            const blocks = [];
            if (this.lessonContainer) {
                this.lessonContainer.querySelectorAll('.code-example').forEach(ex => {
                    const src = ex.querySelector('.code-source');
                    const codeEl = ex.querySelector('pre code');
                    const capEl = ex.querySelector('.code-caption span');
                    let lang = 'python';
                    if (codeEl && codeEl.className) {
                        const m = /language-([a-z0-9_+-]+)/i.exec(codeEl.className);
                        if (m) lang = m[1];
                    }
                    const code = src ? src.textContent : (codeEl ? codeEl.textContent : '');
                    if (code && code.trim()) blocks.push({ caption: capEl ? capEl.textContent.trim() : '', code, language: lang });
                });
            }
            const nb = window.Notebook.buildNotebook(lesson.title, lesson.subtitle, blocks);
            const blob = new Blob([JSON.stringify(nb, null, 1)], { type: 'application/x-ipynb+json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = window.Notebook.slugify(lesson.title) + '.ipynb';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            this.logActivity(`Exported notebook: ${lesson.title} (${blocks.length} code blocks)`);
            return true;
        } catch (e) {
            console.error('Notebook export failed:', e);
            return false;
        }
    }

    // C3: a missed quiz question enters the spaced-repetition queue (1/3/7 days).
    recordQuizMisses(lessonId, misses) {
        if (!window.ReviewQueue || !misses || !misses.length) return;
        this.reviewQueue = window.ReviewQueue.recordMisses(this.reviewQueue || {}, lessonId, misses, new Date());
        this.saveProgress();
        this.renderReviewSurface();
    }

    // C3: apply spaced-review outcomes (correct advances/graduates; wrong resets).
    finishReviewSession(results) {
        if (window.ReviewQueue) {
            this.reviewQueue = window.ReviewQueue.recordReviewResults(this.reviewQueue || {}, results || [], new Date());
        }
        this.saveProgress();
        this.renderReviewSurface();
        const ok = (results || []).filter(r => r && r.correct).length;
        this.logActivity(`Spaced review: ${ok}/${(results || []).length} correct`);
    }

    // C3: sidebar "Review" surface (due count + queued concepts + start button).
    renderReviewSurface() {
        const summaryEl = document.getElementById('reviewSummary');
        const listEl = document.getElementById('reviewList');
        const btn = document.getElementById('startReviewBtn');
        if (!summaryEl || !listEl || !btn) return;
        const RQ = window.ReviewQueue;
        const now = new Date();
        const summary = RQ ? RQ.summary(this.reviewQueue || {}, now)
            : { total: 0, due: 0, items: [], nextDue: null };
        if (summary.due > 0) {
            summaryEl.textContent = `${summary.due} due · ${summary.total} in the review queue`;
            btn.disabled = false;
            btn.textContent = `🔁 Start review (${summary.due})`;
        } else if (summary.total > 0) {
            const days = summary.nextDue
                ? Math.max(1, Math.ceil((Date.parse(summary.nextDue) - now.getTime()) / 86400000)) : 1;
            summaryEl.textContent = `${summary.total} queued · next due in ${days} day${days === 1 ? '' : 's'}`;
            btn.disabled = true;
            btn.textContent = '🔁 Nothing due yet';
        } else {
            summaryEl.textContent = 'No reviews yet — missed quiz questions enter the queue (1 / 3 / 7 day intervals).';
            btn.disabled = true;
            btn.textContent = '🔁 Start review';
        }
        listEl.innerHTML = '';
        summary.items.slice(0, 6).forEach(item => {
            const li = document.createElement('li');
            li.className = 'review-item';
            const lesson = this.findLesson(item.lessonId);
            const title = lesson ? lesson.title : item.lessonId;
            li.textContent = `${item.concept || item.questionId} · ${title}`;
            listEl.appendChild(li);
        });
        if (summary.items.length > 6) {
            const li = document.createElement('li');
            li.className = 'review-item review-more';
            li.textContent = `+${summary.items.length - 6} more due`;
            listEl.appendChild(li);
        }
        // Keep the currently-rendered lesson's review button in sync.
        document.querySelectorAll('.lesson-review-btn').forEach(btn => {
            if (summary.due > 0) {
                btn.hidden = false;
                btn.textContent = `🔁 Spaced review (${summary.due} due)`;
            } else {
                btn.hidden = true;
            }
        });
    }

    // C3: build a review quiz from due questions and start it (reviewMode).
    startReviewSession() {
        if (!window.ReviewQueue || !this.quiz) return false;
        const due = window.ReviewQueue.dueItems(this.reviewQueue || {}, new Date());
        const questions = [];
        for (const item of due) {
            const lesson = this.findLesson(item.lessonId);
            if (!lesson || !lesson.quiz) continue;
            const q = (lesson.quiz.questions || []).find(x => x.id === item.questionId);
            if (!q) continue;
            questions.push(Object.assign({}, q, { reviewKey: item.key }));
            if (questions.length >= 10) break;
        }
        if (!questions.length) {
            this.renderReviewSurface();
            return false;
        }
        const reviewQuiz = {
            id: 'spaced_review',
            title: 'Spaced Review (1 / 3 / 7 days)',
            passingScore: 60,
            timeLimit: Math.max(120, questions.length * 60),
            reviewMode: true,
            questions
        };
        this.logActivity(`Started spaced review (${questions.length} due question${questions.length === 1 ? '' : 's'})`);
        this.quiz.startQuiz(reviewQuiz);
        return true;
    }

    startQuiz(lessonId) {
        if (!this.courseData || !this.quiz) return;
        
        let lesson = null;
        for (const level of Object.values(this.courseData.levels)) {
            if (level.lessons && level.lessons[lessonId]) {
                lesson = level.lessons[lessonId];
                break;
            }
        }
        
        if (!lesson || !lesson.quiz) {
            console.error('Lesson or quiz not found:', lessonId);
            return;
        }
        
        this.quiz.startQuiz(lesson.quiz);
        this.logActivity(`Started quiz: ${lesson.quiz.title}`);
    }
    
    startAnimation(lessonId) {
        if (!this.courseData || !this.animations) return;
        
        let lesson = null;
        for (const level of Object.values(this.courseData.levels)) {
            if (level.lessons && level.lessons[lessonId]) {
                lesson = level.lessons[lessonId];
                break;
            }
        }
        
        if (!lesson || !lesson.animation) {
            console.error('Lesson or animation not found:', lessonId);
            return;
        }
        
        this.animations.startAnimation(lesson.animation.type, lesson.animation);
        this.logActivity(`Started animation: ${lesson.animation.title}`);
    }
    
    updateNavigation() {
        if (!this.courseNav) return;
        
        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
        
        for (const levelKey of levelOrder) {
            const level = this.courseData.levels[levelKey];
            if (!level || !level.lessons) continue;
            
            for (const [lessonId, lesson] of Object.entries(level.lessons)) {
                const navItem = document.querySelector(`[data-lesson="${lessonId}"]`);
                if (!navItem) continue;
                
                const isUnlocked = lesson.prerequisites.length === 0 || 
                    lesson.prerequisites.every(prereq => this.completedLessons.has(prereq));
                
                if (isUnlocked) {
                    navItem.classList.remove('locked');
                    navItem.style.cursor = 'pointer';
                } else {
                    navItem.classList.add('locked');
                    navItem.style.cursor = 'not-allowed';
                }
            }
        }
        
        this.saveProgress();
    }
    
    updateProgress() {
        if (!this.progressFill || !this.progressText) return;

        let totalLessons = 0;
        let completedLessons = 0;

        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];

        for (const levelKey of levelOrder) {
            const level = this.courseData.levels[levelKey];
            if (!level || !level.lessons) continue;

            for (const [lessonId, lesson] of Object.entries(level.lessons)) {
                const isUnlocked = lesson.prerequisites.length === 0 ||
                    lesson.prerequisites.every(prereq => this.completedLessons.has(prereq));

                if (isUnlocked) {
                    totalLessons++;
                }

                if (this.completedLessons.has(lessonId)) {
                    completedLessons++;
                }
            }
        }

        const progress = totalLessons > 0 ? (completedLessons / totalLessons) * 100 : 0;
        this.progressFill.style.width = `${progress}%`;
        // ARIA for assistive tech
        if (this.progressFill) {
            this.progressFill.setAttribute('role', 'progressbar');
            this.progressFill.setAttribute('aria-label', 'Course completion progress');
            this.progressFill.setAttribute('aria-valuenow', Math.round(progress));
            this.progressFill.setAttribute('aria-valuemin', 0);
            this.progressFill.setAttribute('aria-valuemax', 100);
        }

        const currentLevel = this.courseData.levels[this.currentLevel];
        this.progressText.textContent = currentLevel ?
            `${currentLevel.icon} ${currentLevel.name}` : 'AI Course';

        // Update sidebar stats
        if (this.completedLessonsEl) {
            this.completedLessonsEl.textContent = completedLessons;
        }

        // Average score across all completed quizzes
        const scoreValues = Object.values(this.scores);
        const avgScore = scoreValues.length > 0 ?
            Math.round(scoreValues.reduce((s, v) => s + v, 0) / scoreValues.length) : 0;
        if (this.avgScoreEl) {
            this.avgScoreEl.textContent = avgScore;
        }

        // Header score (current/overall average)
        if (this.currentScoreEl) {
            this.currentScoreEl.textContent = avgScore;
        }

        // Mastered topics = lessons with confidence >= 80
        const mastered = Object.values(this.confidenceLevels).filter(c => c >= 80).length;
        if (this.masteredTopicsEl) {
            this.masteredTopicsEl.textContent = mastered;
        }

        // P3: path badge shows required-lesson progress for the current track
        this.updatePathBadge();
    }

    // P3: "🔧 Builder · 5/14 required" — recomputed on every progress update.
    updatePathBadge() {
        const labels = { builder: '🔧 Builder', researcher: '🔬 Researcher', leader: '📊 Manager' };
        const path = this.learningPath || 'builder';
        const badge = document.getElementById('pathBadge');
        if (!badge) return;
        const route = this.courseData ? this.trackRoute(path) : [];
        const required = route.filter(l => (l.tracks ? l.tracks[path] : 'required') === 'required');
        const done = required.filter(l => this.completedLessons.has(l.id)).length;
        badge.textContent = `${labels[path] || labels.builder} · ${done}/${required.length} required`;
    }
    
    markLessonComplete(lessonId, score, weakConcepts = []) {
        if (!this.courseData) return;

        this.completedLessons.add(lessonId);
        this.scores[lessonId] = score;

        // Track weak areas
        weakConcepts.forEach(concept => {
            if (!this.weakAreas.includes(concept)) {
                this.weakAreas.push(concept);
            }
        });

        // Calculate confidence
        const confidence = this.calculateConfidence(score, weakConcepts.length);
        this.confidenceLevels[lessonId] = confidence;

        // Update UI
        this.updateNavigation();
        this.updateProgress();

        // Save progress
        this.saveProgress();

        // Log activity
        this.logActivity(`Completed lesson: ${lessonId} with score ${score}%`);

        // Trigger the completion modal if every lesson is now done
        const allLessons = this.getAllLessonIds();
        if (allLessons.length > 0 && allLessons.every(id => this.completedLessons.has(id))) {
            this.completeCourse();
        }
    }

    // P2: record a capstone self-assessment submission. Persisted via saveProgress.
    markCapstoneSubmitted(capstoneId, selfScore, link, details) {
        const extra = (details && typeof details === 'object') ? details : {};
        const record = { selfScore, link, date: new Date().toISOString().slice(0, 10) };
        if (extra.scores && typeof extra.scores === 'object') record.scores = extra.scores;
        if (extra.links && typeof extra.links === 'object') record.links = extra.links;
        if (typeof extra.passed === 'boolean') record.passed = extra.passed;
        this.capstonesSubmitted[capstoneId] = record;
        this.logActivity(`Submitted capstone: ${capstoneId} self-score ${selfScore}/20` +
            (typeof extra.passed === 'boolean' ? (extra.passed ? ' (pass)' : ' (below pass)') : ''));
        this.saveProgress();
        // Refresh the widget in place
        const mount = document.querySelector(`[data-capstone-submit="${capstoneId}"]`);
        if (mount) {
            mount.dataset.mounted = '0';
            if (window.mountCapstoneSubmit) window.mountCapstoneSubmit(this.lessonContainer);
        }
    }

    // P2: portfolio gate. 3/3 submissions required for the Portfolio-Complete
    // badge. Grandfathered when an old save (no capstonesSubmitted key) already
    // completed every lesson before this gate existed.
    capstoneGate() {
        const ids = ['rag-chatbot', 'finetune-slm', 'agent-tools', 'mcp-agent'];
        const baseIds = ids.slice(0, 3);
        const done = ids.filter(id => this.capstonesSubmitted[id]);
        const missing = ids.filter(id => !this.capstonesSubmitted[id]);
        // A submission counts toward the portfolio tiers only if it passed the
        // rubric; legacy records with no `passed` field (pre-C6 numeric form)
        // are grandfathered. P4: 4/4 = Portfolio-Complete+, 3/3 base grandfathered.
        const isPassed = (id) => {
            const r = this.capstonesSubmitted[id];
            return !!r && r.passed !== false;
        };
        const passedIds = ids.filter(isPassed);
        const failed = done.filter(id => this.capstonesSubmitted[id].passed === false);
        return {
            ids, done, passedIds, failed, missing, baseIds,
            baseDone: baseIds.every(isPassed),
            allDone: ids.every(isPassed),
        };
    }

    // P1: record a passed autograded check. Idempotent; persisted via saveProgress.
    markLabCheckPassed(lessonId, checkId) {
        if (!this.labChecksPassed[lessonId]) this.labChecksPassed[lessonId] = [];
        if (!this.labChecksPassed[lessonId].includes(checkId)) {
            this.labChecksPassed[lessonId].push(checkId);
            this.logActivity(`Passed lab check: ${lessonId}/${checkId}`);
        }
        this.saveProgress();
    }

    getAllLessonIds() {
        const ids = [];
        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
        levelOrder.forEach(levelKey => {
            const level = this.courseData.levels[levelKey];
            if (level && level.lessons) {
                ids.push(...Object.keys(level.lessons));
            }
        });
        return ids;
    }
    
    calculateConfidence(score, weakCount) {
        let confidence = score;
        if (weakCount > 2) {
            confidence -= weakCount * 5;
        }
        return Math.max(0, Math.min(100, confidence));
    }
    
    adaptiveLearning(weakConcepts) {
        if (weakConcepts.length === 0) {
            console.log('All concepts mastered!');
            return;
        }
        
        const reinforcementLessons = [];
        const levelOrder = ['beginner', 'intermediate', 'advanced', 'expert', 'research'];
        
        for (const levelKey of levelOrder) {
            const level = this.courseData.levels[levelKey];
            if (!level || !level.lessons) continue;
            
            for (const [lessonId, lesson] of Object.entries(level.lessons)) {
                if (lesson.concepts) {
                    const matchingConcepts = lesson.concepts.filter(c => weakConcepts.includes(c));
                    if (matchingConcepts.length > 0) {
                        reinforcementLessons.push({
                            lessonId,
                            lesson,
                            matchingConcepts,
                            level: levelKey
                        });
                    }
                }
            }
        }
        
        reinforcementLessons.sort((a, b) => b.matchingConcepts.length - a.matchingConcepts.length);
        
        if (reinforcementLessons.length > 0) {
            this.showReinforcementRecommendation(reinforcementLessons[0], weakConcepts);
        }
    }
    
    showReinforcementRecommendation(lessonData, weakConcepts) {
        const container = document.createElement('div');
        container.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: var(--surface-color);
            padding: 1.5rem;
            border-radius: 8px;
            box-shadow: var(--shadow-lg);
            max-width: 400px;
            z-index: 10000;
            animation: slideUp 0.3s ease;
        `;
        
        container.innerHTML = `
            <h4 style="color: var(--ai-orange); margin-bottom: 1rem;">🎯 Reinforcement Recommended</h4>
            <p style="color: var(--text-secondary); font-size: 0.875rem; line-height: 1.5; margin-bottom: 1rem;">
                Based on your quiz results, we recommend reviewing:
            </p>
            <div style="background: var(--surface-light); padding: 0.75rem; border-radius: 6px; margin-bottom: 1rem;">
                <strong style="color: var(--ai-blue);">${lessonData.lesson.title}</strong>
                <p style="color: var(--text-muted); font-size: 0.75rem; margin: 0.25rem 0 0 0;">
                    Covers: ${lessonData.matchingConcepts.join(', ')}
                </p>
            </div>
            <button class="btn-primary" onclick="course.startReinforcementLesson('${lessonData.lessonId}')" 
                    style="width: 100%; font-size: 0.875rem; padding: 0.5rem;">
                Review Now
            </button>
            <button class="btn-secondary" onclick="this.remove()" 
                    style="width: 100%; font-size: 0.875rem; padding: 0.5rem; margin-top: 0.5rem;">
                Dismiss
            </button>
        `;
        
        document.body.appendChild(container);
        
        setTimeout(() => {
            if (container.parentNode) {
                container.remove();
            }
        }, 10000);
    }
    
    startReinforcementLesson(lessonId) {
        this.showLesson(lessonId);
        document.querySelectorAll('div[style*="position: fixed"]').forEach(el => {
            if (el.textContent.includes('Reinforcement Recommended')) {
                el.remove();
            }
        });
    }
    
    updateTime() {
        this.timeSpent += 1;
        
        if (this.confidenceLevelEl) {
            const totalConfidence = Object.values(this.confidenceLevels).reduce((sum, conf) => sum + conf, 0);
            const avgConfidence = Object.keys(this.confidenceLevels).length > 0 ? 
                Math.round(totalConfidence / Object.keys(this.confidenceLevels).length) : 0;
            this.confidenceLevelEl.textContent = avgConfidence;
        }
    }
    
    logActivity(action) {
        const timestamp = new Date().toISOString();
        this.activityLog.push({ timestamp, action });
        
        if (this.activityLog.length > 100) {
            this.activityLog.shift();
        }
        
        console.log(`[${timestamp}] ${action}`);
    }
    
    restartCourse() {
        this.completedLessons.clear();
        this.scores = {};
        this.weakAreas = [];
        this.timeSpent = 0;
        this.confidenceLevels = {};
        this.currentLessonId = null;
        this.labChecksPassed = {};
        this.capstonesSubmitted = {};
        // C5: Start Over resets the certificate record too (local-only usefulness votes stay).
        this.certificateIssuedAt = null;
        this.certificateName = '';
        this.reviewQueue = {};
        const certName = document.getElementById('certificateName');
        if (certName) certName.value = '';
        const certStatus = document.getElementById('certificateStatus');
        if (certStatus) certStatus.textContent = '';

        this.saveProgress();
        location.reload();
    }
    
    completeCourse() {
        const totalLessons = Object.values(this.courseData.levels)
            .reduce((count, level) => count + Object.keys(level.lessons || {}).length, 0);
        
        const completedLessons = this.completedLessons.size;
        const progress = Math.round((completedLessons / totalLessons) * 100);
        
        const totalScore = Object.values(this.scores).reduce((sum, score) => sum + score, 0);
        const avgScore = Object.keys(this.scores).length > 0 ? 
            Math.round(totalScore / Object.keys(this.scores).length) : 0;
        
        const hoursSpent = Math.floor(this.timeSpent / 3600);
        const minutesSpent = Math.floor((this.timeSpent % 3600) / 60);
        const totalTime = hoursSpent > 0 ? `${hoursSpent}h ${minutesSpent}m` : `${minutesSpent}m`;
        
        // Show completion modal
        const modal = document.getElementById('completionModal');
        const message = document.getElementById('completionMessage');
        const finalScore = document.getElementById('finalScore');
        const timeSpentEl = document.getElementById('timeSpent');
        const topicsMastered = document.getElementById('topicsMastered');
        const weakAreasList = document.getElementById('weakAreas');
        
        if (modal && message && finalScore && timeSpentEl && topicsMastered && weakAreasList) {
            if (progress >= 100) {
                const gate = this.capstoneGate();
                // Grandfather: saves predating the capstone gate (key absent) with
                // every lesson already done keep the base badge without resubmitting.
                const preGateSave = this._loadedWithoutCapstoneKey && gate.done.length === 0;
                if (gate.allDone) {
                    message.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">
                        Congratulations! You've completed the entire AI & ML course from 101 to PhD level!<br>
                        You now have a comprehensive understanding of AI, ML, and Generative AI principles and applications.
                        <br>🏅 <strong>Portfolio-Complete+:</strong> all 4 capstones passed.
                    </p>`;
                } else if (gate.baseDone || preGateSave) {
                    message.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">
                        Congratulations! You've completed the entire AI & ML course from 101 to PhD level!<br>
                        🏅 <strong>Portfolio-Complete:</strong> ${gate.baseDone ? '3/3 core capstones passed' : 'grandfathered (pre-gate save)'}.
                        <br>New badge tier: submit the <strong>MCP-Connected Agent</strong> capstone (${
                            (this.findLesson('capstone_mcp_agent') || {}).title ? 'Lesson ' + this.findLesson('capstone_mcp_agent').number : 'MCP capstone'
                        }) for <strong>Portfolio-Complete+</strong> (4/4).${gate.failed.length ? ` Below pass: ${gate.failed.join(', ')} — revise and resubmit.` : ''}
                    </p>`;
                } else if (gate.missing.length === 0) {
                    message.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">
                        Lessons complete — all 4 capstones submitted, but below the pass bar (${gate.failed.join(', ')}).<br>
                        Revise and resubmit them (≥14/20 with ≥3 on every rubric row) to earn <strong>Portfolio-Complete+</strong>.
                    </p>`;
                } else {
                    message.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">
                        Lessons complete — ${gate.passedIds.length}/4 capstones passed (${gate.done.length} submitted).<br>
                        Submit and pass the portfolio capstones to earn the <strong>Portfolio-Complete</strong> badge:
                        missing ${gate.missing.join(', ')}.${gate.failed.length ? ` Below pass: ${gate.failed.join(', ')}.` : ''}<br>
                        Open each capstone lesson and use the self-grade rubric widget.
                    </p>`;
                }
            } else if (progress >= 50) {
                message.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">
                    Great progress! You've completed ${progress}% of the course.<br>
                    Keep going to achieve full mastery of AI and ML!
                </p>`;
            } else {
                message.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">
                    You've started your AI and ML journey!<br>
                    With ${progress}% completion, you're building a solid foundation.
                </p>`;
            }
            
            finalScore.textContent = avgScore;
            timeSpentEl.textContent = totalTime;
            topicsMastered.textContent = Object.keys(this.confidenceLevels).length;
            
            weakAreasList.innerHTML = '';
            if (this.weakAreas.length > 0) {
                this.weakAreas.forEach(weak => {
                    const li = document.createElement('li');
                    li.textContent = weak;
                    weakAreasList.appendChild(li);
                });
            } else {
                weakAreasList.innerHTML = '<li style="color: #34d399;">None! All concepts mastered!</li>';
            }
            
            // C5: certificate panel only when every lesson is complete
            const certPanel = document.getElementById('certificatePanel');
            if (certPanel) certPanel.style.display = progress >= 100 ? 'block' : 'none';
            const certName = document.getElementById('certificateName');
            if (certName && !certName.value) {
                const profileName = (window.authSync && window.authSync.getUserName) ? window.authSync.getUserName() : '';
                certName.value = this.certificateName || profileName || '';
            }
            const certStatus = document.getElementById('certificateStatus');
            if (certStatus && this.certificateIssuedAt) {
                certStatus.textContent = `Last issued ${String(this.certificateIssuedAt).slice(0, 10)}`;
            }

            modal.classList.add('show');
        }
    }
}

// Initialize course
window.course = new AICourse();

// Make available globally
if (typeof module !== 'undefined' && module.exports) {
    module.exports = window.course;
}

// Fix for canvas rounded rect
if (CanvasRenderingContext2D.prototype.roundRect === undefined) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, width, height, radius) {
        this.beginPath();
        this.moveTo(x + radius, y);
        this.lineTo(x + width - radius, y);
        this.quadraticCurveTo(x + width, y, x + width, y + radius);
        this.lineTo(x + width, y + height - radius);
        this.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        this.lineTo(x + radius, y + height);
        this.quadraticCurveTo(x, y + height, x, y + height - radius);
        this.lineTo(x, y + radius);
        this.quadraticCurveTo(x, y, x + radius, y);
        this.closePath();
    };
}
