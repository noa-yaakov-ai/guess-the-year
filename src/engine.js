export const LEVELS = { 1: 'easy', 2: 'medium', 3: 'hard' };
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed'];
export const REGIONS = ['world', 'europe', 'asia', 'americas', 'africa-middle-east', 'oceania'];
export const THEMES = ['cartoon', 'win95', 'pixel', 'dos', 'robot'];
export const MODES = ['day', 'night'];
export function parseYear(input, min, max) {
  const value = input.trim();
  if (!/^\d+$/.test(value)) return null;
  const year = Number(value);
  return Number.isSafeInteger(year) && year >= min && year <= max ? year : null;
}

export function scoreGuess(guess, answer, config) {
  return Math.max(0, config.pointsPerQuestion - config.pointsLostPerYear * Math.abs(guess - answer));
}

// Partial Fisher-Yates: each draw is uniform among the remaining questions.
export function drawRound(questions, count, random = Math.random) {
  const pool = [...questions];
  const size = Math.max(0, Math.min(pool.length, Math.floor(count)));
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, size);
}

// 'world'-tagged questions play in every region; 'mixed' switches a filter off.
export function filterQuestions(questions, { difficulty = 'mixed', region = 'mixed' } = {}) {
  return questions.filter(question => {
    const levelOk = difficulty === 'mixed' || LEVELS[question.level] === difficulty;
    const regions = question.regions;
    const regionOk = region === 'mixed' || regions.includes(region) || regions.includes('world');
    return levelOk && regionOk;
  });
}

export function validateSettings(config, languages = ['en', 'he']) {
  const { minYear, maxYear, roundSizes, defaultRoundSize, pointsPerQuestion, pointsLostPerYear } = config;
  if (![minYear, maxYear, pointsPerQuestion, pointsLostPerYear].every(Number.isSafeInteger)
      || minYear < 1 || minYear >= maxYear || pointsPerQuestion < 1 || pointsLostPerYear < 1
      || !Array.isArray(roundSizes) || !roundSizes.length || new Set(roundSizes).size !== roundSizes.length
      || !roundSizes.every(size => Number.isSafeInteger(size) && size > 0)
      || !roundSizes.includes(defaultRoundSize)) return 'Invalid game settings: check year bounds, scoring and round lengths.';
  if (config.theme !== undefined && !THEMES.includes(config.theme)) return `Unknown theme: ${config.theme}`;
  if (config.mode !== undefined && !MODES.includes(config.mode)) return `Unknown mode: ${config.mode}`;
  if (config.difficulty !== undefined && !DIFFICULTIES.includes(config.difficulty)) return `Unknown difficulty: ${config.difficulty}`;
  if (config.region !== undefined && ![...REGIONS, 'mixed'].includes(config.region)) return `Unknown region: ${config.region}`;
  if (config.language !== undefined && !languages.includes(config.language)) return `Unknown language: ${config.language}`;
  return null;
}

const nonempty = value => typeof value === 'string' && Boolean(value.trim());
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const webSource = url => {
  if (!nonempty(url) || !url.startsWith('https://')) return false;
  try { const u = new URL(url); return Boolean(u.hostname && !u.username && !u.password); }
  catch { return false; }
};

export function validateBank(questions, { minYear, maxYear }, languages = ['en', 'he']) {
  if (!Array.isArray(questions) || !questions.length) return ['Add at least one question.'];
  const problems = [];
  const ids = new Set();
  const prompts = new Map(languages.map(lang => [lang, new Map()]));
  for (const [i, q] of questions.entries()) {
    if (!q || typeof q !== 'object') { problems.push(`Entry ${i + 1}: expected a question object.`); continue; }
    const name = nonempty(q.id) ? q.id : `Entry ${i + 1}`;
    if (!nonempty(q.id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(q.id)) problems.push(`${name}: ID must use lowercase letters, digits and hyphens.`);
    if (ids.has(q.id)) problems.push(`${name}: duplicate ID.`);
    ids.add(q.id);
    if (!Number.isSafeInteger(q.year) || q.year < minYear || q.year > maxYear) problems.push(`${name}: year outside the allowed range (${minYear} to ${maxYear}).`);
    if (!Number.isInteger(q.level) || !LEVELS[q.level]) problems.push(`${name}: unknown level; use 1, 2 or 3.`);
    if (!Array.isArray(q.regions) || !q.regions.length || q.regions.some(r => !REGIONS.includes(r)) || new Set(q.regions).size !== q.regions.length) problems.push(`${name}: missing, duplicate or unknown region.`);
    if (!Array.isArray(q.sources) || !q.sources.length || q.sources.some(s => !s || !nonempty(s.title) || !webSource(s.url))) problems.push(`${name}: add at least one source with a title and an HTTPS URL.`);
    for (const lang of languages) {
      const entry = q.text?.[lang];
      for (const field of ['category', 'prompt', 'detail']) {
        if (!nonempty(entry?.[field])) problems.push(`${name}: missing ${lang}.${field}.`);
      }
      if (!nonempty(entry?.prompt)) continue;
      const key = normalize(entry.prompt);
      const seen = prompts.get(lang);
      if (seen.has(key)) problems.push(`${name}: duplicate ${lang} prompt (also in ${seen.get(key)}).`);
      else seen.set(key, name);
    }
  }
  return problems;
}

export function validateSetup(questions, config, languages = ['en', 'he']) {
  return validateSettings(config, languages) || validateBank(questions, config, languages)[0] || null;
}

export function getRoundSizes(count, config) {
  const sizes = config.roundSizes.filter(size => size <= count);
  return sizes.length ? sizes : count > 0 ? [count] : [];
}
