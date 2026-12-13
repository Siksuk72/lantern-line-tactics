// LANTERN LINE rules engine: flood levels, lantern light, movement
// ranges, line of sight, damage forecasts, and raider pathfinding.
// Pure functions over the battle state — no DOM, no drawing.

import { GRID_W, GRID_H } from './data-missions.js';

export const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function tileAt(state, x, y) {
  if (!inGrid(x, y)) return '#';
  return state.mission.rows[y][x];
}

// Elevation decides when the rising river claims a tile.
// flood level 2 drowns low quays, level 3 the lower streets,
// level 4 every market stall on the quay.
export function tileElevation(glyph) {
  if (glyph === 's') return 2;
  if (glyph === 'l') return 3;
  if (glyph === 'm') return 4;
  return 9;
}

export function isFlooded(state, x, y) {
  const glyph = tileAt(state, x, y);
  if (glyph === '~' || glyph === 'x') return true;
  return state.flood >= tileElevation(glyph);
}

export function floodForRound(mission, round) {
  return Math.min(4, mission.floodStart + Math.floor((round - 1) / 2));
}

const IMPASSABLE = new Set(['~', 'x', 'H', 'T']);

export function terrainCost(state, unit, x, y) {
  const glyph = tileAt(state, x, y);
  if (IMPASSABLE.has(glyph)) return Infinity;
  if (isFlooded(state, x, y)) {
    // Flooded shallows: wadeable at double cost, free for the Runner.
    if (unit && unit.cls === 'runner') return 1;
    return 2;
  }
  if (glyph === 'm') return 2;
  return 1;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Breadth-first movement range with terrain costs; returns a Map of
// "x,y" -> {x, y, cost, from} so the renderer can draw the path.
export function movementRange(state, unit) {
  const budget = unit.moveLeft;
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, from: null };
  seen.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inGrid(nx, ny)) continue;
      const step = terrainCost(state, unit, nx, ny);
      if (!isFinite(step)) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const k = key(nx, ny);
      if (seen.has(k) && seen.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, from: key(cur.x, cur.y) };
      seen.set(k, node);
      queue.push(node);
    }
  }
  // Allies may be passed through but never stopped on.
  for (const [k, node] of seen) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) seen.delete(k);
  }
  return seen;
}

export function pathTo(range, x, y) {
  const path = [];
  let node = range.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? range.get(node.from) : null;
  }
  return path;
}

// Lantern light: towers and bridge lanterns are fixed sources, the
// Lanterner carries one, and a raised light burns one tile wider.
export function lightSources(state) {
  const sources = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (tileAt(state, x, y) === 'T') sources.push({ x, y, r: 3 });
    }
  }
  sources.push({ x: 4, y: 4, r: 2 });
  sources.push({ x: 8, y: 4, r: 2 });
  for (const u of state.units) {
    if (u.hp > 0 && u.cls === 'lanterner') {
      sources.push({ x: u.x, y: u.y, r: u.raisedLight ? 4 : 3 });
    }
    if (u.hp > 0 && u.kind === 'torch') sources.push({ x: u.x, y: u.y, r: 1 });
  }
  return sources;
}

export function isLit(state, x, y) {
  return lightSources(state).some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) <= s.r);
}

// Houses and towers block shots; market stalls and the bridge rail
// give cover instead. Sampled along the line between tile centres.
export function lineBlocked(state, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / steps);
    const y = Math.round(a.y + ((b.y - a.y) * i) / steps);
    if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
    const glyph = tileAt(state, x, y);
    if (glyph === 'H' || glyph === 'T') return true;
  }
  return false;
}

export function inWeaponRange(unit, target) {
  const d = manhattan(unit, target);
  return d >= unit.range[0] && d <= unit.range[1];
}

export function attackableTargets(state, unit) {
  return state.units.filter((u) =>
    u.hp > 0 && u.side !== unit.side && inWeaponRange(unit, u) && !lineBlocked(state, unit, u));
}

// The forecast the panel shows before anyone commits: every modifier
// is named, so a miss always has a reason the player saw coming.
export function forecast(state, attacker, defender) {
  const notes = [];
  let hit = attacker.hit;
  let dmg = attacker.dmg;
  if (isLit(state, attacker.x, attacker.y)) { hit += 15; notes.push('attacker in lantern light +15'); }
  if (!isLit(state, defender.x, defender.y)) { hit -= 15; notes.push('target in darkness −15'); }
  if (tileAt(state, attacker.x, attacker.y) === '^') { hit += 10; notes.push('high steps +10'); }
  if (tileAt(state, defender.x, defender.y) === 'm') { hit -= 15; notes.push('market stall cover −15'); }
  if (tileAt(state, defender.x, defender.y) === '=') { hit -= 5; notes.push('bridge rail −5'); }
  if (attacker.wet) { hit -= 10; notes.push('attacker WET −10'); }
  if (attacker.aimed) { hit += 25; dmg += 3; notes.push('Aimed Bolt +25 / +3 DMG'); }
  if (defender.guarding) { dmg -= 3; notes.push('Shieldwall −3 DMG'); }
  if (defender.wet) { dmg += 1; notes.push('target WET +1 DMG'); }
  hit = Math.max(5, Math.min(98, hit));
  dmg = Math.max(1, dmg);
  let counter = null;
  if (defender.hp > dmg && inWeaponRange(defender, attacker) && !lineBlocked(state, defender, attacker)) {
    counter = { hit: Math.max(5, Math.min(98, defender.hit - 10)), dmg: Math.max(1, Math.ceil(defender.dmg / 2)) };
  }
  return { hit, dmg, notes, counter, kills: dmg >= defender.hp };
}

export function turnOrder(state) {
  return state.units
    .filter((u) => u.hp > 0)
    .slice()
    .sort((a, b) => b.speed - a.speed || a.name.localeCompare(b.name));
}

// Raider brain: score every reachable tile by how well it sets up an
// attack, how close it gets to a warden or the West Gate, and whether
// it stands in water or lantern light. Greedy, readable, beatable.
export function chooseRaiderMove(state, raider) {
  const range = movementRange(state, raider);
  const wardens = state.units.filter((u) => u.hp > 0 && u.side === 'warden');
  let best = { x: raider.x, y: raider.y };
  let bestScore = -Infinity;
  for (const node of range.values()) {
    const probe = { ...raider, x: node.x, y: node.y };
    let score = -node.cost * 0.4;
    const nearest = Math.min(...wardens.map((w) => manhattan(probe, w)));
    score -= nearest * 3;
    score -= manhattan(probe, { x: 0, y: 4 }) * (raider.kind === 'captain' ? 0.4 : 1.1);
    const canHit = wardens.some((w) => inWeaponRange(probe, w) && !lineBlocked(state, probe, w));
    if (canHit) score += 40;
    if (isFlooded(state, node.x, node.y)) score -= 9;
    if (isLit(state, node.x, node.y)) score -= 4;
    if (tileAt(state, node.x, node.y) === 'm') score += 5;
    if (tileAt(state, node.x, node.y) === '=') score += 3;
    if (score > bestScore) { bestScore = score; best = { x: node.x, y: node.y }; }
  }
  return best;
}

export function weakestTargetInRange(state, raider) {
  const targets = attackableTargets(state, raider);
  if (!targets.length) return null;
  return targets.sort((a, b) => a.hp - b.hp)[0];
}

// Deterministic dice so a screenshot state and a replay agree.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
