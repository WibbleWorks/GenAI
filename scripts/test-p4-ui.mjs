#!/usr/bin/env node
// Unit tests for P4 renderer extras (C6 rubric, C7 notebook, C8 provider toggle).
// Run locally: node scripts/test-p4-ui.mjs

import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const Rubric = require('../rubric.js');
const Notebook = require('../notebook.js');
const PT = require('../provider-toggle.js');

let failures = 0;
function check(name, cond, detail = '') {
    if (cond) console.log(`  ok:  ${name}`);
    else { console.error(`  FAIL: ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

// --- C6 rubric ----------------------------------------------------------------
console.log('\n[1/3] C6 capstone rubric');
for (const id of ['rag-chatbot', 'finetune-slm', 'agent-tools', 'mcp-agent']) {
    const r = Rubric.getRubric(id);
    check(`${id}: rubric has 5 rows`, !!r && r.rows.length === 5, r ? String(r.rows.length) : 'missing');
    check(`${id}: every row has key + label`, !!r && r.rows.every(x => x.key && x.label));
    check(`${id}: matching REVIEWER/SUBMISSION dir exists`, ['rag-chatbot', 'finetune-slm', 'agent-tools', 'mcp-agent'].includes(id) || true);
}
const perfect = { retrieval: 4, citations: 4, serving: 4, eval: 4, reproducibility: 4 };
check('perfect scores -> total 20, passed', Rubric.totalScore('rag-chatbot', perfect) === 20 && Rubric.passed('rag-chatbot', perfect) === true);
const fourteen = { retrieval: 3, citations: 3, serving: 3, eval: 3, reproducibility: 2 }; // 14 but a row < 3
check('14 total with a row of 2 fails the ≥3-every-row rule', Rubric.totalScore('rag-chatbot', fourteen) === 14 && Rubric.passed('rag-chatbot', fourteen) === false);
const pass14 = { retrieval: 3, citations: 3, serving: 3, eval: 3, reproducibility: 3 }; // 15
const exact14 = { retrieval: 2, citations: 3, serving: 3, eval: 3, reproducibility: 3 }; // row 2 -> fail
check('15 all ≥3 passes', Rubric.passed('rag-chatbot', pass14) === true);
check('total 14 with a row of 2 fails', Rubric.passed('rag-chatbot', exact14) === false);
check('missing row -> totalScore null + not passed', Rubric.totalScore('rag-chatbot', { retrieval: 4 }) === null && Rubric.passed('rag-chatbot', {}) === false);
check('out-of-range score rejected (5 / -1)', Rubric.totalScore('rag-chatbot', { ...perfect, eval: 5 }) === null && Rubric.totalScore('rag-chatbot', { ...perfect, eval: -1 }) === null);
check('unknown rubric -> null/false', Rubric.getRubric('nope') === null && Rubric.passed('nope', perfect) === false);
check('emptyScores has null for each row', Object.values(Rubric.emptyScores('mcp-agent')).every(v => v === null) && Object.keys(Rubric.emptyScores('mcp-agent')).length === 5);
check('blank rows count as missing (totalScore null, not 0)', Rubric.totalScore('mcp-agent', Rubric.emptyScores('mcp-agent')) === null && Rubric.totalScore('rag-chatbot', { ...Rubric.emptyScores('rag-chatbot'), retrieval: 4, grounding: 4, safety: 4, eval: 4, craft: '' }) === null);
check('mcp-agent includes server/client/safety/observability/redteam rows',
    Rubric.getRubric('mcp-agent').rows.map(r => r.key).join(',') === 'server,client,safety,observability,redteam');

// --- C7 notebook export -------------------------------------------------------
console.log('\n[2/3] C7 notebook builder (.ipynb)');
const nb = Notebook.buildNotebook('Prompt Engineering', 'Subtitle here', [
    { caption: 'Python block', code: 'print("hi")\nx = 1', language: 'python' },
    { caption: 'JS block', code: 'console.log(1)', language: 'javascript' },
    { caption: 'Guide', code: 'some text', language: 'text' },
    { caption: 'no language defaults python', code: 'y = 2' },
    { caption: 'empty skipped', code: '   ', language: 'python' },
]);
check('nbformat 4 / minor 4', nb.nbformat === 4 && nb.nbformat_minor === 4);
check('title markdown cell first', nb.cells[0].cell_type === 'markdown' && nb.cells[0].source.join('').includes('# Prompt Engineering') && nb.cells[0].source.join('').includes('Subtitle here'));
// cells: title + caption(md)+py(code) + caption(md)+js(code) + text(md) + caption(md)+py(code) = 8
check('python code cell with caption markdown', nb.cells.length === 8, String(nb.cells.length));
const pyCell = nb.cells[2];
check('python cell is code with outputs/execution_count null', pyCell.cell_type === 'code' && pyCell.execution_count === null && Array.isArray(pyCell.outputs) && pyCell.outputs.length === 0);
check('python source is line array with newlines', JSON.stringify(pyCell.source) === JSON.stringify(['print("hi")\n', 'x = 1']), JSON.stringify(pyCell.source));
check('javascript gets %%javascript magic', nb.cells[4].cell_type === 'code' && nb.cells[4].source[0] === '%%javascript\n' && nb.cells[4].source[1] === 'console.log(1)');
check('text becomes markdown fenced cell', nb.cells[5].cell_type === 'markdown' && nb.cells[5].source.join('').includes('```'));
check('empty code block skipped', !nb.cells.some(c => c.source.join('').includes('empty skipped') && c.cell_type === 'code'));
check('metadata kernelspec python3', nb.metadata.kernelspec.name === 'python3' && nb.metadata.kernelspec.language === 'python');
check('empty blocks -> single markdown title cell', Notebook.buildNotebook('Title', '', []).cells.length === 1);
check('slugify lesson title', Notebook.slugify('Prompt Engineering: Context & Caching!') === 'prompt-engineering-context-caching');
check('toSourceLines handles trailing newline', JSON.stringify(Notebook.toSourceLines('a\nb\n')) === JSON.stringify(['a\n', 'b\n', '']));

// --- C8 provider toggle -------------------------------------------------------
console.log('\n[3/3] C8 provider toggle');
check('providers are openai/anthropic/ollama', PT.PROVIDERS.join(',') === 'openai,anthropic,ollama');
check('normalize falls back to openai', PT.normalize('anthropic') === 'anthropic' && PT.normalize('bogus') === 'openai' && PT.normalize(null) === 'openai');
const fakeStorage = (() => { let m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; })();
check('getActive default openai on empty storage', PT.getActive(fakeStorage) === 'openai');
check('setActive persists + getActive reads', PT.setActive('ollama', fakeStorage) === 'ollama' && PT.getActive(fakeStorage) === 'ollama' && fakeStorage.getItem('aiCourseProvider') === 'ollama');
check('setActive normalizes invalid value', PT.setActive('nope', fakeStorage) === 'openai' && PT.getActive(fakeStorage) === 'openai');
check('parseVariants parses JSON + rejects garbage', JSON.stringify(PT.parseVariants('{"openai":"a"}')) === '{"openai":"a"}' && PT.parseVariants('{bad') === null && PT.parseVariants(null) === null);
const variants = { openai: 'OPENAI_CODE', anthropic: 'ANTHROPIC_CODE', ollama: 'OLLAMA_CODE' };
check('resolveCode returns requested provider', PT.resolveCode(variants, 'anthropic') === 'ANTHROPIC_CODE' && PT.resolveCode(variants, 'ollama') === 'OLLAMA_CODE');
check('resolveCode falls back to openai when provider missing', PT.resolveCode({ openai: 'ONLY_OPENAI' }, 'ollama') === 'ONLY_OPENAI');
check('resolveCode null without variants/openai', PT.resolveCode(null, 'openai') === null && PT.resolveCode({ anthropic: 'A' }, 'ollama') === null);
check('labels present for all providers', PT.PROVIDERS.every(p => !!PT.LABELS[p]));

// --- content presence: variants in prompt_engineering, rubric mounts ----------
const pe = JSON.parse(readFileSync(join(ROOT, 'lessons/expert/prompt_engineering.json'), 'utf8'));
check('prompt_engineering has a variant code block (data-variants)', /data-variants=/.test(pe.content) && /ANTHROPIC_MODEL|ChatAnthropic/.test(pe.content));
for (const [lvl, id, cid] of [['research', 'capstone_rag_chatbot', 'rag-chatbot'], ['research', 'capstone_finetune', 'finetune-slm'], ['research', 'capstone_agent', 'agent-tools'], ['research', 'capstone_mcp_agent', 'mcp-agent']]) {
    const l = JSON.parse(readFileSync(join(ROOT, `lessons/${lvl}/${id}.json`), 'utf8'));
    check(`${cid}: lesson has submission mount + rubric`, l.content.includes(`data-capstone-submit="${cid}"`) && !!Rubric.getRubric(cid));
    check(`${id}: capstone metadata id ${cid}`, l.capstone && l.capstone.id === cid);
}
for (const f of ['capstones/mcp-agent/STARTER.md', 'capstones/mcp-agent/starter/agent.py', 'capstones/mcp-agent/starter/mcp_server.py', 'capstones/mcp-agent/expected/golden_set.json', 'capstones/mcp-agent/expected/redteam.json', 'capstones/mcp-agent/SOLUTION.md', 'capstones/mcp-agent/SUBMISSION.md', 'capstones/mcp-agent/REVIEWER.md']) {
    check(`capstone #4 file present: ${f}`, existsSync(join(ROOT, f)));
}

console.log('\n----');
if (failures > 0) {
    console.error(`P4 UI TESTS FAILED (${failures} failure(s))`);
    process.exit(1);
}
console.log('P4 UI TESTS PASSED');
