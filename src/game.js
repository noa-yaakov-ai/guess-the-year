import { challengeLink, decodeChallenge } from './challenge.js';
import { questions as sampleQuestions } from './questions.js';
import { customQuestions } from './custom-questions.js';
import { settings } from './config.js';
import { drawRound, filterQuestions, getRoundSizes, parseYear, scoreGuess, validateSetup, MODES, REGIONS, THEMES } from './engine.js';

import { getLocale, locales, localeIds } from './locales.js';

const REVEAL_MS = 2400;
const EXIT_GRADE_MS = 7000;

function el(tag, { className, text, ...attrs } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export function currentGameParams() {
  if (typeof window === 'undefined' || !window.location) return new URLSearchParams();
  // URL overrides make it easy to preview a look or a single question:
  // ?theme=dos switches the look, ?question=web-cern starts a one-question round.
  // Read both the query string and the hash route, so the overrides also
  // reach the game when it is embedded by a hash-based host.
  let hashQuery = '';
  try {
    const decoded = decodeURIComponent(window.location.hash);
    const q = decoded.indexOf('?');
    if (q >= 0) hashQuery = decoded.slice(q + 1);
  } catch { /* a malformed hash just means no overrides */ }
  return new URLSearchParams(`${window.location.search}&${hashQuery}`);
}

export function mountGame(root, { questions = [...sampleQuestions, ...customQuestions], config = settings, random = Math.random, onLanguage = () => {}, shareBase = window.location.href, privateReview = false } = {}) {
  const params = currentGameParams();
  const themeParam = params.get('theme');
  const challengeToken = params.get('challenge');
  let invitedRound = decodeChallenge(challengeToken, questions);
  let invalidInvite = challengeToken !== null && !invitedRound;
  const demoId = params.get('question');
  const modeParam = params.get('mode');
  let lang = getLocale(params.get('lang'), config.language);
  const copy = () => locales[lang];
  const fmt = value => new Intl.NumberFormat(lang, { useGrouping: false, numberingSystem: 'latn' }).format(value);
  const availableRegions = ['mixed', ...REGIONS];
  let region = availableRegions.includes(params.get('region')) ? params.get('region') : config.region ?? 'mixed';
  let motion = params.get('motion') === 'off' ? 'off' : 'auto';
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = () => motion === 'off' || motionPreference.matches;
  const applyLanguage = () => { root.lang = lang; root.dir = copy().dir; onLanguage(lang); };
  applyLanguage();
  const problem = validateSetup(questions, config, localeIds);
  if (problem) {
    root.replaceChildren(el('p', { text: copy().configError, role: 'alert', className: 'year-error' }));
    console.error(problem);
    return;
  }

  const { minYear, maxYear, pointsPerQuestion, pointsLostPerYear, defaultRoundSize } = config;
  let bank, sizes, size = defaultRoundSize;
  const applyRegion = () => {
    bank = filterQuestions(questions, { ...config, region });
    sizes = getRoundSizes(bank.length, config);
    if (!sizes.includes(size)) size = sizes.includes(defaultRoundSize) ? defaultRoundSize : sizes.at(-1);
  };
  applyRegion();
  let round = [];
  let cursor = 0;
  let answers = [];
  let phase = 'setup';
  let revealFrame;
  let theme = THEMES.includes(themeParam) ? themeParam : config.theme;
  let mode = modeParam === 'night' || modeParam === 'day' ? modeParam : (config.mode === 'night' ? 'night' : 'day');

  root.classList.add('year-game');
  root.dataset.motion = motion;
  const viewSlot = el('div');
  const live = el('p', { className: 'year-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  root.replaceChildren(viewSlot, live);
  let finishReveal;
  let returnTimer;
  const reduceIfChanged = () => { if (reducedMotion()) finishReveal?.(); };
  motionPreference.addEventListener('change', reduceIfChanged);
  const applyTheme = () => {
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-mode', mode);
    if (document.body.classList.contains('year-site')) {
      document.body.setAttribute('data-theme', theme);
      document.body.setAttribute('data-mode', mode);
    }
  };
  applyTheme();

  // The Day/Night toggle only flips an attribute, so the round in progress
  // is never disturbed.
  const modeRow = (canExit = false) => {
    const c = copy();
    const row = el('div', { className: canExit ? 'year-moderow year-round-controls' : 'year-moderow' });
    if (canExit) {
      const exit = el('button', { type: 'button', className: 'year-mode-btn year-exit', text: c.exit });
      exit.addEventListener('click', exitRound);
      row.append(exit);
    }
    for (const name of MODES) {
      const toggle = el('button', { type: 'button', className: 'year-mode-btn', text: c[name], 'aria-pressed': String(name === mode) });
      toggle.addEventListener('click', () => {
        mode = name;
        applyTheme();
        row.querySelectorAll('[aria-pressed]').forEach(node => node.setAttribute('aria-pressed', String(node === toggle)));
      });
      row.append(toggle);
    }
    return row;
  };

  const button = (text, action, secondary = false) => {
    const node = el('button', { type: 'button', className: secondary ? 'year-btn year-btn-secondary' : 'year-btn', text });
    node.addEventListener('click', action);
    return node;
  };
  const label = text => el('p', { className: 'year-kicker', text });
  const heading = text => el('h2', { text, tabindex: '-1' });
  const panel = (...children) => el('section', { className: 'year-panel' },
    el('span', { className: 'year-window-title', 'aria-hidden': 'true', text: copy().title }), ...children);
  const show = (view, focus) => { live.textContent = ''; viewSlot.replaceChildren(view); focus?.focus(); };
  const total = () => answers.reduce((sum, answer) => sum + answer.points, 0);

  function setup(focus = false) {
    phase = 'setup';
    const c = copy();
    const title = heading(bank.length ? c.pickLength : c.widerMix);
    const select = (id, labelText, selected, options, change) => {
      const input = el('select', { id: `year-setting-${id}` });
      for (const [value, text, optionLang] of options) {
        input.append(el('option', { value, text, ...(optionLang ? { lang: optionLang } : {}) }));
      }
      input.value = selected;
      input.addEventListener('change', () => change(input.value));
      return el('label', { className: 'year-setting' }, el('span', { text: labelText }), input);
    };
    const controls = el('div', { className: 'year-settings' },
      select('language', c.language, lang, localeIds.map(id => [id, locales[id].name, id]), value => {
        lang = value; applyLanguage(); setup('language');
      }),
      select('region', c.region, region, availableRegions.map(id => [id, c.regions[id]]), value => {
        region = value; applyRegion(); setup('region');
        live.textContent = bank.length ? copy().bank(fmt(bank.length)) : copy().noQuestions;
      }),
      select('motion', c.motion, motion, [['auto', c.motionAuto], ['off', c.motionOff]], value => {
        motion = value; root.dataset.motion = motion;
      }));
    const children = [modeRow(), label(c.newRound), title, controls];
    const setupView = () => {
      const view = panel(...children);
      show(view, typeof focus === 'string' ? view.querySelector(`#year-setting-${focus}`) : focus ? title : null);
    };
    if (invalidInvite) children.push(el('p', { className: 'year-error', role: 'status', text: c.badChallenge }));
    if (invitedRound) {
      const fixed = invitedRound;
      children.push(el('p', { className: 'year-detail', text: c.challengeIntro(fmt(fixed.length)) }),
        button(c.startChallenge, () => { invitedRound = null; startRound(fixed); }));
    }
    if (!bank.length) {
      children.push(el('p', { className: 'year-detail', text: c.noMatch }));
      setupView();
      return;
    }

    if (config.themePicker !== false) {
      const swatches = el('div', { className: 'year-swatches', role: 'group', 'aria-label': c.look });
      for (const name of THEMES) {
        const swatch = el('button', { type: 'button', className: 'year-swatch', 'data-swatch': name, 'aria-pressed': String(name === theme) },
          el('span', { className: 'year-swatch-dot', 'aria-hidden': 'true' }),
          el('span', { className: 'year-swatch-name', text: c.themes[name] }));
        swatch.addEventListener('click', () => {
          theme = name;
          applyTheme();
          swatches.querySelectorAll('.year-swatch').forEach(node => node.setAttribute('aria-pressed', String(node === swatch)));
        });
        swatches.append(swatch);
      }
      children.push(el('p', { className: 'year-kicker year-kicker-gap', text: c.look }), swatches);
    }

    const choices = el('div', { className: 'year-choices' });
    const group = el('fieldset', {}, el('legend', { className: 'year-sr', text: c.length }), choices);
    for (const count of sizes) {
      const choice = el('input', { type: 'radio', name: 'year-length', value: count });
      choice.checked = count === size;
      choice.addEventListener('change', () => { if (choice.checked) size = count; });
      choices.append(el('label', { className: 'year-choice' }, choice,
        el('span', {}, el('strong', { text: fmt(count) }), el('span', { text: c.count(count) }))));
    }
    const start = button(c.start, () => { invitedRound = null; invalidInvite = false; startRound(); });
    const detail = el('p', { className: 'year-hint', text: c.calc(fmt(pointsPerQuestion), pointsLostPerYear) });
    const places = region === 'mixed' || region === 'world' ? c.regions[region] : c.plusWorld(c.regions[region]);
    const mix = el('p', { className: 'year-mix', text: `${c.difficulty[config.difficulty ?? 'mixed']} · ${places} · ${c.bank(fmt(bank.length))}` });
    children.push(el('p', { className: 'year-kicker year-kicker-gap', text: c.round }), group, start, detail, mix);
    setupView();
  }

  function startRound(forced) {
    round = forced ?? drawRound(bank, size, random);
    cursor = 0;
    answers = [];
    ask();
  }

  function exitRound() {
    if (phase !== 'guess' && phase !== 'answer') return;
    phase = 'exited';
    finishReveal = undefined;
    const c = copy();
    cancelAnimationFrame(revealFrame);
    revealFrame = undefined;
    round = [];
    answers = [];
    cursor = 0;

    const title = heading(c.failed);
    const returnToSetup = () => {
      if (phase !== 'exited') return;
      clearTimeout(returnTimer);
      setup(true);
    };
    returnTimer = setTimeout(returnToSetup, EXIT_GRADE_MS);
    show(panel(modeRow(), label(c.endedEarly), title,
      el('p', { className: 'year-detail', text: c.returning }),
      button(c.back, returnToSetup)), title);
  }

  function roundHeader() {
    const c = copy();
    const meter = el('progress', { max: round.length, value: answers.length, 'aria-label': c.answered });
    return el('div', { className: 'year-round-head' },
      el('div', { className: 'year-round-meta' },
        el('span', { text: c.progress(fmt(cursor + 1), fmt(round.length)) }),
        el('span', { text: c.pts(fmt(total())) })), meter);
  }

  function ask() {
    phase = 'guess';
    const question = round[cursor];
    const c = copy();
    const text = question.text[lang];
    const title = heading(text.prompt);
    const hintText = c.hint(fmt(minYear), fmt(maxYear));
    const field = el('input', { id: 'year-guess', type: 'text', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', placeholder: c.example, dir: 'ltr', 'aria-describedby': 'year-guess-hint year-guess-error' });
    const error = el('p', { className: 'year-error', id: 'year-guess-error', role: 'alert' });
    const hint = el('p', { className: 'year-hint', id: 'year-guess-hint', text: hintText });
    const check = () => {
      if (phase !== 'guess') return;
      const year = parseYear(field.value, minYear, maxYear);
      if (year === null) {
        field.setAttribute('aria-invalid', 'true');
        error.textContent = field.value.trim() ? hintText : c.empty;
        field.focus();
        return;
      }
      answers.push({ question, year, points: scoreGuess(year, question.year, config) });
      reveal();
    };
    field.addEventListener('input', () => { error.textContent = ''; field.removeAttribute('aria-invalid'); });
    field.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); check(); } });
    show(panel(roundHeader(), modeRow(true), label(text.category), title,
      el('div', { className: 'year-input-block' }, el('label', { for: 'year-guess', text: c.guess }), field, hint, error),
      button(c.check, check)), title);
  }

  // The reveal: a small marker runs along the year line from the guess to the
  // answer and stops there. No countdown, and reduced-motion players get the
  // answer straight away.
  function reveal() {
    phase = 'answer';
    const { question, year, points } = answers.at(-1);
    const gap = Math.abs(year - question.year);
    const c = copy();
    const text = question.text[lang];
    const difference = c.difference(gap, year < question.year);

    const spanPad = Math.max(12, Math.round((Math.max(year, question.year) - Math.min(year, question.year)) * 0.18));
    const start = Math.max(minYear, Math.min(year, question.year) - spanPad);
    const end = Math.min(maxYear, Math.max(year, question.year) + spanPad);
    const pct = value => ((value - start) / (end - start)) * 100;

    const bubble = el('span', { className: 'year-runner-bubble', text: fmt(year) });
    const runner = el('span', { className: 'year-runner', role: 'presentation' }, bubble);
    runner.style.left = `${pct(year)}%`;
    const guessFlag = el('span', { className: 'year-guess-flag', role: 'presentation' });
    guessFlag.style.left = `${pct(year)}%`;
    const track = el('div', { className: 'year-track', 'aria-hidden': 'true' },
      el('span', { className: 'year-track-fill' }), guessFlag, runner);
    const scale = el('div', { className: 'year-scale', 'aria-hidden': 'true' },
      el('span', { text: fmt(start) }), el('span', { text: fmt(end) }));
    const timeline = el('div', { className: 'year-timeline', dir: 'ltr' }, track, scale);

    const kicker = label(gap ? difference : c.exact);
    const title = heading(c.marker);
    // Size for both headings at once. A short answer must not move the next
    // control while a finger is down or while the surrounding frame resizes.
    const answerHeading = c.answer(fmt(question.year));
    const sizer = heading(answerHeading);
    sizer.classList.add('year-reveal-sizer');
    sizer.removeAttribute('tabindex');
    sizer.setAttribute('aria-hidden', 'true');
    const motionSizer = sizer.cloneNode();
    motionSizer.textContent = c.marker;
    const titleSlot = el('div', { className: 'year-reveal-title' }, title, sizer, motionSizer);
    kicker.classList.add('year-await');
    const fact = el('p', { className: 'year-detail year-await', text: text.detail });
    const scoreLine = el('p', { className: 'year-score year-await', text: `${difference} · ${c.pointsEarned(points)}` });
    const feedback = el('p', { className: 'year-feedback year-await', 'aria-hidden': 'true' });
    const guessLine = el('p', { className: 'year-hint year-await', text: c.guessLine(fmt(year)) });
    const nextLabel = answers.length < round.length ? c.next : c.results;
    let landed = false;
    // The button is on screen from the first moment of the reveal: the very
    // first tap settles the marker and moves on, no extra waiting.
    const next = button(nextLabel, () => {
      if (phase !== 'answer' || !next.isConnected) return;
      cancelAnimationFrame(revealFrame);
      revealFrame = undefined;
      land(false);
      if (answers.length === round.length) results();
      else { cursor++; ask(); }
    });
    next.classList.add('year-reveal-next');
    next.classList.add('year-reveal-next');

    const land = (announce = true) => {
      if (landed) return;
      landed = true;
      finishReveal = undefined;
      runner.style.left = `${pct(question.year)}%`;
      runner.classList.add('year-landed');
      if (!gap) runner.classList.add('year-perfect');
      bubble.textContent = fmt(question.year);
      title.textContent = answerHeading;
      if (announce) live.textContent = `${title.textContent}. ${difference}. ${c.pointsEarned(points)}.`;
      for (const node of [kicker, fact, scoreLine, feedback, guessLine]) node.classList.remove('year-await');
      // DOS-era celebration, keyboard characters only.
      if (theme === 'dos') {
        if (!gap) {
          feedback.replaceChildren(...'* + * + *'.split(' ').map((ch, i) => {
            const span = el('span', { text: ch });
            span.style.animationDelay = `${i * 0.12}s`;
            return span;
          }));
          feedback.classList.add('year-feedback-hit');
        } else {
          feedback.textContent = ':-/';
          feedback.classList.add('year-feedback-miss');
        }
      }
    };

    const immediate = reducedMotion();
    if (immediate) land(false);
    show(panel(roundHeader(), modeRow(true), titleSlot, timeline, next,
      el('div', { className: 'year-reveal-detail' }, kicker, fact, scoreLine, feedback, guessLine)), title);
    if (immediate) { live.textContent = `${title.textContent}. ${difference}. ${c.pointsEarned(points)}.`; return; }
    finishReveal = () => { cancelAnimationFrame(revealFrame); revealFrame = undefined; land(); };
    const t0 = performance.now();
    const from = pct(year);
    const to = pct(question.year);
    const tick = now => {
      revealFrame = undefined;
      if (landed || phase !== 'answer') return;
      const t = Math.min(1, (now - t0) / REVEAL_MS);
      const eased = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
      const pos = from + (to - from) * eased;
      runner.style.left = `${pos}%`;
      bubble.textContent = fmt(Math.round(start + (pos / 100) * (end - start)));
      if (t < 1) revealFrame = requestAnimationFrame(tick);
      else land();
    };
    revealFrame = requestAnimationFrame(tick);
  }

  function results() {
    phase = 'results';
    const c = copy();
    const title = heading(c.resultLine(fmt(total()), fmt(round.length * pointsPerQuestion)));
    const rows = el('ol', { className: 'year-review' });
    for (const { question, year, points } of answers) {
      rows.append(el('li', {}, el('div', {},
        el('strong', { text: question.text[lang].prompt }), el('span', { text: c.review(fmt(question.year), fmt(year)) })),
        el('span', { className: 'year-row-score', text: c.pts(fmt(points)) })));
    }
    const direct = shareBase && challengeLink(shareBase, round, lang);
    const href = direct && (privateReview ? direct.replace('?', '#/?') : direct);
    const sharing = href ? challengeControls(c, href, fmt(total()), fmt(round.length * pointsPerQuestion)) : [];
    show(panel(modeRow(), label(c.complete), title,
      el('div', { className: 'year-actions' }, button(c.again, () => startRound()), button(c.settings, () => setup(true), true)), ...sharing, rows), title);
  }

  function challengeControls(c, href, score, max) {
    const message = `${c.shareText(score, max)}\n${href}`;
    const status = el('p', { className: 'year-hint', role: 'status', 'aria-live': 'polite' });
    const manual = el('textarea', { rows: '3', readOnly: '', 'aria-label': c.manualShare, dir: 'auto' });
    manual.value = message;
    const field = el('div', { className: 'year-share-manual', hidden: '' }, manual);
    const copyMessage = async () => {
      try {
        if (privateReview) throw new Error('Use the manual control in the private review.');
        await navigator.clipboard.writeText(message);
        status.textContent = c.copied;
      } catch {
        field.hidden = false;
        manual.focus();
        manual.select();
        status.textContent = c.manualShare;
      }
    };
    const actions = [];
    if (!privateReview && typeof navigator.share === 'function') {
      actions.push(button(c.shareChallenge, async () => {
        try { await navigator.share({ text: c.shareText(score, max), url: href }); }
        catch (error) { if (error?.name !== 'AbortError') await copyMessage(); }
      }));
    }
    actions.push(button(privateReview ? c.previewChallenge : c.copyChallenge, copyMessage, true));
    return [el('section', { className: 'year-share', 'aria-label': c.shareChallenge },
      el('p', { className: 'year-kicker', text: c.shareChallenge }),
      el('p', { className: 'year-hint', text: privateReview ? c.privateChallenge : c.shareHint }),
      el('div', { className: 'year-actions' }, ...actions), field, status)];
  }

  const demo = !challengeToken && demoId && questions.find(question => question.id === demoId);
  if (demo) startRound([demo]);
  else setup();
  return () => {
    cancelAnimationFrame(revealFrame);
    clearTimeout(returnTimer);
    motionPreference.removeEventListener('change', reduceIfChanged);
  };
}
