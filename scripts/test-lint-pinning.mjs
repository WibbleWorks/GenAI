#!/usr/bin/env node
// Tests for the JSON-aware pip pin linter (P4): proves unpinned installs in
// lesson JSON content / labChecks / provider variants are caught.
// Run: node scripts/test-lint-pinning.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { scanText, collectStrings } = require('./lint-version-pinning.js');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

const unpinned = scanText('# pip install foo bar\n', 'fixture');
check('flags unpinned single-line install', unpinned.length === 1 && unpinned[0].unpinned.join(',') === 'foo,bar', JSON.stringify(unpinned));
const pinned = scanText('# pip install "foo>=1.2" "bar>=2,<3"\n!pip install "baz==1.0"\n', 'fixture');
check('accepts version-pinned installs', pinned.length === 0, JSON.stringify(pinned));
const inlineHtml = scanText('<p>Use <code>pip install "ragas>=0.1"</code> and <code>pip install faiss-cpu</code></p>', 'fixture');
check('flags unpinned package inside HTML <code>', inlineHtml.some(f => f.unpinned.includes('faiss-cpu')), JSON.stringify(inlineHtml));
const mixed = scanText('# pip install "transformers>=4.51" matplotlib torch; Last verified: 2026-12', 'fixture');
check('flags unpinned packages after pinned package (stops at ;)', mixed.length === 1 && mixed[0].unpinned.join(',') === 'matplotlib,torch', JSON.stringify(mixed));
const colabNote = scanText('# pip install "mcp>=2,<3"   (Colab / local; not Pyodide)\n', 'fixture');
check('accepts pinned install with trailing Colab note', colabNote.length === 0, JSON.stringify(colabNote));
const upperBound = scanText('# pip install "langchain>=1.0,<2" foo\n', 'fixture');
check('flags unpinned package after an upper-bounded specifier', upperBound.length === 1 && upperBound[0].unpinned.join(',') === 'foo', JSON.stringify(upperBound));
const upperOnly = scanText('# pip install "langchain>=1.0,<2"\n', 'fixture');
check('accepts upper-bounded pinned specifier', upperOnly.length === 0, JSON.stringify(upperOnly));

// JSON fixture: nested lesson object with content + labCheck + variants
const fixtureObj = {
    id: 'x', content: '<pre>pip install "torch>=2.4" "matplotlib"</pre>',
    labChecks: [{ starterCode: '# pip install "openai>=1.0"\n# pip install requests' }],
    quiz: { questions: [{ code: '# pip install numpy' }] },
    variants: { note: 'pip install "langchain-openai>=1.0"' },
};
const strings = collectStrings(fixtureObj);
const jsonFindings = strings.flatMap(s => scanText(s, 'fixture.json'));
const allUnpinned = jsonFindings.flatMap(f => f.unpinned);
check('JSON fixture: catches unpinned in content + labChecks + quiz + variants',
    ['matplotlib', 'requests', 'numpy'].every(p => allUnpinned.includes(p)), JSON.stringify(allUnpinned));
check('JSON fixture: includes pinned packages untouched', !allUnpinned.includes('torch>=2.4') && !allUnpinned.includes('openai>=1.0'));

console.log('\n----');
if (failures > 0) { console.error(`PIN LINT TESTS FAILED (${failures})`); process.exit(1); }
console.log('PIN LINT TESTS PASSED');
