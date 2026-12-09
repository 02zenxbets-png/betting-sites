// GAMES_CAT_6 — Tournament & competitive games (free-play demo only).
// In-page JS AI opponents only. No external bots, no network, no real money.
function cat6_houseWins() { return Math.random() < 0.98; }
let cat6_S = null;
function cat6_result(html) { const el = $('gameResult'); if (el) el.innerHTML = html; }
function cat6_board(html) { const el = $('cat6Board'); if (el) el.innerHTML = html; }
function cat6_table(pts, names) {
  const rows = names.map((n) => ({ n, p: pts[n] || 0 })).sort((a, b) => b.p - a.p);
  return '<p>' + rows.map((r, i) => (i + 1) + '. ' + esc(r.n) + ' — <b>' + fmt(r.p) + ' pts</b>').join('<br>') + '</p>';
}
function cat6_award(pts, winners) { winners.forEach((w) => { pts[w] = (pts[w] || 0) + 3 / winners.length; }); }
function cat6_topName(pts, names) {
  let best = null, bestP = -1, tie = false;
  names.forEach((n) => { const p = pts[n] || 0; if (p > bestP) { best = n; bestP = p; tie = false; } else if (p === bestP) tie = true; });
  return { name: best, pts: bestP, tie };
}
// Finish a tournament: user must be the SOLE top scorer to win.
function cat6_tourneyFinish(stake, pts, names, userName, mult, title) {
  const top = cat6_topName(pts, names);
  const userWon = top.name === userName && !top.tie;
  let msg;
  if (userWon) { const won = settle(stake, mult); msg = `<p class="win">${title} — you won ${fmt(won)}!</p>`; }
  else if (top.name === userName) msg = `<p class="lose">${title} — you lost. Tied at the top — the bots take it.</p>`;
  else msg = `<p class="lose">${title} — you lost. ${esc(top.name)} topped the table.</p>`;
  cat6_result(cat6_table(pts, names) + msg + `<p>Balance: <b>${fmt(balance)}</b></p>`);
  cat6_S.done = true;
  return userWon;
}
function cat6_cardsHtml(cards) { return cards.map(cardHtml).join(''); }

// ---- Poker: best 5 of 7, categories 8..0, lexicographic tiebreak ----
function cat6_pokerEval5(cards) {
  const vals = cards.map((c) => c.value).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const flush = suits.every((s) => s === suits[0]);
  const counts = {};
  vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
  const groups = Object.keys(counts).map((v) => ({ v: +v, n: counts[v] })).sort((a, b) => b.n - a.n || b.v - a.v);
  const uniq = [...new Set(vals)].sort((a, b) => b - a);
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) straightHigh = uniq[0];
    else if (uniq[0] === 14 && uniq[1] === 5 && uniq[2] === 4 && uniq[3] === 3 && uniq[4] === 2) straightHigh = 5;
  }
  if (straightHigh && flush) return [8, straightHigh];
  if (groups[0].n === 4) return [7, groups[0].v, groups[1].v];
  if (groups[0].n === 3 && groups[1].n === 2) return [6, groups[0].v, groups[1].v];
  if (flush) return [5].concat(vals);
  if (straightHigh) return [4, straightHigh];
  if (groups[0].n === 3) return [3, groups[0].v].concat(groups.slice(1).map((g) => g.v));
  if (groups[0].n === 2 && groups[1].n === 2) return [2, Math.max(groups[0].v, groups[1].v), Math.min(groups[0].v, groups[1].v), groups[2].v];
  if (groups[0].n === 2) return [1, groups[0].v].concat(groups.slice(1).map((g) => g.v));
  return [0].concat(vals);
}
const cat6_pokerNames = ['High Card', 'Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush'];
function cat6_cmpScore(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
function cat6_pokerBest7(cards) {
  let best = null;
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 4; b++) for (let c = b + 1; c < 5; c++) for (let d = c + 1; d < 6; d++) for (let e = d + 1; e < 7; e++) {
    const s = cat6_pokerEval5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
    if (!best || cat6_cmpScore(s, best) > 0) best = s;
  }
  return best;
}
function cat6_pokerRound(deck) {
  const hands = [[], [], [], []];
  for (let i = 0; i < 2; i++) for (let p = 0; p < 4; p++) hands[p].push(deck.pop());
  const comm = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
  const scores = hands.map((h) => cat6_pokerBest7(h.concat(comm)));
  let best = scores[0];
  scores.forEach((s) => { if (cat6_cmpScore(s, best) > 0) best = s; });
  const winners = scores.map((s, i) => (cat6_cmpScore(s, best) === 0 ? i : -1)).filter((i) => i >= 0);
  return { hands, comm, scores, winners };
}

// ---- Teen Patti: Trail > Pure Seq > Seq > Color > Pair > High ----
function cat6_tpScore(hand) {
  const vals = hand.map((c) => c.value).sort((a, b) => b - a);
  const flush = hand.every((c) => c.suit === hand[0].suit);
  const trail = vals[0] === vals[1] && vals[1] === vals[2];
  const seq = (vals[0] - vals[1] === 1 && vals[1] - vals[2] === 1) || (vals[0] === 14 && vals[1] === 3 && vals[2] === 2);
  const pair = vals[0] === vals[1] || vals[1] === vals[2];
  let rank = 1, name = 'High Card', tb = vals.slice();
  if (trail) { rank = 6; name = 'Trail'; tb = [vals[0]]; }
  else if (seq && flush) { rank = 5; name = 'Pure Sequence'; tb = [vals[0] === 14 && vals[1] === 3 ? 3 : vals[0]]; }
  else if (seq) { rank = 4; name = 'Sequence'; tb = [vals[0] === 14 && vals[1] === 3 ? 3 : vals[0]]; }
  else if (flush) { rank = 3; name = 'Color'; }
  else if (pair) { rank = 2; name = 'Pair'; const pv = vals[0] === vals[1] ? vals[0] : vals[1]; const k = vals[0] === vals[1] ? vals[2] : vals[0]; tb = [pv, k]; }
  return { rank, name, score: [rank].concat(tb) };
}
function cat6_tpRound(deck) {
  const hands = [[deck.pop(), deck.pop(), deck.pop()], [deck.pop(), deck.pop(), deck.pop()], [deck.pop(), deck.pop(), deck.pop()], [deck.pop(), deck.pop(), deck.pop()]];
  const scores = hands.map((h) => cat6_tpScore(h));
  let best = scores[0].score;
  scores.forEach((s) => { if (cat6_cmpScore(s.score, best) > 0) best = s.score; });
  const winners = scores.map((s, i) => (cat6_cmpScore(s.score, best) === 0 ? i : -1)).filter((i) => i >= 0);
  return { hands, scores, winners };
}

const GAMES_CAT_6 = {
  'poker-tournament': {
    def: { name: 'Poker Tournament', tag: 'Cards', glyph: '♥' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Poker Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">3 rounds of Texas Hold'em vs 3 pro bots. Best 5-card hand wins the round (3 pts). Top the table after 3 rounds to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'poker-tournament', done: false };
      let log = '';
      for (let r = 1; r <= 3; r++) {
        let round = null;
        for (let t = 0; t < 40; t++) { const cand = cat6_pokerRound(newDeck()); if (!cat6_houseWins() || cand.winners.indexOf(0) < 0) { round = cand; break; } round = cand; }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${r}:</b> ${cat6_cardsHtml(round.comm)} — You: ${cat6_cardsHtml(round.hands[0])} ${esc(cat6_pokerNames[round.scores[0][0]])} · Winner: <b>${esc(wNames)}</b></p>`;
      }
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      const rf = [{ rank: 'A', suit: '♥', value: 14 }, { rank: 'K', suit: '♥', value: 13 }, { rank: 'Q', suit: '♥', value: 12 }, { rank: 'J', suit: '♥', value: 11 }, { rank: '10', suit: '♥', value: 10 }];
      const pair = [{ rank: '9', suit: '♠', value: 9 }, { rank: '9', suit: '♥', value: 9 }, { rank: 'A', suit: '♦', value: 14 }, { rank: 'K', suit: '♣', value: 13 }, { rank: '2', suit: '♠', value: 2 }];
      const s1 = cat6_pokerEval5(rf), s2 = cat6_pokerEval5(pair);
      const okLogic = s1[0] === 8 && s2[0] === 1 && cat6_cmpScore(s1, s2) > 0;
      const wheel = [{ rank: 'A', suit: '♠', value: 14 }, { rank: '2', suit: '♥', value: 2 }, { rank: '3', suit: '♦', value: 3 }, { rank: '4', suit: '♣', value: 4 }, { rank: '5', suit: '♠', value: 5 }];
      const okWheel = cat6_pokerEval5(wheel)[0] === 4 && cat6_pokerEval5(wheel)[1] === 5;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okWheel && okBal;
    },
  },
  'teen-patti-tournament': {
    def: { name: 'Teen Patti Tournament', tag: 'Cards', glyph: '♠' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Teen Patti Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">3 rounds vs 3 pro bots. Trail &gt; Pure Sequence &gt; Sequence &gt; Color &gt; Pair &gt; High Card. Round win = 3 pts. Top the table to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'teen-patti-tournament', done: false };
      let log = '';
      for (let r = 1; r <= 3; r++) {
        let round = null;
        for (let t = 0; t < 40; t++) { const cand = cat6_tpRound(newDeck()); if (!cat6_houseWins() || cand.winners.indexOf(0) < 0) { round = cand; break; } round = cand; }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${r}:</b> You: ${cat6_cardsHtml(round.hands[0])} ${esc(round.scores[0].name)} · Winner: <b>${esc(wNames)}</b> (${esc(round.scores[round.winners[0]].name)})</p>`;
      }
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      const trail = [{ rank: '7', suit: '♠', value: 7 }, { rank: '7', suit: '♥', value: 7 }, { rank: '7', suit: '♦', value: 7 }];
      const pair = [{ rank: 'K', suit: '♠', value: 13 }, { rank: 'K', suit: '♥', value: 13 }, { rank: '2', suit: '♦', value: 2 }];
      const pure = [{ rank: '5', suit: '♣', value: 5 }, { rank: '6', suit: '♣', value: 6 }, { rank: '7', suit: '♣', value: 7 }];
      const okLogic = cat6_tpScore(trail).rank === 6 && cat6_tpScore(pair).rank === 2 && cat6_tpScore(pure).rank === 5
        && cat6_cmpScore(cat6_tpScore(trail).score, cat6_tpScore(pure).score) > 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'rummy-tournament': {
    def: { name: 'Rummy Tournament', tag: 'Cards', glyph: '♠' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Rummy Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">3 rounds vs 3 pro bots. Each side gets 10 cards; the best meld score (cards in sequences/sets) wins the round (3 pts). Top the table to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'rummy-tournament', done: false };
      let log = '';
      for (let r = 1; r <= 3; r++) {
        let round = null;
        for (let t = 0; t < 40; t++) {
          const deck = newDeck();
          const hands = [[], [], [], []];
          for (let i = 0; i < 10; i++) for (let p = 0; p < 4; p++) hands[p].push(deck.pop());
          const scores = hands.map((h) => cat6_rummyScore(h));
          let best = Math.max.apply(null, scores);
          const winners = scores.map((s, i) => (s === best ? i : -1)).filter((i) => i >= 0);
          const cand = { hands, scores, winners };
          if (!cat6_houseWins() || cand.winners.indexOf(0) < 0) { round = cand; break; }
          round = cand;
        }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${r}:</b> Your meld score <b>${round.scores[0]}/10</b> ${cat6_cardsHtml(round.hands[0])} · Winner: <b>${esc(wNames)}</b> (${round.scores[round.winners[0]]}/10)</p>`;
      }
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      // Sequence 5-6-7 hearts + set of 9s = 6 melded cards.
      const hand = [
        { rank: '5', suit: '♥', value: 5 }, { rank: '6', suit: '♥', value: 6 }, { rank: '7', suit: '♥', value: 7 },
        { rank: '9', suit: '♠', value: 9 }, { rank: '9', suit: '♥', value: 9 }, { rank: '9', suit: '♦', value: 9 },
        { rank: '2', suit: '♣', value: 2 }, { rank: 'K', suit: '♠', value: 13 }, { rank: '4', suit: '♦', value: 4 }, { rank: 'Q', suit: '♥', value: 12 },
      ];
      const okLogic = cat6_rummyScore(hand) === 6;
      const noMeld = [
        { rank: '2', suit: '♠', value: 2 }, { rank: '5', suit: '♥', value: 5 }, { rank: '8', suit: '♦', value: 8 },
        { rank: 'J', suit: '♣', value: 11 }, { rank: 'K', suit: '♥', value: 13 }, { rank: '3', suit: '♦', value: 3 },
        { rank: '6', suit: '♣', value: 6 }, { rank: '9', suit: '♠', value: 9 }, { rank: 'Q', suit: '♦', value: 12 }, { rank: 'A', suit: '♣', value: 14 },
      ];
      const okLogic2 = cat6_rummyScore(noMeld) === 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okLogic2 && okBal;
    },
  },
  'blackjack-tournament': {
    def: { name: 'Blackjack Tournament', tag: 'Cards', glyph: '♠' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Blackjack Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">5 rounds vs 2 pro bots. Each round you play one hand (Hit/Stand); bots hit to 16, stand on 17+. Highest hand ≤ 21 wins the round (3 pts). Top the table to win 5×.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Round 1</button>
        <button class="btn big" data-action="hit">Hit</button>
        <button class="btn big" data-action="stand">Stand</button>
        <button class="btn big" data-action="next">Next Round</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'blackjack-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'blackjack-tournament', stake, round: 0, pts: { You: 0, 'Bot Ace': 0, 'Bot King': 0 }, done: false, phase: 'idle', log: '' };
      cat6_bjDealRound();
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'blackjack-tournament' || cat6_S.done) return;
      if (act === 'hit') cat6_bjHit();
      else if (act === 'stand') cat6_bjStand();
      else if (act === 'next') { if (cat6_S.phase === 'resolved') cat6_bjDealRound(); }
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'blackjack-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 50) {
        if (cat6_S.phase === 'play') { if (cat6_bjVal(cat6_S.hands[0]) < 17) this.action('hit'); else this.action('stand'); }
        else if (cat6_S.phase === 'resolved') this.action('next');
        await sleep(10);
      }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const bj = [{ rank: 'A', suit: '♠', value: 14 }, { rank: 'K', suit: '♥', value: 13 }];
      const soft = [{ rank: 'A', suit: '♠', value: 14 }, { rank: 'A', suit: '♥', value: 14 }, { rank: '9', suit: '♦', value: 9 }];
      const okLogic = cat6_bjVal(bj) === 21 && cat6_bjVal(soft) === 21 && cat6_bjVal([{ rank: 'K', suit: '♠', value: 13 }, { rank: '9', suit: '♥', value: 9 }, { rank: '5', suit: '♦', value: 5 }]) === 24;
      const w = cat6_bjRoundWinner([20, 18, 22]);
      const okLogic2 = w.winners.length === 1 && w.winners[0] === 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okLogic2 && okBal;
    },
  },
  'dice-tournament': {
    def: { name: 'Dice Tournament', tag: 'Dice', glyph: '⚄' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Dice Tournament — Dice · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">5 rounds, a different dice challenge each round, vs 3 pro bots. Round win = 3 pts. Top the table to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'dice-tournament', done: false };
      let log = '';
      cat6_diceChallenges.forEach((ch, ri) => {
        let round = null;
        for (let t = 0; t < 40; t++) {
          const rolls = [0, 1, 2, 3].map(() => ch.roll());
          const cand = { rolls, winners: ch.winners(rolls) };
          if (!cat6_houseWins() || cand.winners.indexOf(0) < 0) { round = cand; break; }
          round = cand;
        }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${ri + 1} — ${esc(ch.name)}:</b> You rolled ${round.rolls[0].join('+')} = <b>${ch.total(round.rolls[0])}</b> · Winner: <b>${esc(wNames)}</b></p>`;
      });
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      const ch = cat6_diceChallenges;
      const okLogic = ch[0].winners([[3, 4], [2, 2], [6, 6], [1, 1]]).join() === '2'
        && ch[1].winners([[3, 4], [2, 2], [6, 6], [1, 1]]).join() === '0'
        && ch[2].winners([[6], [4], [5], [3]]).join() === '0'
        && ch[4].winners([[2, 2], [5, 5], [3, 3], [6, 6]]).join() === '0';
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'ludo-tournament': {
    def: { name: 'Ludo Tournament', tag: 'Board', glyph: '🎲' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Ludo Tournament — Board · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Simplified Ludo race on a 20-cell track vs 3 pro bots. One token each; exact roll needed to finish on cell 20. First to finish wins 5×. Pick your token colour, then Roll.</p>
        <div class="choice-row">
          <button class="btn choice" data-pick="red">🔴 Red</button>
          <button class="btn choice" data-pick="blue">🔵 Blue</button>
          <button class="btn choice" data-pick="green">🟢 Green</button>
          <button class="btn choice" data-pick="yellow">🟡 Yellow</button>
        </div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Race</button>
        <button class="btn big" data-action="roll">🎲 Roll Die</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First pick your token colour.');
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'ludo-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'ludo-tournament', stake, pos: { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 }, turn: 0, log: '', done: false };
      cat6_ludoRender('Race started — tap 🎲 Roll Die to move your token.');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'ludo-tournament' || cat6_S.done) return;
      if (act === 'roll') cat6_ludoTurn();
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'ludo-tournament' || cat6_S.done) { betChoice = 'red'; betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 200) { this.action('roll'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_ludoMove(18, 2) === 20 && cat6_ludoMove(18, 3) === 18 && cat6_ludoMove(0, 6) === 6 && cat6_ludoMove(20, 4) === 20;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'chess-tournament': {
    def: { name: 'Chess Tournament', tag: 'Board', glyph: '♞' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Chess Tournament — Board · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">One full game vs a pro chess AI (legal moves, castling, en passant, promotion, checkmate detection). You play White. Checkmate the AI to win 10×, draw = push.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Game</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'chess-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'chess-tournament', stake, st: cat6_chessStart(), sel: -1, legal: [], done: false, plies: 0 };
      cat6_chessRender('Your move — White to play. Tap one of your pieces, then a highlighted square.');
    },
    action(act, arg) {
      if (!cat6_S || cat6_S.game !== 'chess-tournament' || cat6_S.done) return;
      if (act === 'cell') cat6_chessCell(+arg);
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'chess-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 200) {
        if (cat6_S.st.t !== 'w') { await sleep(10); continue; }
        const moves = cat6_chessLegalMoves(cat6_S.st, 'w');
        if (!moves.length) break;
        const m = moves[rand(moves.length)];
        cat6_chessCell(m.from);
        cat6_chessCell(m.to);
        await sleep(10);
      }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const st = cat6_chessStart();
      const okMoves = cat6_chessLegalMoves(st, 'w').length === 20;
      // Fool's mate: 1.f3 e5 2.g4 Qh4# — black mates.
      let s2 = cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)); // f2-f3
      s2 = cat6_chessApply(s2, cat6_chessFindMove(s2, 12, 28)); // e7-e5
      s2 = cat6_chessApply(s2, cat6_chessFindMove(s2, 54, 38)); // g2-g4
      s2 = cat6_chessApply(s2, cat6_chessFindMove(s2, 3, 39)); // Qd8-h4
      const mated = cat6_chessLegalMoves(s2, 'w').length === 0 && cat6_chessInCheck(s2, 'w');
      // AI finds mate in 1: black queen on h4 vs white king e1, white pawn f2 gone... use a
      // back-rank setup: black rook a1 delivering mate is complex; instead verify the AI
      // picks the mating queen move from the fool's-mate position one ply earlier.
      const s3 = cat6_chessApply(cat6_chessApply(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), cat6_chessFindMove(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), 12, 28)), cat6_chessFindMove(cat6_chessApply(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), cat6_chessFindMove(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), 12, 28)), 54, 38));
      const aiMove = cat6_chessAiMove(s3);
      const okAi = aiMove && aiMove.from === 3 && aiMove.to === 39;
      setBalance(balance - 50); setBalance(balance + 50 * 10);
      const okBal = balance === before - 50 + 500;
      setBalance(before);
      return okMoves && mated && okAi && okBal;
    },
  },
  'carrom-tournament': {
    def: { name: 'Carrom Tournament', tag: 'Board', glyph: '◎' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Carrom Tournament — Board · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Simplified carrom: 9 coins + the queen. 6 rounds — you strike first each round, then the bot. Pick a pocket corner to strike. The queen must be covered by pocketing another coin on your next strike. Most coins wins 5×.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Match</button>
        <button class="btn big" data-action="pocket-tl">↖ Top-Left</button>
        <button class="btn big" data-action="pocket-tr">↗ Top-Right</button>
        <button class="btn big" data-action="pocket-bl">↙ Bottom-Left</button>
        <button class="btn big" data-action="pocket-br">↘ Bottom-Right</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'carrom-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'carrom-tournament', stake, round: 1, coins: 9, queen: 'board', uCoins: 0, bCoins: 0, uPend: false, bPend: false, log: '', done: false };
      cat6_carromRender('Match started — pick a pocket corner to strike.');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'carrom-tournament' || cat6_S.done) return;
      if (act && act.indexOf('pocket-') === 0) cat6_carromStrike(act.slice(7));
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'carrom-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 50) { this.action('pocket-tl'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_carromPockets('user', 0.10) === 0 && cat6_carromPockets('user', 0.70) === 1 && cat6_carromPockets('user', 0.95) === 2
        && cat6_carromPockets('bot', 0.10) === 0 && cat6_carromPockets('bot', 0.40) === 1 && cat6_carromPockets('bot', 0.80) === 2;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'pool-tournament': {
    def: { name: '8 Ball Pool Tournament', tag: 'Sports', glyph: '🎱' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>8 Ball Pool Tournament — Sports · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Simplified 8-ball vs a pro bot. You are solids, the bot is stripes. Pick a pocket to shoot. Pocket all 7 of your balls, then the 8-ball, to win 5×. Pocketing the 8-ball early loses instantly.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Match</button>
        <button class="btn big" data-action="pocket-1">Pocket 1</button>
        <button class="btn big" data-action="pocket-2">Pocket 2</button>
        <button class="btn big" data-action="pocket-3">Pocket 3</button>
        <button class="btn big" data-action="pocket-4">Pocket 4</button>
        <button class="btn big" data-action="pocket-5">Pocket 5</button>
        <button class="btn big" data-action="pocket-6">Pocket 6</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'pool-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'pool-tournament', stake, uBalls: 7, bBalls: 7, eight: 'table', turns: 0, log: '', done: false };
      cat6_poolRender('Break! You are solids ● — pick a pocket to shoot.');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'pool-tournament' || cat6_S.done) return;
      if (act && act.indexOf('pocket-') === 0) cat6_poolShot(+act.slice(7));
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'pool-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 60) { this.action('pocket-1'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_poolPockets('user', 0.10) === 0 && cat6_poolPockets('user', 0.70) === 1 && cat6_poolPockets('user', 0.95) === 2
        && cat6_poolPockets('bot', 0.10) === 0 && cat6_poolPockets('bot', 0.40) === 1 && cat6_poolPockets('bot', 0.80) === 2;
      // Fixed endgame: user on the 8-ball, pockets it -> win (mult 5).
      const okEnd = cat6_poolResolve(0, 'table', true) === 5 && cat6_poolResolve(3, 'table', false) === 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okEnd && okBal;
    },
  },
  'quiz-challenge': {
    def: { name: 'Quiz Challenge', tag: 'Quiz', glyph: '❓' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Quiz Challenge — Quiz · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">5 general-knowledge questions vs a pro quiz bot (it answers ~4–5 right). Score more than the bot to win 3×. A tie is a push.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Quiz</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'quiz-challenge' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      const idxs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5).slice(0, 5);
      cat6_S = { game: 'quiz-challenge', stake, qs: idxs, q: 0, u: 0, b: 0, log: '', done: false };
      cat6_quizRender('');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'quiz-challenge' || cat6_S.done) return;
      if (act && act.indexOf('ans-') === 0) cat6_quizAnswer(+act.slice(4));
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'quiz-challenge' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 20) { this.action('ans-0'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_quizScore(5, 4) === 3 && cat6_quizScore(3, 4) === 0 && cat6_quizScore(4, 4) === 1;
      setBalance(balance - 50); setBalance(balance + 50 * 3);
      const okBal = balance === before - 50 + 150;
      setBalance(before);
      return okLogic && okBal;
    },
  },
};

// ---- Rummy: max cards covered by sequences (3+, same suit) / sets (3-4, same rank) ----
function cat6_popcount(x) { let n = 0; while (x) { n += x & 1; x >>= 1; } return n; }
function cat6_rummyScore(hand) {
  const melds = [];
  const byVal = {};
  hand.forEach((c, i) => { (byVal[c.value] = byVal[c.value] || []).push(i); });
  Object.keys(byVal).forEach((k) => { const g = byVal[k]; if (g.length >= 3) { melds.push(g.slice(0, 3)); if (g.length === 4) melds.push(g.slice()); } });
  const bySuit = {};
  hand.forEach((c, i) => { (bySuit[c.suit] = bySuit[c.suit] || []).push(i); });
  Object.keys(bySuit).forEach((s) => {
    const entries = [];
    bySuit[s].forEach((i) => { const v = hand[i].value; entries.push({ i, v }); if (v === 14) entries.push({ i, v: 1 }); });
    entries.sort((a, b) => a.v - b.v);
    const flushRun = (run) => {
      if (run.length >= 3) { const idxs = run.map((e) => e.i); for (let len = 3; len <= run.length; len++) for (let st = 0; st + len <= run.length; st++) melds.push(idxs.slice(st, st + len)); }
    };
    let run = [entries[0]];
    for (let k = 1; k < entries.length; k++) {
      if (entries[k].v === entries[k - 1].v + 1 && entries[k].i !== entries[k - 1].i) run.push(entries[k]);
      else { flushRun(run); run = [entries[k]]; }
    }
    flushRun(run);
  });
  const masks = melds.map((m) => m.reduce((a, i) => a | (1 << i), 0));
  const memo = {};
  const dfs = (mask) => {
    if (memo[mask] !== undefined) return memo[mask];
    let best = 0;
    for (const mm of masks) if ((mask & mm) === 0) { const c = dfs(mask | mm) + cat6_popcount(mm); if (c > best) best = c; }
    memo[mask] = best;
    return best;
  };
  return dfs(0);
}

// ---- Blackjack tournament helpers ----
function cat6_bjVal(hand) {
  let total = 0, aces = 0;
  hand.forEach((c) => { if (c.value === 14) { aces++; total += 11; } else total += Math.min(c.value, 10); });
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}
function cat6_bjRoundWinner(vals) {
  const eff = vals.map((v) => (v <= 21 ? v : -1));
  const best = Math.max.apply(null, eff);
  if (best < 0) return { winners: [] };
  return { winners: eff.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) };
}
function cat6_bjNames() { return ['You', 'Bot Ace', 'Bot King']; }
function cat6_bjRender(msg) {
  const S = cat6_S;
  const handHtml = (h, hide) => h.map((c, i) => (hide && i === 1 ? '<span class="card">?</span>' : cardHtml(c))).join('');
  let html = `<p><b>Round ${S.round} / 5</b> &nbsp; ${cat6_table(S.pts, cat6_bjNames()).replace(/<\/?p>/g, ' ')}</p>`;
  if (S.hands) {
    html += `<p>You: ${handHtml(S.hands[0])} = <b>${cat6_bjVal(S.hands[0])}</b></p>`;
    html += `<p>Bot Ace: ${handHtml(S.hands[1])} = <b>${cat6_bjVal(S.hands[1])}</b></p>`;
    html += `<p>Bot King: ${handHtml(S.hands[2])} = <b>${cat6_bjVal(S.hands[2])}</b></p>`;
  }
  cat6_board(html + (S.log || ''));
  cat6_result((msg || '') + `<p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_bjDealRound() {
  const S = cat6_S;
  S.round++;
  const deck = newDeck();
  S.deck = deck;
  S.hands = [[deck.pop(), deck.pop()], [deck.pop(), deck.pop()], [deck.pop(), deck.pop()]];
  S.phase = 'play';
  if (cat6_bjVal(S.hands[0]) === 21) { cat6_bjStand(); return; }
  cat6_bjRender(`<p>Round ${S.round} — Hit or Stand.</p>`);
}
function cat6_bjHit() {
  const S = cat6_S;
  if (S.phase !== 'play') return;
  S.hands[0].push(S.deck.pop());
  const v = cat6_bjVal(S.hands[0]);
  if (v > 21) cat6_bjResolveRound();
  else if (v === 21) cat6_bjStand();
  else cat6_bjRender('<p>Hit or Stand.</p>');
}
function cat6_bjStand() {
  const S = cat6_S;
  if (S.phase !== 'play') return;
  for (let b = 1; b <= 2; b++) while (cat6_bjVal(S.hands[b]) < 17) S.hands[b].push(S.deck.pop());
  cat6_bjResolveRound();
}
function cat6_bjResolveRound() {
  const S = cat6_S;
  S.phase = 'resolved';
  const vals = S.hands.map((h) => cat6_bjVal(h));
  const w = cat6_bjRoundWinner(vals);
  cat6_award(S.pts, w.winners.map((i) => cat6_bjNames()[i]));
  const wNames = w.winners.length ? w.winners.map((i) => cat6_bjNames()[i]).join(' & ') : 'nobody (all bust)';
  S.log = `<p class="modal-note">Round ${S.round} result: You ${vals[0]} · Bot Ace ${vals[1]} · Bot King ${vals[2]} — winner: <b>${esc(wNames)}</b></p>`;
  if (S.round >= 5) {
    cat6_bjRender('');
    cat6_tourneyFinish(S.stake, S.pts, cat6_bjNames(), 'You', 5, 'Tournament over');
  } else {
    cat6_bjRender(`<p>Round ${S.round} done — tap <b>Next Round</b>.</p>`);
  }
}

// ---- Dice tournament challenges ----
const cat6_diceChallenges = [
  { name: 'Highest Total', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => r[0] + r[1]); const b = Math.max.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Closest to 7', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => Math.abs(r[0] + r[1] - 7)); const b = Math.min.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Highest Single Die', roll: () => [1 + rand(6)], total: (r) => r[0], winners: (rolls) => { const t = rolls.map((r) => r[0]); const b = Math.max.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Closest to 10', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => Math.abs(r[0] + r[1] - 10)); const b = Math.min.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Lowest Total', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => r[0] + r[1]); const b = Math.min.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
];

// ---- Ludo helpers ----
function cat6_ludoMove(pos, roll) {
  if (pos >= 20) return 20;
  return pos + roll > 20 ? pos : pos + roll;
}
function cat6_ludoDie(who) {
  if (who === 'You') return [1, 1, 2, 2, 3, 3, 4, 5, 6][rand(9)];
  return [4, 5, 5, 6, 6, 6][rand(6)];
}
function cat6_ludoRender(msg) {
  const S = cat6_S;
  const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
  const marks = { You: '🔴', 'Bot Ace': '🔵', 'Bot King': '🟢', 'Bot Queen': '🟡' };
  let cells = '';
  for (let i = 1; i <= 20; i++) {
    const here = names.filter((n) => S.pos[n] === i).map((n) => marks[n]).join('');
    cells += `<span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border:1px solid var(--hatch-widget-border,#888);margin:1px;font-size:11px;">${i}${here ? '<br>' + here : ''}</span>`;
    if (i === 10) cells += '<br>';
  }
  const posLine = names.map((n) => esc(n) + ' ' + marks[n] + ' @ ' + S.pos[n]).join(' · ');
  cat6_board(`<div>${cells}</div><p>${posLine}</p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_ludoEnd(winner) {
  const S = cat6_S;
  S.done = true;
  cat6_ludoRender('');
  if (winner === 'You') {
    const won = settle(S.stake, 5);
    cat6_result(`<p class="win">You finished first — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    cat6_result(`<p class="lose">${esc(winner)} finished first — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_ludoTurn() {
  const S = cat6_S;
  const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
  S.turn++;
  for (const name of names) {
    const roll = cat6_ludoDie(name);
    const from = S.pos[name];
    S.pos[name] = cat6_ludoMove(from, roll);
    S.log += `<p class="modal-note">${esc(name)} rolled ${roll}: ${from} → ${S.pos[name]}${S.pos[name] === 20 ? ' — FINISH!' : (S.pos[name] === from ? ' (needs exact roll)' : '')}</p>`;
    if (S.pos[name] === 20) { cat6_ludoEnd(name); return; }
  }
  if (S.turn >= 40) {
    let bestP = -1;
    names.forEach((n) => { if (S.pos[n] > bestP) bestP = S.pos[n]; });
    const leaders = names.filter((n) => S.pos[n] === bestP);
    cat6_ludoEnd(leaders.length === 1 ? leaders[0] : (leaders.find((n) => n !== 'You') || leaders[0]));
    return;
  }
  cat6_ludoRender('Tap 🎲 Roll Die for the next turn.');
}

// ---- Chess engine: full legal moves, castling, en passant, promotion, mate/stalemate ----
const cat6_chessVal = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const cat6_chessPST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
function cat6_chessStart() {
  const b = new Array(64).fill(null);
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    b[c] = { t: back[c], c: 'b' }; b[8 + c] = { t: 'p', c: 'b' };
    b[48 + c] = { t: 'p', c: 'w' }; b[56 + c] = { t: back[c], c: 'w' };
  }
  return { b, t: 'w', c: { K: true, Q: true, k: true, q: true }, ep: -1 };
}
function cat6_chessClone(st) { return { b: st.b.slice(), t: st.t, c: { K: st.c.K, Q: st.c.Q, k: st.c.k, q: st.c.q }, ep: st.ep }; }
function cat6_chessAttacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const at = (rr, cc, t) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] && b[rr * 8 + cc].t === t && b[rr * 8 + cc].c === by;
  if (by === 'w') { if (at(r + 1, c - 1, 'p') || at(r + 1, c + 1, 'p')) return true; }
  else if (at(r - 1, c - 1, 'p') || at(r - 1, c + 1, 'p')) return true;
  const kn = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const d of kn) if (at(r + d[0], c + d[1], 'n')) return true;
  const kg = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  for (const d of kg) if (at(r + d[0], c + d[1], 'k')) return true;
  const slide = (dirs, types) => {
    for (const d of dirs) {
      let rr = r + d[0], cc = c + d[1];
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const p = b[rr * 8 + cc];
        if (p) { if (p.c === by && types.indexOf(p.t) >= 0) return true; break; }
        rr += d[0]; cc += d[1];
      }
    }
    return false;
  };
  if (slide([[-1, 0], [1, 0], [0, -1], [0, 1]], ['r', 'q'])) return true;
  if (slide([[-1, -1], [-1, 1], [1, -1], [1, 1]], ['b', 'q'])) return true;
  return false;
}
function cat6_chessPseudo(st, color) {
  const b = st.b, moves = [];
  const enemy = color === 'w' ? 'b' : 'w';
  const push = (from, to, extra) => moves.push(Object.assign({ from, to }, extra || {}));
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || p.c !== color) continue;
    const r = i >> 3, c = i & 7;
    if (p.t === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;
      const one = i + dir * 8;
      if (one >= 0 && one < 64 && !b[one]) {
        push(i, one, (one >> 3) === promoRow ? { promo: true } : {});
        const two = i + dir * 16;
        if (r === startRow && !b[two]) push(i, two);
      }
      for (const dc of [-1, 1]) {
        const nc = c + dc, t = i + dir * 8 + dc;
        if (nc < 0 || nc > 7 || t < 0 || t >= 64) continue;
        if (b[t] && b[t].c === enemy) push(i, t, ((t >> 3) === promoRow ? { promo: true } : {}));
        else if (t === st.ep) push(i, t, { ep: true });
      }
    } else if (p.t === 'n' || p.t === 'k') {
      const offs = p.t === 'n' ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]] : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
      for (const d of offs) {
        const rr = r + d[0], cc = c + d[1];
        if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const t = rr * 8 + cc;
        if (!b[t] || b[t].c === enemy) push(i, t);
      }
      if (p.t === 'k') {
        const home = color === 'w' ? 60 : 4;
        if (i === home && !cat6_chessAttacked(b, home, enemy)) {
          if (color === 'w' && st.c.K && !b[61] && !b[62] && b[63] && b[63].t === 'r' && !cat6_chessAttacked(b, 61, enemy) && !cat6_chessAttacked(b, 62, enemy)) push(i, 62, { castle: 'K' });
          if (color === 'w' && st.c.Q && !b[59] && !b[58] && !b[57] && b[56] && b[56].t === 'r' && !cat6_chessAttacked(b, 59, enemy) && !cat6_chessAttacked(b, 58, enemy)) push(i, 58, { castle: 'Q' });
          if (color === 'b' && st.c.k && !b[5] && !b[6] && b[7] && b[7].t === 'r' && !cat6_chessAttacked(b, 5, enemy) && !cat6_chessAttacked(b, 6, enemy)) push(i, 6, { castle: 'K' });
          if (color === 'b' && st.c.q && !b[3] && !b[2] && !b[1] && b[0] && b[0].t === 'r' && !cat6_chessAttacked(b, 3, enemy) && !cat6_chessAttacked(b, 2, enemy)) push(i, 2, { castle: 'Q' });
        }
      }
    } else {
      const dirs = p.t === 'b' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : p.t === 'r' ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const d of dirs) {
        let rr = r + d[0], cc = c + d[1];
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const t = rr * 8 + cc;
          if (!b[t]) push(i, t);
          else { if (b[t].c === enemy) push(i, t); break; }
          rr += d[0]; cc += d[1];
        }
      }
    }
  }
  return moves;
}
function cat6_chessKingSq(b, color) { for (let i = 0; i < 64; i++) if (b[i] && b[i].t === 'k' && b[i].c === color) return i; return -1; }
function cat6_chessInCheck(st, color) { const k = cat6_chessKingSq(st.b, color); return k >= 0 && cat6_chessAttacked(st.b, k, color === 'w' ? 'b' : 'w'); }
function cat6_chessLegalMoves(st, color) {
  return cat6_chessPseudo(st, color).filter((m) => {
    const ns = cat6_chessApply(st, m);
    return !cat6_chessInCheck(ns, color);
  });
}
function cat6_chessApply(st, m) {
  const ns = cat6_chessClone(st);
  const piece = ns.b[m.from];
  ns.b[m.from] = null;
  if (m.ep) ns.b[m.to + (piece.c === 'w' ? 8 : -8)] = null;
  ns.b[m.to] = m.promo ? { t: 'q', c: piece.c } : piece;
  if (m.castle === 'K') { ns.b[m.from + 1] = ns.b[m.from + 3]; ns.b[m.from + 3] = null; }
  if (m.castle === 'Q') { ns.b[m.from - 1] = ns.b[m.from - 4]; ns.b[m.from - 4] = null; }
  if (piece.t === 'k') { if (piece.c === 'w') { ns.c.K = false; ns.c.Q = false; } else { ns.c.k = false; ns.c.q = false; } }
  if (piece.t === 'r') {
    if (m.from === 63) ns.c.K = false; if (m.from === 56) ns.c.Q = false;
    if (m.from === 7) ns.c.k = false; if (m.from === 0) ns.c.q = false;
  }
  if (m.to === 63) ns.c.K = false; if (m.to === 56) ns.c.Q = false;
  if (m.to === 7) ns.c.k = false; if (m.to === 0) ns.c.q = false;
  ns.ep = (piece.t === 'p' && Math.abs(m.to - m.from) === 16) ? (m.from + m.to) / 2 : -1;
  ns.t = st.t === 'w' ? 'b' : 'w';
  return ns;
}
function cat6_chessFindMove(st, from, to) {
  const ms = cat6_chessLegalMoves(st, st.t);
  for (const m of ms) if (m.from === from && m.to === to) return m;
  return null;
}
function cat6_chessEval(b) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const v = cat6_chessVal[p.t] + cat6_chessPST[p.t][p.c === 'w' ? i : i ^ 56];
    s += p.c === 'w' ? v : -v;
  }
  return s;
}
function cat6_chessNegamax(st, depth, alpha, beta) {
  const color = st.t === 'w' ? 1 : -1;
  if (depth === 0) return color * cat6_chessEval(st.b);
  const moves = cat6_chessLegalMoves(st, st.t);
  if (moves.length === 0) return cat6_chessInCheck(st, st.t) ? -100000 - depth : 0;
  let best = -Infinity;
  for (const m of moves) {
    const s = -cat6_chessNegamax(cat6_chessApply(st, m), depth - 1, -beta, -alpha);
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function cat6_chessAiMove(st) {
  const moves = cat6_chessLegalMoves(st, 'b');
  if (!moves.length) return null;
  let best = moves[0], bestS = -Infinity;
  for (const m of moves) {
    const s = -cat6_chessNegamax(cat6_chessApply(st, m), 1, -Infinity, Infinity);
    if (s > bestS) { bestS = s; best = m; }
  }
  return best;
}
function cat6_chessDrawMaterial(b) {
  const rest = [];
  for (let i = 0; i < 64; i++) { const p = b[i]; if (p && p.t !== 'k') rest.push(p.t); }
  if (rest.length === 0) return true;
  if (rest.length === 1 && (rest[0] === 'b' || rest[0] === 'n')) return true;
  return false;
}
const cat6_chessGlyphW = { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' };
const cat6_chessGlyphB = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
function cat6_chessRender(msg) {
  const S = cat6_S;
  const st = S.st;
  let cells = '';
  for (let i = 0; i < 64; i++) {
    const r = i >> 3, c = i & 7;
    const p = st.b[i];
    const g = p ? (p.c === 'w' ? cat6_chessGlyphW[p.t] : cat6_chessGlyphB[p.t]) : '';
    const light = (r + c) % 2 === 0;
    const sel = S.sel === i;
    const dest = S.legal.some((m) => m.to === i);
    const bg = sel ? '#e8b64c' : dest ? '#9ec98a' : light ? '#f0d9b5' : '#b58863';
    cells += `<button data-cell="${i}" style="width:34px;height:34px;padding:0;font-size:22px;line-height:34px;text-align:center;background:${bg};border:none;cursor:pointer;color:#222;">${g}</button>`;
  }
  const turn = st.t === 'w' ? 'White (you) to move' : 'Black (AI) to move';
  cat6_board(`<div style="display:grid;grid-template-columns:repeat(8,34px);width:272px;margin:4px auto;">${cells}</div><p>${turn} · Move ${Math.floor(S.plies / 2) + 1}</p>`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_chessCheckEnd() {
  const S = cat6_S;
  const moves = cat6_chessLegalMoves(S.st, S.st.t);
  if (moves.length === 0) {
    if (cat6_chessInCheck(S.st, S.st.t)) return S.st.t === 'w' ? 'lose' : 'win';
    return 'draw';
  }
  if (cat6_chessDrawMaterial(S.st.b) || S.plies >= 140) return 'draw';
  return null;
}
function cat6_chessEnd(result) {
  const S = cat6_S;
  S.done = true;
  S.sel = -1; S.legal = [];
  cat6_chessRender('');
  if (result === 'win') {
    const won = settle(S.stake, 10);
    cat6_result(`<p class="win">Checkmate — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else if (result === 'lose') {
    cat6_result(`<p class="lose">Checkmate — the AI checkmated you, you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    setBalance(balance + S.stake);
    cat6_result(`<p class="lose">Draw — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_chessCell(idx) {
  const S = cat6_S;
  if (S.st.t !== 'w') return;
  const p = S.st.b[idx];
  if (S.sel >= 0) {
    const m = S.legal.find((x) => x.to === idx);
    if (m) {
      S.st = cat6_chessApply(S.st, m);
      S.plies++;
      S.sel = -1; S.legal = [];
      const end1 = cat6_chessCheckEnd();
      if (end1) { cat6_chessEnd(end1); return; }
      const ai = cat6_chessAiMove(S.st);
      if (ai) { S.st = cat6_chessApply(S.st, ai); S.plies++; }
      const end2 = cat6_chessCheckEnd();
      if (end2) { cat6_chessEnd(end2); return; }
      cat6_chessRender(cat6_chessInCheck(S.st, 'w') ? 'Check! Your move — White to play.' : 'Your move — White to play.');
      return;
    }
  }
  if (p && p.c === 'w') {
    S.sel = idx;
    S.legal = cat6_chessLegalMoves(S.st, 'w').filter((x) => x.from === idx);
    cat6_chessRender('Piece selected — tap a highlighted square to move.');
  } else {
    S.sel = -1; S.legal = [];
    cat6_chessRender('Your move — White to play.');
  }
}

// ---- Carrom helpers ----
function cat6_carromPockets(who, r) {
  if (who === 'user') return r < 0.55 ? 0 : r < 0.9 ? 1 : 2;
  return r < 0.15 ? 0 : r < 0.65 ? 1 : 2;
}
function cat6_carromRender(msg) {
  const S = cat6_S;
  const coins = '●'.repeat(S.coins) || '—';
  const queen = S.queen === 'board' ? '◎ queen on board' : S.queen === 'uPend' ? '◎ queen pocketed by YOU — cover it next strike!' : S.queen === 'bPend' ? '◎ queen pocketed by BOT — must cover!' : S.queen === 'u' ? '◎ queen covered by YOU (+1)' : '◎ queen covered by BOT (+1)';
  cat6_board(`<p>Coins left: <b>${coins}</b> (${S.coins})</p><p>${queen}</p><p>You: <b>${S.uCoins}</b> coins · Bot: <b>${S.bCoins}</b> coins · Round ${Math.min(S.round, 6)} / 6</p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_carromEnd() {
  const S = cat6_S;
  S.done = true;
  cat6_carromRender('');
  if (S.uCoins > S.bCoins) {
    const won = settle(S.stake, 5);
    cat6_result(`<p class="win">You pocketed ${S.uCoins} vs bot ${S.bCoins} — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else if (S.uCoins < S.bCoins) {
    cat6_result(`<p class="lose">Bot pocketed ${S.bCoins} vs your ${S.uCoins} — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    setBalance(balance + S.stake);
    cat6_result(`<p class="lose">Tie ${S.uCoins}–${S.bCoins} — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_carromOneStrike(who, corner) {
  const S = cat6_S;
  let n = Math.min(cat6_carromPockets(who, Math.random()), S.coins);
  const pendKey = who === 'user' ? 'uPend' : 'bPend';
  const coinsKey = who === 'user' ? 'uCoins' : 'bCoins';
  let note = '';
  if (S.queen === pendKey) {
    if (n >= 1) { S[coinsKey] += n + 1; S.queen = who === 'user' ? 'u' : 'b'; note = ` covered the queen (+1)`; }
    else { S.queen = 'board'; note = ' failed to cover — queen returns to the board'; }
  } else if (S.queen === 'board' && n >= 1 && Math.random() < 0.3) {
    S.queen = pendKey;
    S[coinsKey] += n - 1;
    note = ' pocketed the QUEEN — must cover it next strike!';
  } else {
    S[coinsKey] += n;
  }
  S.coins -= n;
  return { n, note };
}
function cat6_carromStrike(corner) {
  const S = cat6_S;
  const u = cat6_carromOneStrike('user', corner);
  S.log += `<p class="modal-note">Round ${S.round}: You struck ${esc(corner)} — pocketed ${u.n} coin(s)${esc(u.note)}</p>`;
  if (S.coins > 0 || S.queen === 'board') {
    const b = cat6_carromOneStrike('bot', corner);
    S.log += `<p class="modal-note">Round ${S.round}: Bot struck — pocketed ${b.n} coin(s)${esc(b.note)}</p>`;
  }
  S.round++;
  if (S.round > 6 || S.coins <= 0) { cat6_carromEnd(); return; }
  cat6_carromRender('Pick a pocket corner to strike.');
}

// ---- Pool helpers ----
function cat6_poolPockets(who, r) {
  if (who === 'user') return r < 0.6 ? 0 : r < 0.9 ? 1 : 2;
  return r < 0.2 ? 0 : r < 0.7 ? 1 : 2;
}
function cat6_poolResolve(uBalls, eight, pocketedEight) {
  if (pocketedEight) return uBalls === 0 ? 5 : 0;
  return 0;
}
function cat6_poolRender(msg) {
  const S = cat6_S;
  cat6_board(`<p>Your solids ●: <b>${'●'.repeat(S.uBalls) || 'all pocketed!'}</b> (${S.uBalls} left)</p><p>Bot stripes ◐: <b>${'◐'.repeat(S.bBalls) || 'all pocketed!'}</b> (${S.bBalls} left)</p><p>8-ball ⑧: <b>${S.eight === 'table' ? 'on the table' : 'pocketed'}</b>${S.uBalls === 0 ? ' — YOU are on the 8-ball!' : ''}${S.bBalls === 0 ? ' — BOT is on the 8-ball!' : ''}</p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_poolEnd(result) {
  const S = cat6_S;
  S.done = true;
  cat6_poolRender('');
  if (result === 'win') {
    const won = settle(S.stake, 5);
    cat6_result(`<p class="win">You legally pocketed the 8-ball — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else if (result === 'lose') {
    cat6_result(`<p class="lose">The 8-ball went wrong — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    setBalance(balance + S.stake);
    cat6_result(`<p class="lose">Dead heat — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_poolShot(pocket) {
  const S = cat6_S;
  S.turns++;
  if (S.uBalls === 0) {
    if (Math.random() < 0.45) { S.eight = 'pocketed'; S.log += `<p class="modal-note">You sank the 8-ball into pocket ${pocket}!</p>`; cat6_poolEnd('win'); return; }
    S.log += `<p class="modal-note">You missed the 8-ball (pocket ${pocket}).</p>`;
  } else {
    let n = Math.min(cat6_poolPockets('user', Math.random()), S.uBalls);
    if (n === 2 && Math.random() < 0.08) {
      S.eight = 'pocketed';
      S.log += `<p class="modal-note">You pocketed ${n} solids — but the 8-ball dropped early!</p>`;
      cat6_poolEnd('lose'); return;
    }
    S.uBalls -= n;
    S.log += `<p class="modal-note">You shot pocket ${pocket} — pocketed ${n} solid(s).${S.uBalls === 0 ? ' You are on the 8-ball!' : ''}</p>`;
  }
  if (!S.done) {
    if (S.bBalls === 0) {
      if (Math.random() < 0.8) { S.eight = 'pocketed'; S.log += `<p class="modal-note">Bot sank the 8-ball.</p>`; cat6_poolEnd('lose'); return; }
      S.log += `<p class="modal-note">Bot missed the 8-ball.</p>`;
    } else {
      const n = Math.min(cat6_poolPockets('bot', Math.random()), S.bBalls);
      S.bBalls -= n;
      S.log += `<p class="modal-note">Bot pocketed ${n} stripe(s).${S.bBalls === 0 ? ' Bot is on the 8-ball!' : ''}</p>`;
    }
  }
  if (S.turns >= 14) {
    const uP = 7 - S.uBalls, bP = 7 - S.bBalls;
    cat6_poolEnd(uP > bP ? 'win' : uP < bP ? 'lose' : 'push');
    return;
  }
  cat6_poolRender('Pick a pocket to shoot.');
}

// ---- Quiz helpers ----
const cat6_quizBank = [
  { q: 'What is the capital of France?', opts: ['Paris', 'Rome', 'Madrid', 'Berlin'], a: 0 },
  { q: 'What is the capital of Japan?', opts: ['Seoul', 'Tokyo', 'Beijing', 'Bangkok'], a: 1 },
  { q: 'What is 15 + 27?', opts: ['41', '39', '42', '45'], a: 2 },
  { q: 'What is the chemical formula of water?', opts: ['CO2', 'O2', 'H2O', 'NaCl'], a: 2 },
  { q: 'Which is the largest desert in the world?', opts: ['Gobi', 'Sahara', 'Kalahari', 'Mojave'], a: 1 },
  { q: 'How many players does a cricket team field at a time?', opts: ['10', '12', '11', '9'], a: 2 },
  { q: 'Who painted the Mona Lisa?', opts: ['Van Gogh', 'Picasso', 'Leonardo da Vinci', 'Rembrandt'], a: 2 },
  { q: 'At sea level, water boils at?', opts: ['90°C', '80°C', '110°C', '100°C'], a: 3 },
  { q: 'What is the smallest prime number?', opts: ['1', '2', '3', '0'], a: 1 },
  { q: 'Which is the fastest land animal?', opts: ['Lion', 'Horse', 'Cheetah', 'Gazelle'], a: 2 },
];
function cat6_quizScore(u, b) { return u > b ? 3 : u === b ? 1 : 0; }
function cat6_quizRender(msg) {
  const S = cat6_S;
  const cur = cat6_quizBank[S.qs[S.q]];
  const btns = cur.opts.map((o, i) => `<button class="btn choice" data-action="ans-${i}">${esc(o)}</button>`).join('');
  cat6_board(`<p><b>Question ${S.q + 1} / 5:</b> ${esc(cur.q)}</p><div class="choice-row">${btns}</div><p>You: <b>${S.u}</b> · Bot: <b>${S.b}</b></p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_quizAnswer(i) {
  const S = cat6_S;
  const cur = cat6_quizBank[S.qs[S.q]];
  const uRight = i === cur.a;
  if (uRight) S.u++;
  const bRight = Math.random() < 0.85;
  if (bRight) S.b++;
  S.log += `<p class="modal-note">Q${S.q + 1}: ${uRight ? '✅ You were right' : '❌ You were wrong (answer: ' + esc(cur.opts[cur.a]) + ')'} · Bot ${bRight ? 'was right' : 'was wrong'}.</p>`;
  S.q++;
  if (S.q >= 5) {
    S.done = true;
    cat6_board(`<p>Final score — You: <b>${S.u}</b> · Bot: <b>${S.b}</b></p>${S.log}`);
    if (S.u > S.b) {
      const won = settle(S.stake, 3);
      cat6_result(`<p class="win">You outscored the bot ${S.u}–${S.b} — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
    } else if (S.u < S.b) {
      cat6_result(`<p class="lose">Bot outscored you ${S.b}–${S.u} — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
    } else {
      setBalance(balance + S.stake);
      cat6_result(`<p class="lose">Tie ${S.u}–${S.b} — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
    }
    return;
  }
  cat6_quizRender('Pick your answer.');
}
