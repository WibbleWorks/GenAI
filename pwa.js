// pwa.js — service-worker registration + offline status (PLAN 2026-12 C4).
//
// Registers sw.js (app shell + lesson JSON + on-demand Pyodide runtime cache),
// and reports state to the UI ('ready' | 'offline' | 'unsupported' | 'error').
// window.PWA.ready resolves true/false so tests can await activation.
//
// UMD: window.PWA in the browser, module.exports in Node for scripts/test-pwa.mjs.

(function (root, factory) {
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.PWA = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    var VERSION = '2.7.0';
    var SW_URL = 'sw.js';
    var state = 'unknown';
    var listeners = [];
    var readyPromise = null;
    var registered = false;

    function emit(next, cb) {
        state = next;
        if (typeof cb === 'function') {
            try { cb(next); } catch (e) { /* UI callback must not break registration */ }
        }
        listeners.forEach(function (fn) {
            try { fn(next); } catch (e) { /* ignore */ }
        });
    }

    function register(cb) {
        if (typeof cb === 'function') listeners.push(cb);
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)
            || typeof window === 'undefined' || window.location.protocol === 'file:') {
            emit('unsupported');
            return Promise.resolve(false);
        }
        if (readyPromise) return readyPromise;
        readyPromise = new Promise(function (resolve) {
            window.addEventListener('online', function () { if (registered) emit('ready'); });
            window.addEventListener('offline', function () { if (registered) emit('offline'); });
            navigator.serviceWorker.register(SW_URL).then(function () {
                return navigator.serviceWorker.ready;
            }).then(function () {
                registered = true;
                var next = (typeof navigator.onLine === 'boolean' && navigator.onLine === false) ? 'offline' : 'ready';
                emit(next);
                resolve(true);
            }).catch(function (err) {
                if (typeof console !== 'undefined') {
                    console.warn('[pwa] service worker registration failed:', (err && err.message) ? err.message : err);
                }
                emit('error');
                resolve(false);
            });
        });
        return readyPromise;
    }

    function getState() { return state; }
    function getVersion() { return VERSION; }

    return {
        VERSION: VERSION,
        SW_URL: SW_URL,
        register: register,
        getState: getState,
        getVersion: getVersion,
    };
});
