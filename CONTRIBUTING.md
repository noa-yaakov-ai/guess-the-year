# Contributing and reporting an error

Include the question ID, affected language, the proposed correction and a reliable source in an issue or pull request. Do not include personal details. Use an exact milestone, not an event with several defensible dates.

## Add a question

Add a starter contribution to [`src/questions.js`](src/questions.js), or add questions to your copy in [`src/custom-questions.js`](src/custom-questions.js) without editing the starter bank. Use a unique, stable key that starts with a lowercase letter, uses lowercase letters, digits or hyphens, and does not give away the answer. Include a whole answer year within the game's range, a level (1, 2 or 3), at least one region, a primary or other reliable HTTPS reference, and a category, question and reveal note in both `text.en` and `text.he`. Use original wording and only submit material you can contribute under the [content notice](CONTENT-NOTICE.md). Do not copy prose or illustrations from a source.

Example object based on a built-in question. It is a schema example only; change the event and ID before adding it to the full bank.

```js
{
  id: 'your-unique-key',
  year: 2021,
  level: 1,
  regions: ['world'],
  sources: [{ title: 'NASA: Webb mission timeline', url: 'https://science.nasa.gov/mission/webb/webb-mission-timeline/' }],
  text: {
    en: { category: 'Space', prompt: 'What year did the Webb telescope launch?', detail: 'It lifted off from French Guiana.' },
    he: { category: 'חלל', prompt: 'באיזו שנה שוגר טלסקופ החלל וב?', detail: 'השיגור נערך מגיאנה הצרפתית.' },
  },
},
```

Run `npm run sources`, `npm run validate`, and `npm test`. Try `?question=your-id` and `?lang=he&question=your-id`. Validation checks format and repeated prompts, not whether a date or translation is correct. Read the cited evidence before submitting.
