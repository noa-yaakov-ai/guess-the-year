import test from 'node:test';
import assert from 'node:assert/strict';
import { drawRound, filterQuestions, getRoundSizes, parseYear, scoreGuess, validateBank, validateSetup } from '../src/engine.js';
import { questions } from '../src/questions.js';
import { decodeChallenge, challengeLink } from '../src/challenge.js';
import { settings } from '../src/config.js';

test('accepts whole years at both bounds and rejects invalid text', () => {
  for (const input of ['', 'no', '1700.5', '2e3', '999', '2101', '-1500', '1,900']) {
    assert.equal(parseYear(input, 1000, 2100), null);
  }
  assert.equal(parseYear(' 1000 ', 1000, 2100), 1000);
  assert.equal(parseYear('2100', 1000, 2100), 2100);
});

test('score is symmetric, gives full credit for exact guesses and stops at zero', () => {
  assert.equal(scoreGuess(1900, 1900, settings), 100);
  assert.equal(scoreGuess(1890, 1900, settings), 80);
  assert.equal(scoreGuess(1910, 1900, settings), 80);
  assert.equal(scoreGuess(1850, 1900, settings), 0);
  assert.equal(scoreGuess(1800, 1900, settings), 0);
});

test('random draw does not mutate the bank or repeat entries within a round', () => {
  const original = [...questions];
  const a = drawRound(questions, 5, () => 0);
  const b = drawRound(questions, 5, () => 0.999);
  assert.equal(a.length, 5);
  assert.equal(new Set(b.map(q => q.id)).size, 5);
  assert.notDeepEqual(a, b);
  assert.deepEqual(questions, original);
  assert.equal(drawRound(questions, 500).length, questions.length);
});

test('supported length options adapt to a small replacement question bank', () => {
  assert.deepEqual(getRoundSizes(2, settings), [2]);
  assert.deepEqual(getRoundSizes(5, settings), [3, 5]);
  assert.deepEqual(getRoundSizes(0, settings), []);
});

test('difficulty and region filters keep worldwide questions in every region', () => {
  const sample = [
    { id: 'a', level: 1, regions: ['world'] },
    { id: 'b', level: 2, regions: ['asia'] },
    { id: 'c', level: 3, regions: ['europe'] },
  ];
  assert.deepEqual(filterQuestions(sample, { difficulty: 'easy' }), [sample[0]]);
  assert.deepEqual(filterQuestions(sample, { region: 'asia' }), sample.slice(0, 2));
  assert.deepEqual(filterQuestions(sample, { region: 'world' }), [sample[0]]);
  assert.deepEqual(filterQuestions(sample), sample);
});

test('validates sample data and rejects duplicates, missing data and invalid config', () => {
  assert.equal(validateSetup(questions, settings), null);
  assert.match(validateSetup([], settings), /at least one/);
  assert.match(validateSetup([questions[0], questions[0]], settings), /duplicate/);
  assert.match(validateSetup([{ ...questions[0], year: 999 }], settings), /allowed range/);
  assert.match(validateSetup(questions, { ...settings, defaultRoundSize: 61 }), /Invalid/);
  assert.match(validateSetup(questions, { ...settings, theme: 'beige' }), /Unknown theme/);
  assert.match(validateSetup(questions, { ...settings, difficulty: 'impossible' }), /Unknown difficulty/);
  assert.match(validateSetup(questions, { ...settings, region: 'mars' }), /Unknown region/);
  assert.match(validateSetup(questions, { ...settings, mode: 'dusk' }), /Unknown mode/);
  assert.match(validateSetup([{ ...questions[0], level: 9 }], settings), /unknown level/);
  assert.match(validateSetup([{ ...questions[0], regions: ['mars'] }], settings), /unknown region/);
});

test('sample questions and all interface text are bilingual', async () => {
  const { locales, localeIds } = await import('../src/locales.js');
  assert.deepEqual(localeIds, ['en', 'he']);
  assert.equal(locales.en.dir, 'ltr');
  assert.equal(locales.he.dir, 'rtl');
  assert.deepEqual(Object.keys(locales.en), Object.keys(locales.he));
  for (const section of ['regions', 'themes', 'difficulty']) assert.deepEqual(Object.keys(locales.en[section]), Object.keys(locales.he[section]));
  for (const q of questions) {
    assert.equal(typeof q.text.en.prompt, 'string');
    assert.match(q.text.he.prompt, /[\p{Script=Hebrew}]/u);
    assert.match(q.text.he.detail, /[\p{Script=Hebrew}]/u);
    assert.notEqual(q.text.en.prompt, q.text.he.prompt);
  }
});

test('schema reports every missing localized field, unsafe citation and duplicate prompt', () => {
  const sample = structuredClone(questions[0]);
  const dupe = structuredClone(sample);
  dupe.id = 'unique-id';
  dupe.text.en.prompt = sample.text.en.prompt.toUpperCase().replace('?', '.');
  delete dupe.text.he.detail;
  dupe.sources = [{ title: 'bad link', url: 'javascript:alert(1)' }];
  dupe.regions = [];
  const problems = validateBank([sample, dupe], settings);
  for (const pattern of [/duplicate en prompt/, /missing he.detail/, /HTTPS URL/, /missing, duplicate or unknown region/]) {
    assert.ok(problems.some(p => pattern.test(p)), problems.join('\n'));
  }
  assert.match(validateSetup(questions, { ...settings, language: 'xx' }), /Unknown language/);
});

test('the downloadable five-minute example is a valid independent bank', async () => {
  const { questions: example } = await import('../examples/space/questions.js');
  assert.equal(validateSetup(example, { ...settings, language: 'he', theme: 'robot', mode: 'night' }), null);
  assert.deepEqual(getRoundSizes(example.length, settings), [3]);

});

test('challenge keeps question order and clears original query and hash', () => {
  const bank = [{ id: 'reed', year: 1799 }, { id: 'harbour', year: 1973 }, { id: 'kite', year: 1903 }];
  const round = [bank[2], bank[0]];
  const href = challengeLink('https://example.com/repo/?region=world&other=abc#preview', round, 'he');
  assert.equal(href, 'https://example.com/repo/?lang=he&challenge=v1.kite.reed');
  assert.deepEqual(decodeChallenge(new URL(href).searchParams.get('challenge'), bank), round);
  for (const answer of [1799, 1903]) assert.ok(!href.includes(answer));
});

test('challenge rejects missing, duplicate, stale, overlong or unversioned tokens', () => {
  const bank = [{ id: 'one' }];
  for (const token of [null, '', 'v1.', 'v1.one.one', 'v1.one.old', 'v2.one', 'v1.one.<', `v1.${'a'.repeat(1600)}`]) {
    assert.equal(decodeChallenge(token, bank), null, `${token}`);
  }
  assert.equal(challengeLink('https://user:pass@example.com/', bank, 'he'), null);
  assert.equal(challengeLink('file:///index.html', bank, 'he'), null);
});
