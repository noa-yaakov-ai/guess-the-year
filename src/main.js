import { mountGame } from './game.js';
import { locales } from './locales.js';

const brand = document.querySelector('#year-brand-text');
const intro = document.querySelector('#year-intro');
const title = document.querySelector('#year-title');
mountGame(document.querySelector('#game'), { onLanguage(lang) {
  const c = locales[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = c.dir;
  document.title = c.title;
  brand.textContent = c.brand;
  intro.textContent = c.standaloneIntro;
  title.textContent = c.title;
} });
