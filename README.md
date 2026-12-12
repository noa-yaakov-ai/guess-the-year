# Guess the Year / נחשו את השנה

**Guess the year, watch the answer land, then send a friend the same round.** An English/Hebrew browser game you can turn into your own quiz without editing the game engine. No account, timer, analytics, build step or external runtime packages.

**[Play / לשחק](https://noa-yaakov-ai.github.io/guess-the-year/)** · **[Make your own / ליצור חידון](#make-your-own)**

![A short gameplay clip: enter a guess, watch the timeline, and switch from English to Hebrew.](assets/gameplay.gif)

## Play

1. Download or clone this project and open the folder containing `index.html` in a terminal.
2. Run `python3 -m http.server 8000 --bind 127.0.0.1` (Windows: `py -m http.server 8000 --bind 127.0.0.1`). Open <http://127.0.0.1:8000/>. Stop with Ctrl+C. Opening `index.html` directly from disk may block the JavaScript modules.
3. Choose a round and enter a year. The closer you get, the higher you score. Switch between five looks and between day and night. The default bank has 61 questions, each in English and Hebrew. Language and region are independent.

**בעברית:** הורידו את הקבצים ופתחו מסוף בתיקייה עם `index.html`. הריצו את הפקודה שבשלב 2 ופתחו את הכתובת בדפדפן. בחרו ״עברית״ בתפריט השפה. בסיום הסיבוב אפשר להעתיק את הציון וקישור לאותן שאלות. קישור מקומי עובד רק במחשב שמריץ את המשחק.

**Challenge a friend:** At the result screen, use the device share sheet when available or copy the challenge. The message includes your score and the link. The link only carries a locale and question keys in play order, not answer years or guesses. The receiver may play that exact round or start a random one. Host the game for others to open your link. No leaderboard or score verification; the browser can inspect the answer bank. Keep question keys stable across updates; links with removed keys offer a new round instead.

## Make your own

**Keep the 61 starter questions and add yours:** edit [`src/custom-questions.js`](src/custom-questions.js). Paste a question object from [the contribution guide](CONTRIBUTING.md) inside `customQuestions`, then supply your own ID, year, Hebrew and English wording, and source. Run `npm run sources`, then `npm run validate` and `npm test`. Refresh the game; the two banks are combined. To test just your question, add `?question=your-id` to the local game URL. Your changes live in your copy of the repository, not in the original game.

**להוספת שאלות משלכם:** הוסיפו שאלות ל־`src/custom-questions.js`. המשחק מצרף אותן למאגר הקיים. לכל שאלה תנו מזהה חדש, שנה, ניסוח בעברית ובאנגלית ומקור. אין צורך לשנות את המנוע.

**Replace the bank entirely:** Start with the working [three-question Space example](examples/space/), at <http://127.0.0.1:8000/examples/space/> while the server runs. It starts in Hebrew with the Robot theme at night. To turn the main game into this space quiz:

1. Copy `examples/space/questions.js` over `src/questions.js` (keep the `questions` export). Then edit the text and sources for your subject. The sample wording is reusable under CC0.
2. In `src/config.js`, set `language: 'he'`, `theme: 'robot'`, `mode: 'night'`, and keep `region: 'mixed'`. Refresh the main game and start a three-question round.
3. With Node 22 or newer, run `npm run sources`, `npm run validate`, and `npm test`. No `npm install` is needed. The commands refresh the source index, validate both banks and exercise engine logic. Try a full round in both languages. See [how to add questions](CONTRIBUTING.md).

| Change | Edit |
| --- | --- |
| Default look, language, region, difficulty, scoring, round lengths | [`src/config.js`](src/config.js) |
| Add your own questions | [`src/custom-questions.js`](src/custom-questions.js) |
| Replace the starter bank | [`src/questions.js`](src/questions.js) |
| Interface translations and direction | [`src/locales.js`](src/locales.js) |
| Layout and five looks | [`src/game.css`](src/game.css) |

Worldwide questions appear in every region. A locale needs a full copy of the labels and matching text on every question. For debugging use `?lang=he&theme=robot&mode=night`, `?motion=off` or `?question=sky-lilac`. Tab and Enter work for a full round; cues include text and an announced status. The animation selector follows the device setting or turns motion off. You can move on before the reveal finishes and exit at any time during a question or reveal.

## Deploy

This is a static site. Push the files to the root of a repository, including `.nojekyll`. In **Settings → Pages**, choose **Deploy from a branch**, the desired branch, and `/(root)`. Use **Visit site** and test the game, example and a challenge in a signed-out browser before adding a live link to this README. See [GitHub Pages publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). To offer **Use this template**, a maintainer enables **Template repository** in the [repository settings](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-template-repository).

[MIT code license](LICENSE) · [Content and art](CONTENT-NOTICE.md) · [Sources (spoilers)](SOURCES.md) · [Contributing](CONTRIBUTING.md)
