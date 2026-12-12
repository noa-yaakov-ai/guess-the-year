// Version 1 stores opaque question keys in play order, not guesses, answers or scores.
const keyFormat = /^[a-z][a-z0-9-]{0,47}$/;
const maxQuestions = 32;
export function decodeChallenge(token, bank) {
  if (typeof token !== 'string' || token.length > 1600 || !token.startsWith('v1.')) return null;
  const keys = token.slice(3).split('.');
  if (keys.length > maxQuestions || new Set(keys).size !== keys.length || keys.some(key => !keyFormat.test(key))) return null;
  const questions = new Map(bank.map(q => [q.id, q]));
  const round = keys.map(key => questions.get(key));
  return round.every(Boolean) ? round : null;
}
export function challengeLink(base, round, language) {
  const token = `v1.${round.map(q => q.id).join('.')}`;
  if (!decodeChallenge(token, round)) return null;
  const url = new URL(base);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
  url.search = new URLSearchParams({ lang: language, challenge: token }).toString();
  url.hash = '';
  return url.href;
}
