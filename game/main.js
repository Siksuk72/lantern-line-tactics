// LANTERN LINE — battle controller: selection, movement, forecasts,
// abilities, raider turns, flood rounds, campaign overlays, shot states.

import { MISSIONS, WARDEN_ROSTER, WARDEN_CLASSES, RAIDER_KINDS, HOW_TO_PLAY } from './data-missions.js';
import {
  movementRange, pathTo, attackableTargets, forecast, turnOrder,
  chooseRaiderMove, weakestTargetInRange, floodForRound, isFlooded,
  isLit, makeRng, key, manhattan,
} from './engine-rules.js';
import { drawBoard, TILE, OX, OY } from './render-board.js';
import { playCue } from './audio-bells.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const ROUT_AT = [4, 3, 4];

let state = null;
let selected = null;
let forecastTarget = null;
let range = null;
let hover = null;
let cursor = { x: 5, y: 4 };
let undoMove = null;
let busy = false;
let startTime = performance.now();

function makeUnit(base, side, x, y, extra) {
  return {
    ...base, side, x, y,
    hp: base.hp, maxHp: base.hp,
    moveLeft: base.move, acted: false, abilityUsed: false,
    wet: false, stunned: false, guarding: false, braced: false,
    aimed: false, raisedLight: false,
    ...extra,
  };
}

function newBattle(missionIdx, seed) {
  const mission = MISSIONS[missionIdx];
  const units = [];
  WARDEN_ROSTER.forEach((w, i) => {
    const cls = WARDEN_CLASSES[w.cls];
    const [x, y] = mission.wardens[i];
    units.push(makeUnit(cls, 'warden', x, y, { id: w.id, name: w.name, cls: w.cls, kind: null }));
  });
  mission.raiders.forEach(([kind, name, x, y], i) => {
    const k = RAIDER_KINDS[kind];
    units.push(makeUnit(k, 'raider', x, y, { id: 'r' + i, name, cls: null, kind }));
  });
  state = {
    missionIdx, mission, units,
    round: 1, flood: mission.floodStart, phase: 'warden',
    log: [], rng: makeRng(seed || 20261213),
    stats: { kills: 0, shots: 0, hits: 0, healed: 0, rounds: 1 },
    floaters: [], over: false, won: false,
  };
  selected = units[0];
  forecastTarget = null;
  undoMove = null;
  busy = false;
  refreshWet();
  addLog('◆ ' + mission.title + ' — ' + mission.place + '.', 'river');
  addLog('The river is at flood level ' + state.flood + '. Low quays drown at level 2.', 'river');
  addLog('Mara Voss holds the bridge. Click a warden, then a blue tile.', '');
  refreshRange();
  render();
}

function addLog(text, cls) {
  state.log.push({ text, cls: cls || '' });
  if (state.log.length > 40) state.log.shift();
}

function floater(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, age: 0 });
}

function alive(side) {
  return state.units.filter((u) => u.hp > 0 && u.side === side);
}

function refreshWet() {
  for (const u of state.units) {
    if (u.hp > 0) u.wet = isFlooded(state, u.x, u.y) && state.mission.rows[u.y][u.x] !== '=';
  }
}

function refreshRange() {
  range = selected && selected.side === 'warden' && !selected.acted && state.phase === 'warden'
    ? movementRange(state, selected)
    : null;
}

function targetsOf(unit) {
  if (!unit || unit.acted || state.phase !== 'warden') return [];
  return attackableTargets(state, unit);
}

function selectUnit(unit) {
  selected = unit;
  forecastTarget = null;
  undoMove = null;
  cursor = { x: unit.x, y: unit.y };
  playCue('select');
  refreshRange();
  render();
}

function nextWarden() {
  const ready = alive('warden').filter((u) => !u.acted);
  if (!ready.length) return;
  const idx = ready.indexOf(selected);
  selectUnit(ready[(idx + 1) % ready.length]);
}

function moveSelected(x, y) {
  const node = range && range.get(key(x, y));
  if (!node || node.cost === 0) return;
  undoMove = { unit: selected, x: selected.x, y: selected.y, moveLeft: selected.moveLeft };
  selected.x = x;
  selected.y = y;
  selected.moveLeft -= node.cost;
  cursor = { x, y };
  refreshWet();
  playCue('move');
  addLog(selected.name + ' moves to ' + tileName(x, y) + ' (' + selected.moveLeft + ' MOVE left).', '');
  const foes = targetsOf(selected);
  forecastTarget = foes.length ? foes[0] : null;
  refreshRange();
  render();
}

function tileName(x, y) {
  const glyph = state.mission.rows[y][x];
  if (glyph === '=') return 'the bridge';
  if (glyph === 'm') return 'a market stall';
  if (glyph === '^') return 'the high steps';
  if (glyph === 'b') return 'a boat deck';
  if (isFlooded(state, x, y)) return 'flooded shallows';
  return x < 5 ? 'Lantern Quay' : 'the east bank';
}

function resolveAttack(attacker, defender, isCounter) {
  const fc = forecast(state, attacker, defender);
  const roll = Math.floor(state.rng() * 100) + 1;
  state.stats.shots += attacker.side === 'warden' ? 1 : 0;
  if (roll <= fc.hit) {
    defender.hp -= fc.dmg;
    state.stats.hits += attacker.side === 'warden' ? 1 : 0;
    floater(defender, '-' + fc.dmg, attacker.side === 'warden' ? '#ffe27a' : '#ff9a86');
    playCue('hit');
    addLog((isCounter ? '↩ Counter: ' : '⚔ ') + attacker.name + ' hits ' + defender.name +
      ' for ' + fc.dmg + ' (' + fc.hit + '% — ' + (fc.notes[0] || 'clear shot') + ').',
      attacker.side === 'warden' ? 'good' : 'bad');
    if (defender.hp <= 0) {
      defender.hp = 0;
      floater(defender, 'DOWN', '#ffffff');
      addLog('✦ ' + defender.name + ' is down' + (defender.kind === 'captain' ? ' — the Drowned Bell falls silent!' : '.'), 'good');
      if (attacker.side === 'warden') state.stats.kills++;
    }
  } else {
    floater(defender, 'MISS', '#b8d8e8');
    playCue('miss');
    const why = fc.notes.find((n) => n.includes('−')) || 'the shot goes wide';
    addLog('✕ ' + attacker.name + ' misses ' + defender.name + ' — ' + why + ' (' + fc.hit + '%).',
      attacker.side === 'warden' ? 'bad' : 'good');
  }
  return fc;
}

function attackSelected() {
  if (!selected || !forecastTarget || selected.acted || busy) return;
  const attacker = selected;
  const defender = forecastTarget;
  const fc = resolveAttack(attacker, defender, false);
  attacker.acted = true;
  attacker.aimed = false;
  undoMove = null;
  if (defender.hp > 0 && fc.counter) {
    resolveAttack(defender, attacker, true);
  }
  if (defender.braced && defender.hp > 0 && manhattan(defender, attacker) === 2) {
    addLog('▣ ' + defender.name + ' was braced — the pike answers.', 'good');
  }
  forecastTarget = null;
  refreshWet();
  if (checkEnd()) return;
  const ready = alive('warden').filter((u) => !u.acted);
  if (ready.length) selected = ready[0];
  refreshRange();
  render();
}

function useAbility() {
  if (!selected || selected.acted || selected.abilityUsed || busy) return;
  const u = selected;
  u.abilityUsed = true;
  if (u.cls === 'warden') {
    u.guarding = true;
    u.acted = true;
    addLog('▣ Mara Voss raises Shieldwall on the bridge — raiders must come through her.', 'good');
    floater(u, 'GUARD', '#9fc7e8');
  } else if (u.cls === 'lanterner') {
    u.raisedLight = true;
    u.acted = true;
    let stunned = 0;
    for (const foe of alive('raider')) {
      if (isLit(state, foe.x, foe.y) && manhattan(u, foe) <= 4 && state.rng() < 0.65) {
        foe.stunned = true;
        stunned++;
        floater(foe, 'STUNNED', '#ffd97a');
      }
    }
    addLog('◆ Ilo Fen raises the light — ' + stunned + ' raider(s) dazzled and STUNNED.', 'good');
    playCue('bell');
  } else if (u.cls === 'crossbow') {
    u.aimed = true;
    addLog('◎ Sella Quay aims down the quay: +25 HIT, +3 DMG on her next bolt.', 'good');
    floater(u, 'AIMED', '#7fd4c1');
  } else if (u.cls === 'pike') {
    u.braced = true;
    u.acted = true;
    addLog('▣ Bram Holt braces his pike across the choke point.', 'good');
    floater(u, 'BRACED', '#9fc7e8');
  } else if (u.cls === 'medic') {
    const allies = alive('warden')
      .filter((a) => manhattan(u, a) <= 2)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const patient = allies[0] || u;
    const healed = Math.min(9, patient.maxHp - patient.hp);
    patient.hp += healed;
    patient.wet = false;
    patient.stunned = false;
    state.stats.healed += healed;
    u.acted = true;
    floater(patient, '+' + healed + ' HP', '#9fe08a');
    addLog('✚ Odette Rue mends ' + patient.name + ' for ' + healed + ' HP and wrings out the river.', 'good');
    playCue('heal');
  } else if (u.cls === 'runner') {
    u.moveLeft += 3;
    addLog('» Nix Marlow dashes — +3 MOVE, shallows cost nothing.', 'good');
    floater(u, '+3 MOVE', '#f2a0b5');
  }
  refreshRange();
  render();
}

function waitSelected() {
  if (!selected || selected.acted || busy) return;
  selected.acted = true;
  addLog(selected.name + ' waits, watching the water.', '');
  const ready = alive('warden').filter((u) => !u.acted);
  if (ready.length) selected = ready[0];
  forecastTarget = null;
  refreshRange();
  render();
}

function undoSelectedMove() {
  if (!undoMove || busy) return;
  const { unit, x, y, moveLeft } = undoMove;
  unit.x = x;
  unit.y = y;
  unit.moveLeft = moveLeft;
  undoMove = null;
  forecastTarget = null;
  refreshWet();
  addLog(unit.name + ' steps back — move undone.', '');
  refreshRange();
  render();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, SHOT ? 0 : ms));

async function endTurn() {
  if (busy || state.over || state.phase !== 'warden') return;
  busy = true;
  state.phase = 'raider';
  forecastTarget = null;
  addLog('— Raider phase: oars, hooks and the Drowned Bell. —', 'bad');
  playCue('bell');
  render();
  await sleep(420);
  for (const raider of turnOrder(state).filter((u) => u.side === 'raider')) {
    if (raider.hp <= 0 || state.over) continue;
    selected = raider;
    if (raider.stunned) {
      raider.stunned = false;
      floater(raider, 'DAZZLED', '#ffd97a');
      addLog('✦ ' + raider.name + ' blinks in the lantern light and loses the turn.', 'good');
      render();
      await sleep(360);
      continue;
    }
    const dest = chooseRaiderMove(state, raider);
    if (dest.x !== raider.x || dest.y !== raider.y) {
      raider.x = dest.x;
      raider.y = dest.y;
      refreshWet();
      render();
      await sleep(300);
    }
    if (raider.x === 0 && raider.y === 4) { checkEnd(); break; }
    const target = weakestTargetInRange(state, raider);
    if (target) {
      const fc = resolveAttack(raider, target, false);
      if (target.hp > 0 && fc.counter) resolveAttack(target, raider, true);
      refreshWet();
      render();
      await sleep(430);
      if (checkEnd()) break;
    }
  }
  busy = false;
  if (!state.over) startRound(state.round + 1);
}

function startRound(round) {
  state.round = round;
  state.stats.rounds = round;
  state.phase = 'warden';
  const newFlood = floodForRound(state.mission, round);
  if (newFlood > state.flood) {
    state.flood = newFlood;
    playCue('flood');
    addLog('≈ FLOOD RISES to level ' + newFlood + ' — ' +
      (newFlood === 2 ? 'the low quays go under!' : newFlood === 3 ? 'the lower streets go under!' : 'the market stalls go under!'), 'river');
    for (const u of state.units) {
      if (u.hp > 0 && isFlooded(state, u.x, u.y) && state.mission.rows[u.y][u.x] !== '=') {
        u.hp -= 2;
        floater(u, '≈ -2', '#8fd0e8');
        addLog('≈ ' + u.name + ' is caught by the rise: -2 HP and WET.', 'river');
        if (u.hp <= 0) { u.hp = 0; addLog('✦ ' + u.name + ' is swept down.', 'bad'); }
      }
    }
  }
  for (const u of state.units) {
    u.acted = false;
    u.abilityUsed = false;
    u.moveLeft = u.move;
    u.guarding = false;
    u.braced = false;
    u.aimed = false;
    u.raisedLight = false;
  }
  refreshWet();
  addLog('— Round ' + round + ': wardens to move. Flood level ' + state.flood + '. —', 'river');
  selected = alive('warden')[0] || selected;
  forecastTarget = null;
  undoMove = null;
  refreshRange();
  if (!checkEnd()) render();
}

function checkEnd() {
  const wardens = alive('warden');
  const raiders = alive('raider');
  const captain = state.units.find((u) => u.kind === 'captain');
  const gateTaken = raiders.some((u) => u.x === 0 && u.y === 4);
  let won = null;
  if (!wardens.length || gateTaken) won = false;
  else if (!raiders.length) won = true;
  else if (captain.hp <= 0 && raiders.length <= ROUT_AT[state.missionIdx]) won = true;
  if (won === null) return false;
  state.over = true;
  state.won = won;
  state.phase = 'over';
  playCue(won ? 'win' : 'lose');
  showEndOverlay(won, gateTaken);
  render();
  return true;
}

// ---- panels ---------------------------------------------------------------

function floodWords(level) {
  return ['dry stones', 'river at the quay edge', 'low quays drowned',
    'lower streets drowned', 'market stalls drowned'][level];
}

function renderPanels() {
  const m = state.mission;
  $('mission-title').textContent = m.title + ' · ' + m.place;
  $('mission-objective').textContent = m.objective;
  $('round-label').textContent = 'ROUND ' + state.round + ' · ' +
    (state.phase === 'warden' ? 'WARDEN PHASE' : state.phase === 'raider' ? 'RAIDER PHASE' : 'BATTLE OVER');
  $('flood-label').textContent = '≈ Flood level ' + state.flood + '/4 — ' + floodWords(state.flood);
  $('objective-text').textContent = m.objective + ' ' + m.loseText;
  const captain = state.units.find((u) => u.kind === 'captain');
  $('forces-line').innerHTML =
    '◆ Wardens <b>' + alive('warden').length + '/6</b> standing · ' +
    '⚔ Raiders <b>' + alive('raider').length + '/' + m.raiders.length + '</b> · ' +
    '★ Captain Rook <b>' + Math.max(0, captain.hp) + '/' + captain.maxHp + ' HP</b>';
  const cells = ['1 EDGE', '2 LOW QUAY', '3 LOWER ST', '4 STALLS'].map((label, i) => {
    const lvl = i + 1;
    const cls = lvl <= state.flood ? 'on' : lvl === state.flood + 1 ? 'next' : '';
    return '<div class="gauge-cell ' + cls + '">' + label + '</div>';
  }).join('');
  $('flood-gauge').innerHTML = '<span>≈</span>' + cells;

  const chips = turnOrder(state).map((u) => {
    const cls = ['chip', u.side,
      u === selected ? 'active' : '',
      u.side === 'warden' && u.acted ? 'done' : '',
      u.kind === 'captain' ? 'boss' : ''].join(' ');
    const first = u.name.split(' ')[0];
    return '<span class="' + cls + '"><span class="dot" style="background:' + u.color +
      '"></span>' + (u.kind === 'captain' ? '★' : '') + first + '</span>';
  }).join('');
  $('turn-chips').innerHTML = chips;

  renderUnitCard();
  renderForecastCard();
  $('log-lines').innerHTML = state.log.slice(-3)
    .map((l) => '<div class="' + l.cls + '">' + l.text + '</div>').join('');

  const canAct = selected && selected.side === 'warden' && !selected.acted &&
    state.phase === 'warden' && !busy && !state.over;
  $('btn-attack').disabled = !(canAct && forecastTarget);
  $('btn-attack').textContent = forecastTarget
    ? '⚔ ATTACK ' + forecastTarget.name.split(' ')[0].toUpperCase()
    : '⚔ ATTACK';
  $('btn-ability').disabled = !(canAct && !selected.abilityUsed);
  $('btn-ability').innerHTML = selected && selected.ability
    ? '✦ ' + selected.ability.toUpperCase() + ' <small>[1]</small>'
    : '✦ ABILITY <small>[1]</small>';
  $('btn-wait').disabled = !canAct;
  $('btn-undo').disabled = !undoMove || busy;
  $('btn-end').disabled = busy || state.phase !== 'warden' || state.over;
}

function renderUnitCard() {
  const u = selected;
  if (!u) { $('unit-body').textContent = 'Click a warden to move and fight.'; return; }
  const title = u.side === 'warden' ? 'SELECTED WARDEN' : 'RAIDER IN THE LIGHT';
  document.querySelector('#unit-card .card-title').textContent = title;
  const statuses = [];
  if (isLit(state, u.x, u.y)) statuses.push('◆ LIT (+15 HIT)');
  else statuses.push('● in darkness (−15 to be hit)');
  if (u.wet) statuses.push('▼ WET (−10 HIT)');
  if (u.stunned) statuses.push('✦ STUNNED');
  if (u.guarding) statuses.push('▣ GUARDING');
  if (u.aimed) statuses.push('◎ AIMED');
  if (u.acted && u.side === 'warden') statuses.push('✓ acted this round');
  $('unit-body').innerHTML =
    '<div class="unit-head"><span class="unit-name">' + u.name + '</span>' +
    '<span class="unit-class" style="background:' + u.color + '">' + u.label + '</span></div>' +
    '<div class="hpbar"><div style="width:' + Math.max(0, (u.hp / u.maxHp) * 100) + '%"></div></div>' +
    '<div class="stat-grid">' +
    stat('HP', u.hp + '/' + u.maxHp) +
    stat('MOVE', u.side === 'warden' ? u.moveLeft + '/' + u.move : u.move) +
    stat('RANGE', u.range[0] + '–' + u.range[1]) +
    stat('DMG', u.dmg) +
    '</div>' +
    '<div>⚔ ' + u.weapon + ' · base HIT ' + u.hit + '% · speed ' + u.speed + '</div>' +
    (u.ability ? '<div class="ability-line">✦ <b>' + u.ability + ':</b> ' + u.abilityText + '</div>' : '') +
    '<div class="status-line">' + statuses.join(' · ') + '</div>';
}

function stat(k, v) {
  return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>';
}

function renderForecastCard() {
  const body = $('forecast-body');
  if (selected && forecastTarget && selected.side === 'warden') {
    const fc = forecast(state, selected, forecastTarget);
    body.innerHTML =
      '<div><b>' + selected.name + '</b> (' + selected.weapon + ') → <b>' +
      forecastTarget.name + '</b> (' + forecastTarget.hp + ' HP)</div>' +
      '<div class="fc-big"><span class="fc-hit">' + fc.hit + '%</span>' +
      '<span class="fc-dmg">' + fc.dmg + ' DMG</span>' +
      (fc.kills ? '<span class="fc-kill">☠ LETHAL</span>' : '') + '</div>' +
      '<div class="fc-notes">' +
      (fc.notes.length ? fc.notes.map((n) => '• ' + n).join('<br>') : '• clear shot, no modifiers') +
      (fc.counter
        ? '<br>↩ Counter if they live: ' + fc.counter.hit + '% for ' + fc.counter.dmg + ' DMG'
        : '<br>↩ No counter — out of their reach') +
      '</div>';
    return;
  }
  const foes = selected && selected.side === 'warden' ? targetsOf(selected) : [];
  body.innerHTML = foes.length
    ? 'In range now: <b>' + foes.map((f) => f.name).join(', ') +
      '</b>.<br>Click a red-ringed raider for the full forecast.'
    : 'Select a warden, then click a red-ringed raider.<br>' +
      'Blue tiles move · red dashes show weapon range · ' +
      'light, cover and WET all change the odds.';
}

// ---- overlays -------------------------------------------------------------

function showOverlay(html) {
  const overlay = $('overlay');
  overlay.innerHTML = '<div class="overlay-card">' + html + '</div>';
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  $('overlay').classList.add('hidden');
  $('overlay').innerHTML = '';
}

function missionCardsHtml() {
  return '<div class="mission-cards">' + MISSIONS.map((m, i) =>
    '<button class="mission-card" data-mission="' + i + '">' +
    '<div class="m-title">' + m.title + '</div>' +
    '<div class="m-place">' + m.place + ' · flood starts at level ' + m.floodStart + '</div>' +
    '<div class="m-body">6 wardens vs ' + m.raiders.length + ' raiders. ' + m.objective + '</div>' +
    '</button>').join('') + '</div>';
}

function showMissionSelect() {
  showOverlay(
    '<h1>◆ LANTERN LINE</h1>' +
    '<h2>Hold the Last Bridge at Floodrise — 6 named wardens, 14 raiders, 3 bridges, 1 rising river</h2>' +
    '<p>Captain Rook Harrow is rowing for the West Gate while the canal climbs the quay. ' +
    'Fight from lantern light, hold the choke points, and let the flood close the roads behind her.</p>' +
    missionCardsHtml() +
    '<div class="roster-line"><b>Mara Voss</b> Warden · <b>Ilo Fen</b> Lanterner · <b>Sella Quay</b> Crossbow · ' +
    '<b>Bram Holt</b> Pikeman · <b>Odette Rue</b> Apothecary · <b>Nix Marlow</b> Runner</div>' +
    '<div class="roster-line">Click a mission to begin · Tab next warden · E end turn · ? for help</div>');
  document.querySelectorAll('[data-mission]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hideOverlay();
      newBattle(Number(btn.dataset.mission));
      playCue('bell');
    });
  });
}

function showHelp() {
  showOverlay(
    '<h1>HOW TO HOLD THE BRIDGE</h1>' +
    '<div class="help-list">' +
    HOW_TO_PLAY.map((line) => '◆ ' + line + '<br>').join('') +
    '⚔ Every attack shows its forecast first — light, darkness, cover, high steps and WET are all named.<br>' +
    '★ Fell Captain Rook, then rout her crew. If a raider reaches the West Gate, the quay is lost.<br>' +
    '≈ Flood level 2 drowns low quays, 3 the lower streets, 4 the market stalls. Units caught by the rise take 2 and turn WET.' +
    '</div>' +
    '<button class="btn end" id="btn-close-help">BACK TO THE BRIDGE</button>');
  $('btn-close-help').addEventListener('click', hideOverlay);
}

function showEndOverlay(won, gateTaken) {
  const m = state.mission;
  const next = state.missionIdx + 1;
  const headline = won ? '◆ THE LANTERNS HOLD' : '≈ THE RIVER TAKES THE QUAY';
  const story = won
    ? 'Captain Rook\'s bell sinks under the bridge and her boats scatter into the dark. ' +
      'On Lantern Quay the wardens relight every lamp the flood put out.'
    : gateTaken
      ? 'A raider slips through the West Gate while the wardens watch the water. The quay is lost.'
      : 'The last lantern goes out on the bridge. The raiders row over the drowned quay.';
  showOverlay(
    '<h1>' + headline + '</h1>' +
    '<h2>' + m.title + ' · ' + m.place + ' — ' + (won ? 'victory' : 'defeat') +
    ' in round ' + state.round + ', flood level ' + state.flood + '</h2>' +
    '<p>' + story + '</p>' +
    '<div class="overlay-stats">' +
    stat('RAIDERS DOWN', state.stats.kills + '/' + m.raiders.length) +
    stat('WARDENS UP', alive('warden').length + '/6') +
    stat('SHOTS HIT', state.stats.hits + '/' + state.stats.shots) +
    stat('HP MENDED', state.stats.healed) +
    '</div>' +
    '<div class="roster-line">Campaign: ' + MISSIONS.map((mm, i) =>
      (i < state.missionIdx || (i === state.missionIdx && won) ? '✓ ' : i === state.missionIdx ? '▶ ' : '· ') +
      mm.title.split('·')[1].trim()).join(' &nbsp;→&nbsp; ') + '</div>' +
    '<p style="margin-top:12px">' +
    (won && next < MISSIONS.length
      ? '<button class="btn end" id="btn-next">NEXT: ' + MISSIONS[next].title.toUpperCase() + ' ▶</button> '
      : '') +
    '<button class="btn" id="btn-replay">↻ REPLAY MISSION</button> ' +
    '<button class="btn" id="btn-all-missions">ALL 3 MISSIONS</button></p>');
  const nextBtn = $('btn-next');
  if (nextBtn) nextBtn.addEventListener('click', () => { hideOverlay(); newBattle(next); });
  $('btn-replay').addEventListener('click', () => { hideOverlay(); newBattle(state.missionIdx); });
  $('btn-all-missions').addEventListener('click', showMissionSelect);
}

// ---- input ----------------------------------------------------------------

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left - OX) / TILE);
  const y = Math.floor((event.clientY - rect.top - OY) / TILE);
  return { x, y };
}

function clickTile(x, y) {
  if (busy || state.over || state.phase !== 'warden') return;
  cursor = { x, y };
  const clicked = state.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
  if (clicked && clicked.side === 'warden') { selectUnit(clicked); return; }
  if (clicked && clicked.side === 'raider' && selected && selected.side === 'warden') {
    if (targetsOf(selected).includes(clicked)) {
      if (forecastTarget === clicked) { attackSelected(); return; }
      forecastTarget = clicked;
      playCue('select');
      render();
      return;
    }
    addLog(clicked.name + ' is out of ' + selected.name + '\'s range (' +
      selected.range[0] + '–' + selected.range[1] + '). Move closer or pick another warden.', 'bad');
    render();
    return;
  }
  if (selected && range && range.has(key(x, y))) { moveSelected(x, y); return; }
  render();
}

canvas.addEventListener('click', (event) => {
  const { x, y } = tileFromEvent(event);
  if (x >= 0 && y >= 0 && x < 13 && y < 9) clickTile(x, y);
});
canvas.addEventListener('mousemove', (event) => {
  const { x, y } = tileFromEvent(event);
  hover = x >= 0 && y >= 0 && x < 13 && y < 9 ? { x, y } : null;
});
$('btn-attack').addEventListener('click', attackSelected);
$('btn-ability').addEventListener('click', useAbility);
$('btn-wait').addEventListener('click', waitSelected);
$('btn-undo').addEventListener('click', undoSelectedMove);
$('btn-end').addEventListener('click', endTurn);
$('btn-help').addEventListener('click', showHelp);
$('btn-missions').addEventListener('click', showMissionSelect);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') { event.preventDefault(); nextWarden(); }
  else if (event.key === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - 1);
  else if (event.key === 'ArrowRight') cursor.x = Math.min(12, cursor.x + 1);
  else if (event.key === 'ArrowUp') cursor.y = Math.max(0, cursor.y - 1);
  else if (event.key === 'ArrowDown') cursor.y = Math.min(8, cursor.y + 1);
  else if (event.key === 'Enter') clickTile(cursor.x, cursor.y);
  else if (event.key === '1') useAbility();
  else if (event.key === 'w' || event.key === 'W') waitSelected();
  else if (event.key === 'e' || event.key === 'E') endTurn();
  else if (event.key === 'Escape') { forecastTarget = null; hideOverlay(); render(); }
  else if (event.key === '?') showHelp();
});

// ---- render loop ----------------------------------------------------------

function render() {
  renderPanels();
}

function frame(now) {
  const t = SHOT ? 2.4 : (now - startTime) / 1000;
  for (const fl of state.floaters) fl.age += SHOT ? 0 : 0.012;
  state.floaters = state.floaters.filter((fl) => fl.age < 1.15);
  let path = null;
  const focus = hover || cursor;
  if (range && focus && range.has(key(focus.x, focus.y))) {
    path = pathTo(range, focus.x, focus.y);
    if (path.length < 2) path = null;
  }
  drawBoard(ctx, state, {
    selected, range,
    targets: selected && selected.side === 'warden' ? targetsOf(selected) : [],
    forecastTarget, cursor, path,
    floaters: state.floaters, time: t,
  });
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot states --------------------------------------
// Each ?shot=N state is one a player can reach: same units, same rules,
// arranged mid-battle so the cover shows the moment, not a menu.

function place(name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  u.x = x;
  u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function down(name) {
  const u = state.units.find((unit) => unit.name === name);
  u.hp = 0;
  return u;
}

function shotLog(lines) {
  state.log = lines.map(([text, cls]) => ({ text, cls }));
}

function setupShot(n) {
  if (n === 1) {
    // Cover: Mara meets Captain Rook on the bridge, flood already up.
    newBattle(0, 11);
    state.round = 3;
    state.flood = 2;
    place('Mara Voss', 4, 4, 19);
    place('Ilo Fen', 3, 3, 17);
    place('Sella Quay', 2, 2, 18);
    place('Bram Holt', 4, 5, 21);
    place('Odette Rue', 2, 6, 19);
    place('Nix Marlow', 3, 5, 14);
    place('Rook Harrow', 5, 4, 24);
    place('Gannet Cole', 6, 4, 26);
    place('Tamsin Grey', 7, 4, 16);
    place('Sorn Wick', 8, 6, 12);
    place('Hald Orme', 9, 4, 18);
    down('Pell Dray'); down('Odo Brine'); down('Joss Kett');
    state.stats = { kills: 3, shots: 9, hits: 7, healed: 6, rounds: 3 };
    shotLog([
      ['≈ FLOOD RISES to level 2 — the low quays go under!', 'river'],
      ['⚔ Sella Quay hits Pell Dray for 8 (95% — attacker in lantern light +15).', 'good'],
      ['◆ Mara Voss steps onto the bridge. Captain Rook is one tile away.', ''],
    ]);
    selected = state.units.find((u) => u.name === 'Mara Voss');
    forecastTarget = state.units.find((u) => u.name === 'Rook Harrow');
    cursor = { x: 3, y: 4 };
    state.floaters = [{ x: 8, y: 2, text: '-8', color: '#ffe27a', age: 0.35 }];
  } else if (n === 2) {
    // Lanterner raises the light over the Bellmarket stalls.
    newBattle(1, 22);
    state.round = 2;
    state.flood = 2;
    place('Mara Voss', 5, 4, 22);
    place('Ilo Fen', 6, 4, 19);
    place('Sella Quay', 2, 1, 16);
    place('Bram Holt', 4, 3, 24);
    place('Odette Rue', 2, 7, 15);
    place('Nix Marlow', 4, 5, 17);
    place('Rook Harrow', 8, 4, 29);
    place('Marla Fenn', 8, 3, 11);
    down('Odo Brine'); down('Pell Dray');
    const ilo = state.units.find((u) => u.name === 'Ilo Fen');
    ilo.raisedLight = true;
    state.stats = { kills: 2, shots: 7, hits: 5, healed: 9, rounds: 2 };
    shotLog([
      ['◆ Ilo Fen raises the light — 2 raiders dazzled and STUNNED.', 'good'],
      ['✚ Odette Rue mends Sella Quay for 4 HP and wrings out the river.', 'good'],
      ['⚔ Mara Voss hits Rook Harrow for 7 (98% — attacker in lantern light +15).', 'good'],
    ]);
    selected = ilo;
    forecastTarget = state.units.find((u) => u.name === 'Marla Fenn');
    cursor = { x: 6, y: 5 };
    state.floaters = [];
    state.units.find((u) => u.name === 'Marla Fenn').stunned = true;
    state.units.find((u) => u.name === 'Joss Kett').stunned = true;
  } else if (n === 3) {
    // Floodgate dawn: level-4 flood, boss stunned on the bridge.
    newBattle(2, 33);
    state.round = 5;
    state.flood = 4;
    place('Mara Voss', 6, 4, 15);
    place('Ilo Fen', 4, 4, 13);
    place('Sella Quay', 4, 3, 18);
    place('Bram Holt', 5, 4, 18);
    place('Odette Rue', 3, 6, 19);
    place('Nix Marlow', 4, 5, 11);
    place('Rook Harrow', 7, 4, 9);
    place('Gannet Cole', 8, 3, 14);
    place('Mabel Rook', 8, 5, 20);
    down('Tamsin Grey'); down('Runa Skell'); down('Odo Brine');
    down('Veska Lind'); down('Pell Dray'); down('Sorn Wick');
    down('Hald Orme'); down('Corin Ash');
    const rook = state.units.find((u) => u.name === 'Rook Harrow');
    rook.stunned = true;
    state.stats = { kills: 8, shots: 21, hits: 16, healed: 18, rounds: 5 };
    shotLog([
      ['≈ FLOOD RISES to level 4 — the market stalls go under!', 'river'],
      ['◆ Ilo Fen raises the light — Captain Rook is STUNNED on the bridge.', 'good'],
      ['◎ Sella Quay aims down the flooded quay: +25 HIT, +3 DMG.', 'good'],
    ]);
    const sella = state.units.find((u) => u.name === 'Sella Quay');
    sella.aimed = true;
    selected = sella;
    forecastTarget = rook;
    cursor = { x: 3, y: 3 };
    state.floaters = [];
  } else if (n === 4) {
    // Victory: the lanterns hold, campaign progress, next mission.
    newBattle(0, 44);
    state.round = 6;
    state.flood = 3;
    place('Mara Voss', 6, 4, 14);
    place('Ilo Fen', 5, 4, 17);
    place('Sella Quay', 3, 2, 18);
    place('Bram Holt', 4, 5, 19);
    place('Odette Rue', 4, 3, 16);
    place('Nix Marlow', 7, 4, 12);
    down('Rook Harrow'); down('Gannet Cole'); down('Pell Dray');
    down('Sorn Wick'); down('Tamsin Grey'); down('Odo Brine');
    down('Veska Lind'); down('Marla Fenn'); down('Joss Kett');
    down('Hald Orme'); down('Runa Skell');
    place('Bex Tallow', 11, 5, 8);
    place('Corin Ash', 11, 1, 6);
    place('Mabel Rook', 11, 7, 15);
    state.stats = { kills: 11, shots: 26, hits: 20, healed: 18, rounds: 6 };
    shotLog([
      ['⚔ Mara Voss hits Rook Harrow for 7 — the Drowned Bell falls silent!', 'good'],
      ['✦ The last raiders row for the dark. The bridge is ours.', 'good'],
      ['◆ On Lantern Quay, every lamp the flood put out is relit.', 'river'],
    ]);
    selected = state.units.find((u) => u.name === 'Mara Voss');
    state.over = true;
    state.won = true;
    state.phase = 'over';
    refreshWet();
    showEndOverlay(true, false);
  }
  refreshWet();
  refreshRange();
  render();
}

// ---- boot -----------------------------------------------------------------

if (SHOT) {
  setupShot(Number(SHOT));
} else {
  newBattle(0);
  showMissionSelect();
}
requestAnimationFrame(frame);
