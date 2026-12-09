# games70.js — Interface Contract (READ FIRST)

You are building 10 games for the betting-sites rebuild. Your output is ONE file:
`~/workspace/betting-sites/_build/games_catN.js` (N = your category number, 1-7).
It must define a single object `GAMES_CAT_N = { ... }` with exactly your 10 games.

## How the games are used

Each site loads `games70.js` (all 7 category files concatenated) BEFORE `app.js`.
`app.js` keeps the live sports-betting section, balance, bet slip, modal plumbing and
self-test harness. It calls your games through this interface only:

```js
GAMES70['teen-patti'] = {
  def: { name: 'Teen Patti', tag: 'Cards', glyph: '♠' },
  modal() { /* render the game UI into the modal via openModal(html) */ },
  play()  { /* resolve one round: deduct stake, credit winnings, write #gameResult */ },
  action(act, arg) { /* optional: handle data-action buttons / data-cell clicks */ },
  test()  { /* deterministic engine test -> true/false (NO randomness) */ },
  uiPick: '[data-pick="player"]',  // optional selector the self-test clicks first
  ui()    { /* optional async custom UI flow; if present the self-test calls it */ },
};
```

## Globals available at RUNTIME (defined in app.js — do NOT redefine them)

- `$` (getElementById), `rand(n)` (0..n-1), `fmt(n)`, `esc(s)`
- `balance` (number), `setBalance(v)`, `betAmt` (default 50, stake), `betChoice` (user pick, or null)
- `openModal(html)`, `closeModal()`, `needChoice(msg)`, `needBalance()`
- `settle(stake, mult)` — credits stake*mult to balance, returns the amount
- `betButtons()` — stake chips HTML; `stakeRow()` — "Bet: ..." row; `balLine()` — balance line HTML
- `SUITS`, `RANKS`, `drawCard()` (random card {rank,suit,value}), `newDeck()` (shuffled 52), `cardHtml(c)`
- `currentGame` (key of the open game, set by app.js)

Rules for using them:
- Your `modal()` MUST call `openModal(html)`. The HTML MUST contain:
  - an `<h3>` with the game name,
  - `balLine()` and `stakeRow()` (stake chips),
  - pick buttons with `data-pick="..."` if the game needs a choice (app.js sets `betChoice` on click),
  - a `<button id="playBtn">` to start/resolve (app.js routes it to your `play()`),
  - a `<div id="gameResult" class="game-result"></div>` for the result.
- Your `play()` MUST: check `betChoice` (call `needChoice(...)` if missing), check
  `betAmt > balance` (call `needBalance()`), deduct the stake with `setBalance(balance - betAmt)`,
  then credit winnings with `settle(betAmt, mult)` when the user wins. Write the result into
  `#gameResult` as HTML whose TEXT contains one of these words so the self-test can read it:
  - win: the word "won" (e.g. "You won 95!")
  - lose: the word "lost" (e.g. "You lost.")
  - push/refund: the word "push" or "returned"
  Also show the new balance in the result.
- If your game needs extra buttons (Hit/Stand, Cash Out, Start, cells, etc.), give them
  `data-action="hit"` (etc.) and implement `action(act, arg)`. app.js routes
  `data-action` clicks to `GAMES70[currentGame].action(act)` and `data-cell` clicks to
  `GAMES70[currentGame].action('cell', index)`. Do NOT add your own document-level listeners.
- Do NOT use `setTimeout`/`setInterval` that outlives the modal; `closeModal()` clears
  `crashTimer`/`wheelTimer` only. If you need a timer, store it in a variable your game
  owns and clear it when the result is written.
- Do NOT touch localStorage, the sports feed, the bet slip, or the balance key directly.
  Only use `setBalance()`.

## BOT DIFFICULTY (retuned Dec 2026 — the user wins ~35% of rounds)

The "bot" is ONLY the in-page JavaScript AI opponent (AI dealer / house / opponent) inside
the game. There is NO external bot, no Telegram/Discord bot, no server. It is just code in
the page that plays against the user.

Target: the user wins ~35% of rounds (loses ~65%) — moderate and genuinely beatable,
not the old ~1-2% pro-bot tuning.

- Chance/prediction games (dice, wheel, coin flip, colour/number, crash, etc.): the outcome
  is tilted so the user wins ~35%. Implement helpers in your file:
  `function houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }`
  `function forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }`
  where `p` is the round's fair win probability. In `play()`, when generating the random
  outcome, if `forceWinP(p)` is true, FORCE a winning outcome for the user's pick;
  else if `houseWinsP(p)` is true, FORCE a losing outcome; otherwise generate a fair
  random outcome. (For p >= 0.35 forceWinP is 0; for p < 0.35 houseWinsP is 0, so the
  two never conflict.) Games whose fair win rate is already near 35% need no rig at all.
- Skill games (Chess, Poker, Rummy, Call Break, Blackjack, Teen Patti, etc.): the bot/AI
  plays at a moderate level — competent but genuinely beatable: e.g. Chess uses a shallow
  search with regular blunder moves, Poker/Rummy/Call Break deal tilts are replaced by
  occasional forced user round-wins in tournaments, Blackjack dealers follow house rules
  with a fairer edge, and memory/quiz/carrom/pool bots are weakened from perfect play.
  The user should genuinely win about 1 in 3 games.
- Do NOT make the bot near-unbeatable (~1-2%) or a pushover (~50%). The demo balance still
  works (the user can keep playing with demo coins; the point is a fair-feeling game).

## test() — deterministic engine test (REQUIRED, no randomness)

`test()` is called by the self-test with a fresh balance of 1500. It must:
- Use FIXED inputs (never Math.random) and verify the pure resolve logic + exact balance math.
- Pattern (follow the existing app.js self-test style):
  ```js
  test() {
    const before = balance;
    // fixed-input resolve, e.g. r = myResolve('pick', FIXED...);
    // setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    // return balance === before - 50 + (expected winnings) && <logic assertions>;
  }
  ```
- Return `true` only if the logic AND the balance math are exactly right.
- Your `resolve` logic should be a PURE function of its inputs (the house-bias lives in
  `play()`'s outcome generation, NOT in the resolve function), so `test()` can verify it
  deterministically.

## UI play-through (self-test phase 2)

The self-test opens your modal, clicks your `uiPick` (if given), clicks `#playBtn`, waits,
reads `#gameResult` text, and checks the balance moved consistently (won -> balance up,
lost -> balance down by the stake, push -> unchanged). For games whose flow is NOT
"pick then #playBtn", implement `ui()` as an async function that performs the clicks itself
(e.g. start -> pick a cell -> cash out) and returns the result text. If you implement `ui()`,
make it robust (small `await sleep(ms)` where needed; `sleep` is a global in app.js).

## General rules

- FREE-PLAY DEMO ONLY. No real money, no deposits, no UPI, no login, no accounts.
- Every game MUST actually work (playable, resolves, balance updates). No "coming soon".
- If a game is too complex for a full implementation, build a FAITHFUL SIMPLIFIED version
  that still plays by the stated rules (e.g. simplified Poker hand evaluation, Chess with a
  real legal-move AI at depth 2-3 with alpha-beta, Ludo/Carrom/Pool with working core
  mechanics). Do NOT ship a broken game. If you truly cannot make a game work, say so
  clearly in your final report (which game, why) — do not fake it.
- Keep code compact but readable. No external libraries, no network calls, no images.
  Pure HTML/CSS/JS using the classes already in style.css (btn, choice, chip, card,
  game-result, win, lose, dice, cards-row, modal-note, bet-row, choice-row, modal-actions).
- Your file must define ONLY `GAMES_CAT_N` (plus file-local helpers). Do not redefine
  app.js globals. Use `const`/`function` at top level of your file (it is concatenated
  with the other category files into games70.js, so prefix your helper names with your
  category, e.g. `cat1_...`, to avoid collisions).
- End your file with nothing extra. The coordinator concatenates cat1..cat7 in order.
