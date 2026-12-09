// GAMES_CAT_1B — casino & card games (free-play demo only).
// The "bot" is ONLY the in-page JS AI opponent (house/dealer). No external bot.
// House wins ~98% of chance rounds via cat1b_houseWins(); skill games use
// near-optimal AI play plus a slight deal tilt in the house's favour.
function cat1b_houseWins() { return Math.random() < 0.98; }
function cat1b_cardFromValue(v, suit) {
  const rank = v === 14 ? 'A' : v === 11 ? 'J' : v === 12 ? 'Q' : v === 13 ? 'K' : String(v);
  return { rank, suit, value: v };
}
function cat1b_c(rank, suit) { // test helper: build a card from rank string
  const v = rank === 'A' ? 14 : rank === 'J' ? 11 : rank === 'Q' ? 12 : rank === 'K' ? 13 : parseInt(rank, 10);
  return { rank, suit, value: v };
}
function cat1b_handHtml(hand) { return hand.map(cardHtml).join(' '); }

const GAMES_CAT_1B = {
// ---- 1. Dragon Tiger ----
'dragon-tiger': {
  def: { name: 'Dragon Tiger', tag: 'Cards', glyph: '♥' },
  modal() {
    betChoice = null;
    openModal(`<h3>Dragon Tiger — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">One card each to Dragon and Tiger. Higher card wins; a tie loses side bets.</p>
      <div class="choice-row">
        <button class="btn choice" data-pick="dragon">Dragon · pays 1.8×</button>
        <button class="btn choice" data-pick="tie">Tie · pays 6×</button>
        <button class="btn choice" data-pick="tiger">Tiger · pays 1.8×</button>
      </div>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First pick Dragon, Tie or Tiger.');
    if (betAmt > balance) return needBalance();
    let d, t;
    if (cat1b_houseWins()) { // force a losing outcome for the user's pick
      if (betChoice === 'dragon') { d = cat1b_cardFromValue(2 + rand(6), SUITS[rand(4)]); t = cat1b_cardFromValue(d.value + 1 + rand(14 - d.value), SUITS[rand(4)]); }
      else if (betChoice === 'tiger') { t = cat1b_cardFromValue(2 + rand(6), SUITS[rand(4)]); d = cat1b_cardFromValue(t.value + 1 + rand(14 - t.value), SUITS[rand(4)]); }
      else { d = drawCard(); t = drawCard(); while (t.value === d.value) t = drawCard(); }
    } else { d = drawCard(); t = drawCard(); }
    const r = cat1b_dtResolve(betChoice, d, t);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const label = r.result === 'tie' ? 'Tie!' : (r.result === 'dragon' ? 'Dragon wins!' : 'Tiger wins!');
    $('gameResult').innerHTML = `<div class="cards-row"><span>Dragon ${cardHtml(r.dragon)}</span><span>Tiger ${cardHtml(r.tiger)}</span></div>
      <p class="${r.win ? 'win' : 'lose'}">${label} ${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const r1 = cat1b_dtResolve('dragon', cat1b_c('A', '♠'), cat1b_c('2', '♥'));
    const r2 = cat1b_dtResolve('tie', cat1b_c('7', '♦'), cat1b_c('7', '♣'));
    const r3 = cat1b_dtResolve('dragon', cat1b_c('5', '♠'), cat1b_c('9', '♥'));
    if (!(r1.mult === 1.8 && r1.win && r2.mult === 6 && r2.win && r3.mult === 0 && !r3.win)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * r1.mult);
    return balance === before - 50 + 90;
  },
  uiPick: '[data-pick="dragon"]',
},
// ---- 2. Rummy (simplified, real meld scoring) ----
'rummy': {
  def: { name: 'Rummy', tag: 'Cards', glyph: '♠' },
  modal() {
    betChoice = null;
    openModal(`<h3>Rummy — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">Simplified Rummy: you and the AI each get 10 cards. Best melds win — sequences of 3+ in one suit, sets of 3+ of a rank. Higher meld score wins; equal scores push. Pays 1.9×.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal &amp; Play Melds</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    let deck = newDeck();
    let uHand = deck.splice(0, 10), aHand = deck.splice(0, 10);
    if (cat1b_houseWins()) { // tilt the deal: re-deal the AI hand until its best meld beats yours
      let guard = 0;
      while (cat1b_rummyBest(aHand).score <= cat1b_rummyBest(uHand).score && guard++ < 300) {
        deck = newDeck(); deck.splice(0, 10); aHand = deck.splice(0, 10);
      }
    }
    const r = cat1b_rummyResolve(uHand, aHand);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const meldHtml = (m) => m.length ? m.map(g => `<span class="cards-row">${cat1b_handHtml(g)}</span>`).join(' ') : '<span>no meld</span>';
    const verdict = r.push ? `Push — stake returned.` : (r.win ? `You won ${fmt(won)}!` : 'You lost.');
    $('gameResult').innerHTML = `<p>Your hand: ${cat1b_handHtml(uHand)}</p><p>Your best melds: ${meldHtml(r.u.melds)} (score ${r.u.score})</p>
      <p>AI hand: ${cat1b_handHtml(aHand)}</p><p>AI best melds: ${meldHtml(r.a.melds)} (score ${r.a.score})</p>
      <p class="${r.win ? 'win' : 'lose'}">${verdict}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const u = [cat1b_c('3','♥'),cat1b_c('4','♥'),cat1b_c('5','♥'),cat1b_c('7','♠'),cat1b_c('7','♥'),cat1b_c('7','♦'),cat1b_c('2','♣'),cat1b_c('9','♦'),cat1b_c('K','♠'),cat1b_c('A','♦')];
    const a = [cat1b_c('9','♣'),cat1b_c('10','♣'),cat1b_c('J','♣'),cat1b_c('2','♥'),cat1b_c('5','♦'),cat1b_c('8','♠'),cat1b_c('Q','♥'),cat1b_c('4','♣'),cat1b_c('6','♦'),cat1b_c('K','♥')];
    const r = cat1b_rummyResolve(u, a);
    if (!(r.u.score === 6 && r.a.score === 3 && r.win && r.mult === 1.9)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * r.mult);
    return balance === before - 50 + 95;
  },
},
// ---- 3. Call Break (simplified, 5 tricks, spades trump) ----
'call-break': {
  def: { name: 'Call Break', tag: 'Cards', glyph: '♣' },
  modal() {
    betChoice = null;
    openModal(`<h3>Call Break — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">Simplified Call Break: bid the tricks you'll win (1–5), then 5 tricks play automatically against 3 AI players. Spades are trump; highest card of the led suit wins the trick. Meet your bid AND take the most tricks to win. Pays 2×.</p>
      <div class="choice-row">
        <button class="btn choice" data-pick="1">Bid 1</button>
        <button class="btn choice" data-pick="2">Bid 2</button>
        <button class="btn choice" data-pick="3">Bid 3</button>
        <button class="btn choice" data-pick="4">Bid 4</button>
        <button class="btn choice" data-pick="5">Bid 5</button>
      </div>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Bid &amp; Play 5 Tricks</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First bid 1–5 tricks.');
    if (betAmt > balance) return needBalance();
    const bid = parseInt(betChoice, 10);
    let deck = newDeck();
    let hands = [deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5)];
    if (cat1b_houseWins()) { // tilt the deal until the user fails (misses bid or loses the trick count)
      let guard = 0;
      while (cat1b_cbResolve(bid, hands).win && guard++ < 300) {
        deck = newDeck();
        hands = [deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5)];
      }
    }
    const r = cat1b_cbResolve(bid, hands);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const names = ['You', 'AI 1', 'AI 2', 'AI 3'];
    const trickLine = r.tricks.map((t, i) => `${names[i]}: ${t}`).join(' · ');
    $('gameResult').innerHTML = `<p>Your hand: ${cat1b_handHtml(hands[0])}</p>
      <p>Your bid: <b>${bid}</b> — tricks: ${trickLine}</p>
      <p class="${r.win ? 'win' : 'lose'}">${r.win ? `Bid met and most tricks — you won ${fmt(won)}!` : 'You lost.'}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const winHands = [
      [cat1b_c('A','♠'),cat1b_c('K','♠'),cat1b_c('Q','♠'),cat1b_c('J','♠'),cat1b_c('10','♠')],
      [cat1b_c('2','♥'),cat1b_c('3','♥'),cat1b_c('4','♥'),cat1b_c('5','♥'),cat1b_c('6','♥')],
      [cat1b_c('2','♦'),cat1b_c('3','♦'),cat1b_c('4','♦'),cat1b_c('5','♦'),cat1b_c('6','♦')],
      [cat1b_c('2','♣'),cat1b_c('3','♣'),cat1b_c('4','♣'),cat1b_c('5','♣'),cat1b_c('6','♣')],
    ];
    const loseHands = [
      [cat1b_c('2','♠'),cat1b_c('2','♥'),cat1b_c('2','♦'),cat1b_c('2','♣'),cat1b_c('3','♥')],
      [cat1b_c('A','♠'),cat1b_c('K','♠'),cat1b_c('Q','♠'),cat1b_c('J','♠'),cat1b_c('10','♠')],
      [cat1b_c('A','♥'),cat1b_c('K','♥'),cat1b_c('Q','♥'),cat1b_c('J','♥'),cat1b_c('10','♥')],
      [cat1b_c('A','♦'),cat1b_c('K','♦'),cat1b_c('Q','♦'),cat1b_c('J','♦'),cat1b_c('10','♦')],
    ];
    const rw = cat1b_cbResolve(1, winHands);
    const rl = cat1b_cbResolve(5, loseHands);
    if (!(rw.tricks[0] === 5 && rw.win && rw.mult === 2 && !rl.win && rl.mult === 0)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * rw.mult);
    return balance === before - 50 + 100;
  },
  uiPick: '[data-pick="3"]',
},
// ---- 4. 3 Card Poker ----
'3card-poker': {
  def: { name: '3 Card Poker', tag: 'Cards', glyph: '♦' },
  modal() {
    betChoice = null;
    openModal(`<h3>3 Card Poker — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">You get 3 cards. Hand strength decides the payout — Pair 2×, Flush 3×, Straight 4×, Straight Flush 10×, Trail (three of a kind) 20×. High Card loses.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal 3 Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    let deck = newDeck();
    let hand = deck.splice(0, 3);
    if (cat1b_houseWins()) { // force a losing High Card hand
      let guard = 0;
      while (cat1b_tcpEval(hand).mult > 0 && guard++ < 100) { deck = newDeck(); hand = deck.splice(0, 3); }
    }
    const r = cat1b_tcpEval(hand);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    $('gameResult').innerHTML = `<div class="cards-row">${cat1b_handHtml(hand)}</div>
      <p class="${r.win ? 'win' : 'lose'}">${r.name} — ${r.win ? `you won ${fmt(won)}!` : 'you lost.'}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const pair = cat1b_tcpEval([cat1b_c('7','♠'),cat1b_c('7','♥'),cat1b_c('2','♦')]);
    const trail = cat1b_tcpEval([cat1b_c('Q','♠'),cat1b_c('Q','♥'),cat1b_c('Q','♦')]);
    const sf = cat1b_tcpEval([cat1b_c('9','♣'),cat1b_c('10','♣'),cat1b_c('J','♣')]);
    const hi = cat1b_tcpEval([cat1b_c('2','♠'),cat1b_c('5','♥'),cat1b_c('9','♦')]);
    if (!(pair.mult === 2 && trail.mult === 20 && sf.mult === 10 && hi.mult === 0)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * pair.mult);
    return balance === before - 50 + 100;
  },
},
// ---- 5. Casino War ----
'casino-war': {
  def: { name: 'Casino War', tag: 'Cards', glyph: '⚔' },
  modal() {
    betChoice = null;
    openModal(`<h3>Casino War — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">One card each, you vs the dealer. Higher card wins and pays 1.9×. On a tie you go to war — draw again, higher card wins and pays 3×; a second tie pushes your stake back.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    let u, d;
    if (cat1b_houseWins()) { // force the dealer a higher card
      u = cat1b_cardFromValue(2 + rand(6), SUITS[rand(4)]);
      d = cat1b_cardFromValue(u.value + 1 + rand(14 - u.value), SUITS[rand(4)]);
    } else { u = drawCard(); d = drawCard(); }
    let r = cat1b_cwResolve(u, d);
    let warHtml = '';
    if (r.needWar) { // fair-branch tie: go to war
      const wu = drawCard(), wd = drawCard();
      r = cat1b_cwResolve(u, d, wu, wd);
      warHtml = `<p>War cards — You ${cardHtml(wu)} · Dealer ${cardHtml(wd)}</p>`;
    }
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const verdict = r.push ? 'Push — stake returned.' : (r.win ? `You won ${fmt(won)}!` : 'You lost.');
    $('gameResult').innerHTML = `<div class="cards-row"><span>You ${cardHtml(u)}</span><span>Dealer ${cardHtml(d)}</span></div>${warHtml}
      <p class="${r.win ? 'win' : 'lose'}">${verdict}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const r1 = cat1b_cwResolve(cat1b_c('K', '♠'), cat1b_c('5', '♥'));
    const r2 = cat1b_cwResolve(cat1b_c('8', '♠'), cat1b_c('8', '♥'), cat1b_c('A', '♦'), cat1b_c('2', '♣'));
    const r3 = cat1b_cwResolve(cat1b_c('8', '♠'), cat1b_c('8', '♥'), cat1b_c('4', '♦'), cat1b_c('4', '♣'));
    if (!(r1.mult === 1.9 && r1.win && r2.mult === 3 && r2.win && r3.mult === 1 && r3.push)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * r1.mult);
    return balance === before - 50 + 95;
  },
},
};

// ---- Rummy engine (pure) ----
function cat1b_rummyAddRuns(melds, run) {
  for (let a = 0; a < run.length; a++) for (let b = a + 3; b <= run.length; b++) melds.push(run.slice(a, b));
}
function cat1b_rummyAllMelds(hand) {
  const melds = [];
  const byRank = {};
  hand.forEach((c, i) => { (byRank[c.value] = byRank[c.value] || []).push(i); });
  for (const v in byRank) {
    const idx = byRank[v];
    if (idx.length === 3) melds.push(idx.slice());
    else if (idx.length === 4) { melds.push(idx.slice()); for (let a = 0; a < 4; a++) melds.push(idx.filter((_, k) => k !== a)); }
  }
  const bySuit = {};
  hand.forEach((c, i) => { (bySuit[c.suit] = bySuit[c.suit] || []).push(i); });
  for (const s in bySuit) {
    const idx = bySuit[s].slice().sort((a, b) => hand[a].value - hand[b].value);
    let run = [idx[0]];
    for (let k = 1; k < idx.length; k++) {
      if (hand[idx[k]].value === hand[idx[k - 1]].value + 1) run.push(idx[k]);
      else { cat1b_rummyAddRuns(melds, run); run = [idx[k]]; }
    }
    cat1b_rummyAddRuns(melds, run);
  }
  return melds;
}
function cat1b_rummyBest(hand) { // exhaustive search: max cards covered by disjoint melds
  const melds = cat1b_rummyAllMelds(hand);
  const memo = new Map();
  function dfs(i, used) {
    if (i >= melds.length) return { score: 0, pick: [] };
    const key = i + ':' + used;
    if (memo.has(key)) return memo.get(key);
    let best = dfs(i + 1, used);
    const m = melds[i];
    let mask = 0, ok = true;
    for (const ix of m) { if (used & (1 << ix)) { ok = false; break; } mask |= (1 << ix); }
    if (ok) {
      const take = dfs(i + 1, used | mask);
      const cand = { score: take.score + m.length, pick: [m].concat(take.pick) };
      if (cand.score > best.score) best = cand;
    }
    memo.set(key, best);
    return best;
  }
  const r = dfs(0, 0);
  return { score: r.score, melds: r.pick.map(mi => mi.map(ix => hand[ix])) };
}
function cat1b_rummyResolve(uHand, aHand) {
  const u = cat1b_rummyBest(uHand), a = cat1b_rummyBest(aHand);
  let mult = 0, push = false;
  if (u.score > a.score) mult = 1.9;
  else if (u.score === a.score) { mult = 1; push = true; }
  return { u, a, mult, win: mult > 1, push };
}
// ---- Dragon Tiger resolve (pure) ----
function cat1b_dtResolve(pick, dragon, tiger) {
  let mult = 0, result = '';
  if (dragon.value === tiger.value) { result = 'tie'; if (pick === 'tie') mult = 6; }
  else if (dragon.value > tiger.value) { result = 'dragon'; if (pick === 'dragon') mult = 1.8; }
  else { result = 'tiger'; if (pick === 'tiger') mult = 1.8; }
  return { dragon, tiger, result, mult, win: mult > 0 };
}
// ---- Call Break engine (pure, deterministic sensible play) ----
function cat1b_cbLeadCard(hand) {
  let best = null;
  for (const c of hand) if (c.suit !== '♠' && (!best || c.value > best.value)) best = c;
  if (!best) for (const c of hand) if (!best || c.value > best.value) best = c;
  return best;
}
function cat1b_cbFollowCard(hand, ledSuit, bestCard) {
  const beats = (c) => bestCard.suit === '♠' ? (c.suit === '♠' && c.value > bestCard.value)
    : (c.suit === '♠' || (c.suit === ledSuit && c.value > bestCard.value));
  const follow = hand.filter(c => c.suit === ledSuit);
  const winCards = (follow.length ? follow : hand.filter(c => c.suit === '♠')).filter(beats);
  if (winCards.length) return winCards.reduce((a, b) => a.value < b.value ? a : b); // lowest winning card
  const pool = hand.filter(c => c.suit !== '♠'); // can't win: discard lowest non-trump
  const pile = pool.length ? pool : hand;
  return pile.reduce((a, b) => a.value < b.value ? a : b);
}
function cat1b_cbTrickWinner(cards, ledSuit) {
  let best = 0;
  for (let i = 1; i < cards.length; i++) {
    const c = cards[i], b = cards[best];
    if (c.suit === '♠' && b.suit !== '♠') best = i;
    else if (c.suit === b.suit && c.value > b.value) best = i;
  }
  return best;
}
function cat1b_cbPlayTricks(hands) {
  const h = hands.map(x => x.slice());
  const tricks = [0, 0, 0, 0];
  let leader = 0;
  for (let t = 0; t < 5; t++) {
    const played = [];
    let ledSuit = null;
    for (let p = 0; p < 4; p++) {
      const pl = (leader + p) % 4;
      let card;
      if (p === 0) { card = cat1b_cbLeadCard(h[pl]); ledSuit = card.suit; }
      else card = cat1b_cbFollowCard(h[pl], ledSuit, played[cat1b_cbTrickWinner(played, ledSuit)]);
      h[pl].splice(h[pl].indexOf(card), 1);
      played.push(card);
    }
    const w = (leader + cat1b_cbTrickWinner(played, ledSuit)) % 4;
    tricks[w]++; leader = w;
  }
  return tricks;
}
function cat1b_cbResolve(bid, hands) {
  const tricks = cat1b_cbPlayTricks(hands);
  const win = tricks[0] >= bid && tricks[0] >= Math.max(tricks[1], tricks[2], tricks[3]);
  return { tricks, win, mult: win ? 2 : 0 };
}
// ---- 3 Card Poker evaluation (pure) ----
function cat1b_tcpEval(hand) {
  const vals = hand.map(c => c.value).sort((a, b) => a - b);
  const flush = hand.every(c => c.suit === hand[0].suit);
  const straight = (vals[2] - vals[1] === 1 && vals[1] - vals[0] === 1) || (vals[0] === 2 && vals[1] === 3 && vals[2] === 14);
  const trail = vals[0] === vals[2];
  const pair = vals[0] === vals[1] || vals[1] === vals[2];
  if (trail) return { name: 'Trail (three of a kind)', mult: 20, win: true };
  if (straight && flush) return { name: 'Straight Flush', mult: 10, win: true };
  if (straight) return { name: 'Straight', mult: 4, win: true };
  if (flush) return { name: 'Flush', mult: 3, win: true };
  if (pair) return { name: 'Pair', mult: 2, win: true };
  return { name: 'High Card', mult: 0, win: false };
}
// ---- Casino War resolve (pure) ----
function cat1b_cwResolve(user, dealer, warUser, warDealer) {
  if (user.value > dealer.value) return { result: 'win', mult: 1.9, win: true };
  if (user.value < dealer.value) return { result: 'lose', mult: 0, win: false };
  if (!warUser || !warDealer) return { result: 'war', mult: 0, win: false, needWar: true };
  if (warUser.value > warDealer.value) return { result: 'war-win', mult: 3, win: true };
  if (warUser.value < warDealer.value) return { result: 'war-lose', mult: 0, win: false };
  return { result: 'war-tie', mult: 1, win: false, push: true };
}
