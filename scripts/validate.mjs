import { readFile, writeFile } from 'node:fs/promises';
import { validateBank, validateSettings } from '../src/engine.js';
import { questions } from '../src/questions.js';
import { customQuestions } from '../src/custom-questions.js';
import { questions as space } from '../examples/space/questions.js';
import { settings } from '../src/config.js';
import { localeIds } from '../src/locales.js';

const configError = validateSettings(settings, localeIds);
const errors = configError ? [configError] : [
  ...validateBank([...questions, ...customQuestions], settings, localeIds),
  ...validateBank(space, settings, localeIds).map(e => `Space example: ${e}`),
];
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  const index = new URL('../SOURCES.md', import.meta.url);
  const escapeTitle = title => title.replace(/[\\[\]|]/g, '\\$&').replace(/\s+/g, ' ');
  const rows = bank => bank.map(q => `| ${q.year} | ${q.id} | ${q.sources.map(s => `[${escapeTitle(s.title)}](<${new URL(s.url).href.replaceAll('|', '%7C')}>)`).join(', ')} |`).join('\n');
  const table = bank => `| Answer | Question ID | Source |\n| --- | --- | --- |\n${rows(bank)}\n`;
  const expected = `# Question sources (contains answers)\n\nDates and factual milestones only were researched from these references. See [CONTENT-NOTICE.md](CONTENT-NOTICE.md) for provenance and reuse.\n\n## Main bank\n\n${table(questions)}\n## Space example\n\n${table(space)}`;
  if (process.argv.includes('--write')) await writeFile(index, expected);
  if (await readFile(index, 'utf8').catch(() => null) !== expected) {
    console.error('Question sources changed: run npm run sources to update SOURCES.md.');
    process.exitCode = 1;
  } else {
    console.log(`${questions.length} starter questions, ${customQuestions.length} added questions and ${space.length} example questions validated in ${localeIds.join(', ')}.`);
  }
}
