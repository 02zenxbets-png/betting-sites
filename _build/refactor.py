#!/usr/bin/env python3
"""Refactor each betting site's app.js to use the shared games70.js library.
Keeps the sports/betting core untouched; replaces the old 12 casino games with
the generic GAMES70 dispatcher + generic self-test. Run from anywhere.
"""
import json, os, re, shutil

BASE = "/home/hatch/workspace/betting-sites"
BUILD = os.path.join(BASE, "_build")
with open(os.path.join(BUILD, "distribution.json")) as f:
    DIST = json.load(f)

SITES = [
    ("01-royal-gold", "Royal Gold"),
    ("02-neon-nights", "Neon Nights"),
    ("03-emerald-club", "Emerald Club"),
    ("04-crimson-bet", "Crimson Bet"),
    ("05-ocean-blue", "Ocean Blue"),
    ("06-sunset-orange", "Sunset Orange"),
    ("07-midnight-violet", "Midnight Violet"),
    ("08-classic-green", "Classic Green"),
    ("09-silver-screen", "Silver Screen"),
    ("10-turbo-red", "Turbo Red"),
]

def find(lines, marker, start=0):
    for i in range(start, len(lines)):
        if marker in lines[i]:
            return i
    raise ValueError("marker not found: " + marker)

def find_end_brace(lines, start):
    # find the line that is exactly "};" or "}" closing a block started at `start`
    depth = 0
    for i in range(start, len(lines)):
        depth += lines[i].count("{") - lines[i].count("}")
        if depth == 0 and i > start:
            return i
    raise ValueError("unbalanced braces from line " + str(start))

NEW_RENDER_OPEN = """// ---- casino grid + open game -----------------------------------------------
// Games live in games70.js (GAMES70). This file only dispatches to them.
function renderCasino() {
  $('casinoGrid').innerHTML = SITE.games.map((g) => {
    const d = GAMES70[g].def;
    return `<div class="casino-tile" data-game="${g}">
      <span class="tile-glyph">${d.glyph}</span>
      <span class="tile-name">${d.name}</span>
      <span class="tile-tag">${d.tag} · Playable demo</span>
    </div>`;
  }).join('');
  document.querySelectorAll('.casino-tile').forEach((el) =>
    el.addEventListener('click', () => openGame(el.dataset.game)));
}
function openGame(key) {
  currentGame = key;
  GAMES70[key].modal();
}
"""

NEW_MODAL_HANDLER = """$('modalBody').addEventListener('click', (e) => {
  const amt = e.target.closest('[data-amt]');
  if (amt) {
    betAmt = parseInt(amt.dataset.amt, 10);
    document.querySelectorAll('[data-amt]').forEach((b) => b.classList.toggle('sel', parseInt(b.dataset.amt, 10) === betAmt));
    return;
  }
  const act = e.target.closest('[data-action]');
  if (act) {
    if (currentGame && GAMES70[currentGame].action) GAMES70[currentGame].action(act.dataset.action);
    return;
  }
  const pick = e.target.closest('[data-pick]');
  if (pick) {
    betChoice = pick.dataset.pick;
    document.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('sel', b === pick));
    return;
  }
  const num = e.target.closest('[data-num]');
  if (num) {
    betChoice = parseInt(num.dataset.num, 10);
    document.querySelectorAll('[data-num]').forEach((b) => b.classList.toggle('sel', b === num));
    document.querySelectorAll('[data-pick]').forEach((b) => b.classList.remove('sel'));
    return;
  }
  const cell = e.target.closest('[data-cell]');
  if (cell) {
    if (currentGame && GAMES70[currentGame].action) GAMES70[currentGame].action('cell', +cell.dataset.cell);
    return;
  }
  if (e.target.id === 'playBtn') {
    if (currentGame && GAMES70[currentGame].play) GAMES70[currentGame].play();
    return;
  }
});
"""

NEW_UIPLAY = """async function uiPlaythrough() {
  const lines = [];
  const ok = (name, cond) => lines.push((cond ? 'PASS' : 'FAIL') + ' UI ' + name);
  for (const g of SITE.games) {
    setBalance(1500);
    const before = balance;
    try {
      betAmt = 50;
      openGame(g);
      if ($('gameModal').hidden) throw new Error('modal did not open');
      let resultText = '';
      const game = GAMES70[g];
      if (game.ui) {
        resultText = await game.ui();
      } else {
        if (game.uiPick) clickEl(game.uiPick);
        clickEl('#playBtn');
        // Some games resolve after a short animation (wheel spin, etc.) — wait for the result.
        for (let i = 0; i < 50 && !(($('gameResult') || {}).textContent || '').trim(); i++) await sleep(100);
        resultText = ($('gameResult') || {}).textContent || '';
      }
      const rendered = resultText.trim().length > 10;
      ok(g + ' plays via UI + result renders + balance consistent',
        rendered && uiBalanceOk(before, resultText));
      if (!rendered) lines.push('  -> result was: ' + JSON.stringify(resultText));
      if (rendered && !uiBalanceOk(before, resultText)) lines.push('  -> balance ' + before + ' -> ' + balance + ' for: ' + JSON.stringify(resultText.slice(0, 120)));
    } catch (err) {
      ok(g + ' plays via UI (exception: ' + err.message + ')', false);
    }
    closeModal();
    setBalance(1500);
  }
  return lines;
}
"""

NEW_ENGINE_LOOP = """    // game engines: each assigned game resolves and the balance math is exact
    for (const g of SITE.games) {
      const before = balance;
      let played = false, exact = false;
      try {
        const r = GAMES70[g].test();
        played = true;
        exact = r === true;
      } catch (err) {
        lines.push('  -> ' + g + ' test threw: ' + err.message);
      }
      ok('game ' + g + ' resolves + balance exact', played && exact);
      setBalance(1500); // reset between games for determinism
    }
"""

def refactor_site(folder, name):
    path = os.path.join(BASE, folder, "app.js")
    with open(path) as f:
        src = f.read()
    lines = src.split("\n")
    out = []

    # --- 1. header + SITE (lines 1..14) : keep header, rewrite SITE games
    i_site = find(lines, "const SITE = {")
    i_site_end = find_end_brace(lines, i_site)
    out.extend(lines[:i_site])
    games = DIST["assign"][folder]
    out.append("const SITE = {")
    out.append(f"  name: '{name}',          // shown in the header wordmark + <title>")
    out.append("  tagline: 'Free-Play Sports & Casino Demo',")
    out.append("  // 7 games for THIS site (mixed across categories; each game appears on exactly one site).")
    out.append("  games: [" + ", ".join("'%s'" % g for g in games) + "],")
    out.append("};")

    # --- 2. skip GAME_DEFS (up to the helpers comment); keep helpers..bet system
    i_helpers = find(lines, "// ---- helpers", i_site_end)
    i_engines = find(lines, "// ---- casino game engines", i_helpers)
    out.extend(lines[i_helpers:i_engines])

    # --- 3. keep SUITS/RANKS/drawCard/cardHtml + newDeck; drop old resolves
    i_suits = find(lines, "const SUITS =", i_engines)
    i_lucky7 = find(lines, "function lucky7Resolve", i_suits)
    i_newdeck = find(lines, "function newDeck", i_lucky7)
    i_newdeck_end = find_end_brace(lines, i_newdeck)
    i_ui_comment = find(lines, "// ---- casino game UI (modals)", i_newdeck_end)
    out.extend(lines[i_suits:i_lucky7])          # SUITS, RANKS, drawCard, cardHtml
    out.extend(lines[i_newdeck:i_newdeck_end + 1])  # newDeck
    out.append("")  # blank

    # --- 4. modal plumbing (betAmt..settle), plus currentGame + wheelTimer
    i_plumb = i_ui_comment
    i_modal_lucky7 = find(lines, "function modalLucky7", i_plumb)
    plumbing = lines[i_plumb:i_modal_lucky7]
    # insert currentGame + wheelTimer after "let betChoice = null;"
    new_plumb = []
    for ln in plumbing:
        new_plumb.append(ln)
        if ln.strip() == "let betChoice = null;":
            new_plumb.append("let currentGame = null;")
            new_plumb.append("let wheelTimer = null; // legacy timer var kept for closeModal()")
            new_plumb.append("let bjState = null; // legacy var kept for closeModal()")
    out.extend(new_plumb)

    # --- 5. skip old game modals/plays (modalLucky7 .. just before casino grid comment)
    i_grid = find(lines, "// ---- casino grid + open game", i_modal_lucky7)
    i_events = find(lines, "// ---- events", i_grid)
    out.append(NEW_RENDER_OPEN.rstrip("\n"))
    out.append("")

    # --- 6. events up to modalBody handler; replace modalBody handler
    i_modal_handler = find(lines, "$('modalBody').addEventListener('click'", i_events)
    out.extend(lines[i_events:i_modal_handler])
    i_mainmenu = find(lines, "document.querySelectorAll('#mainMenu button')", i_modal_handler)
    out.append(NEW_MODAL_HANDLER.rstrip("\n"))
    out.extend(lines[i_mainmenu:])

    # Now work on the resulting text for the self-test replacements.
    text = "\n".join(out)

    # --- 7. replace uiPlaythrough (from "async function uiPlaythrough()" to "async function selfTest()")
    a = text.index("async function uiPlaythrough()")
    b = text.index("async function selfTest()")
    text = text[:a] + NEW_UIPLAY.rstrip("\n") + "\n\n" + text[b:]

    # --- 8. replace engine loop inside selfTest
    a = text.index("    // game engines: each assigned game resolves and the balance math is exact")
    b = text.index("    ok('balance resettable to 1500'", a)
    text = text[:a] + NEW_ENGINE_LOOP.rstrip("\n") + "\n" + text[b:]

    with open(path, "w") as f:
        f.write(text)
    return text

def build_games70():
    parts = []
    for f in ["games_cat1a.js", "games_cat1b.js", "games_cat2.js", "games_cat3.js",
              "games_cat4.js", "games_cat5.js", "games_cat6.js", "games_cat7.js"]:
        with open(os.path.join(BUILD, f)) as fh:
            parts.append(fh.read().rstrip("\n"))
    merge = ("const GAMES70 = Object.assign({}, GAMES_CAT_1A, GAMES_CAT_1B, GAMES_CAT_2, "
             "GAMES_CAT_3, GAMES_CAT_4, GAMES_CAT_5, GAMES_CAT_6, GAMES_CAT_7);")
    body = "\n\n".join(parts) + "\n\n" + merge + "\n"
    with open(os.path.join(BUILD, "games70.js"), "w") as fh:
        fh.write(body)
    return body

if __name__ == "__main__":
    body = build_games70()
    print("games70.js bytes:", len(body))
    for folder, name in SITES:
        refactor_site(folder, name)
        print("refactored", folder)
    print("done")
