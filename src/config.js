// Creator settings: the look, the question mix and the scoring.
// Everything here is safe to change; the game checks these values on load
// and explains any it does not recognise.
export const settings = {
  // Look and feel -------------------------------------------------------
  theme: 'cartoon',   // starting look: 'cartoon' (illustrated animation),
                      // 'win95' (retro desktop), 'pixel' (pixel art),
                      // 'dos' (terminal) or 'robot' (robot buddy)
  themePicker: true,    // true lets players switch looks on the start screen
                      // You can also link a look directly with ?theme=dos
  mode: 'day',          // 'day' or 'night'; players can switch anytime with
                      // the Day/Night toggle (the round in progress is kept).
                      // Link a mode directly with ?mode=night

  language: 'en',      // 'en' or 'he'; players can switch before a round

  // Question mix --------------------------------------------------------
  // Pick for your audience here instead of asking players who they are:
  // no age or location is collected from anyone.
  difficulty: 'mixed',  // 'easy', 'medium', 'hard' or 'mixed' (all levels)
  region: 'mixed',      // 'world', 'europe', 'asia', 'americas',
                        // 'africa-middle-east', 'oceania' or 'mixed' (all)
                        // Players can switch region without affecting language.
                        // Events tagged 'world' play in every region.

  // Years and scoring ---------------------------------------------------
  minYear: 1000,
  maxYear: 2100,
  roundSizes: [3, 5, 8],
  defaultRoundSize: 5,
  pointsPerQuestion: 100,
  pointsLostPerYear: 2,
};
