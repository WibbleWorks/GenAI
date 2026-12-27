// certificate.js — client-side completion certificate (PLAN 2026-12 C5).
//
// Builds a PNG certificate in the browser from the existing completion modal:
// name (auth profile or typed in), issue date, learning track, lesson count,
// average quiz score, and the submitted capstones. No verification theater:
// it's a personal record, not a credential anyone can check online.
//
// UMD: window.Certificate in the browser, module.exports in Node for
// scripts/test-p2-ui.mjs. Drawing needs a 2D canvas (renderToCanvas takes one,
// so tests can pass a stub).

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.Certificate = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    var WIDTH = 1200;
    var HEIGHT = 800;
    var COURSE_VERSION = '2.7.0';

    var TRACK_LABELS = { builder: 'Builder', researcher: 'Researcher', leader: 'Manager' };
    var CAPSTONE_LABELS = {
        'rag-chatbot': 'RAG Chatbot',
        'finetune-slm': 'Fine-tuned SLM',
        'agent-tools': 'Tool-Using Agent',
        'mcp-agent': 'MCP-Connected Agent',
    };

    function sanitizeName(name) {
        var n = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
        if (!n) return 'Learner';
        return n.length > 80 ? n.slice(0, 80) : n;
    }

    function isoDate(d) {
        var y = d.getUTCFullYear();
        var m = String(d.getUTCMonth() + 1).padStart(2, '0');
        var day = String(d.getUTCDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
    }

    // Pure model (no DOM) so tests can assert the exact certificate fields.
    function buildModel(input) {
        input = input || {};
        var d = input.date instanceof Date ? input.date : (input.date ? new Date(input.date) : new Date());
        if (isNaN(d.getTime())) d = new Date();
        var trackKey = TRACK_LABELS[input.track] ? input.track : 'builder';
        var capstones = Array.isArray(input.capstones) ? input.capstones.filter(function (id) { return typeof id === 'string'; }) : [];
        var totalLessons = Math.max(0, parseInt(input.totalLessons, 10) || 0);
        var lessonsCompleted = Math.max(0, parseInt(input.lessonsCompleted, 10) || 0);
        var avg = Number(input.avgScore);
        return {
            name: sanitizeName(input.name),
            issuedAt: d.toISOString(),
            dateLabel: isoDate(d),
            courseTitle: 'Generative AI & Machine Learning Course',
            version: input.version || COURSE_VERSION,
            trackKey: trackKey,
            trackLabel: TRACK_LABELS[trackKey],
            lessonsCompleted: lessonsCompleted,
            totalLessons: totalLessons,
            avgScore: isFinite(avg) ? Math.max(0, Math.min(100, Math.round(avg))) : 0,
            capstones: capstones,
            capstoneLabels: capstones.map(function (id) { return CAPSTONE_LABELS[id] || id; }),
            portfolioComplete: !!input.portfolioComplete,
            portfolioBase: !!input.portfolioBase,
        };
    }

    function fitFont(ctx, text, maxWidth, baseSize, weight, family) {
        var size = baseSize;
        if (typeof ctx.measureText !== 'function') return size;
        while (size > 16) {
            ctx.font = weight + ' ' + size + 'px ' + family;
            var w = ctx.measureText(text).width || 0;
            if (w <= maxWidth) break;
            size -= 2;
        }
        return size;
    }

    // Draw the certificate onto an existing canvas (browser or stub in tests).
    function renderToCanvas(model, canvas) {
        if (!canvas || typeof canvas.getContext !== 'function') throw new Error('Certificate.renderToCanvas needs a canvas');
        var ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Certificate.renderToCanvas: 2D context unavailable');
        canvas.width = WIDTH;
        canvas.height = HEIGHT;

        var sans = 'Arial, Helvetica, sans-serif';
        var serif = 'Georgia, "Times New Roman", serif';

        // Background
        if (typeof ctx.createLinearGradient === 'function') {
            var bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
            bg.addColorStop(0, '#1e293b');
            bg.addColorStop(1, '#0f172a');
            ctx.fillStyle = bg;
        } else {
            ctx.fillStyle = '#0f172a';
        }
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Borders
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 6;
        ctx.strokeRect(28, 28, WIDTH - 56, HEIGHT - 56);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.strokeRect(44, 44, WIDTH - 88, HEIGHT - 88);

        // Top accent bar
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(WIDTH / 2 - 90, 78, 180, 6);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = '#93c5fd';
        ctx.font = '600 20px ' + sans;
        ctx.fillText('WIBBLEWORKS  ·  GENAI COURSE', WIDTH / 2, 125);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 56px ' + serif;
        ctx.fillText('Certificate of Completion', WIDTH / 2, 205);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '22px ' + sans;
        ctx.fillText('This certifies that', WIDTH / 2, 270);

        // Recipient name (shrinks to fit)
        ctx.fillStyle = '#f8fafc';
        var nameSize = fitFont(ctx, model.name, WIDTH - 200, 54, 'bold', serif);
        ctx.font = 'bold ' + nameSize + 'px ' + serif;
        ctx.fillText(model.name, WIDTH / 2, 348);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '22px ' + sans;
        ctx.fillText('has completed the', WIDTH / 2, 408);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 30px ' + sans;
        ctx.fillText(model.courseTitle, WIDTH / 2, 454);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '22px ' + sans;
        var details = model.lessonsCompleted + ' of ' + model.totalLessons + ' lessons'
            + '  ·  Average quiz score ' + model.avgScore + '%'
            + '  ·  Track: ' + model.trackLabel;
        ctx.fillText(details, WIDTH / 2, 510);

        var capLine;
        if (model.portfolioComplete && model.capstoneLabels.length) {
            capLine = 'Portfolio-Complete+ — all ' + model.capstoneLabels.length + ' capstones submitted: ' + model.capstoneLabels.join(', ');
        } else if (model.portfolioBase && model.capstoneLabels.length) {
            capLine = 'Portfolio-Complete (3/3) — capstones submitted: ' + model.capstoneLabels.join(', ');
        } else if (model.capstoneLabels.length) {
            capLine = 'Capstones submitted: ' + model.capstoneLabels.join(', ');
        } else {
            capLine = 'Capstones submitted: none yet';
        }
        var capSize = fitFont(ctx, capLine, WIDTH - 180, 20, 'normal', sans);
        ctx.font = capSize + 'px ' + sans;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(capLine, WIDTH / 2, 556);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '22px ' + sans;
        ctx.fillText('Issued ' + model.dateLabel, WIDTH / 2, 652);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '16px ' + sans;
        ctx.fillText('Self-paced course  ·  github.com/WibbleWorks/GenAI  ·  v' + model.version, WIDTH / 2, 730);

        return canvas;
    }

    // Create a fresh canvas and render the certificate onto it.
    function createCanvas(model) {
        if (typeof document === 'undefined') throw new Error('Certificate.createCanvas requires a browser document');
        var canvas = document.createElement('canvas');
        renderToCanvas(model, canvas);
        return canvas;
    }

    return {
        WIDTH: WIDTH,
        HEIGHT: HEIGHT,
        COURSE_VERSION: COURSE_VERSION,
        TRACK_LABELS: TRACK_LABELS,
        CAPSTONE_LABELS: CAPSTONE_LABELS,
        sanitizeName: sanitizeName,
        buildModel: buildModel,
        renderToCanvas: renderToCanvas,
        createCanvas: createCanvas,
    };
});
