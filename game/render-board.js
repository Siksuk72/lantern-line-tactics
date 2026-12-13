// LANTERN LINE renderer: procedural canal-city tiles, lantern light,
// class-silhouette wardens, and overlays that never hide the board.

import { GRID_W, GRID_H } from './data-missions.js';
import { tileAt, isFlooded, isLit, lightSources, key } from './engine-rules.js';

export const TILE = 60;
export const OX = 16;
export const OY = 6;

const hash = (x, y, salt) => {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawWater(ctx, px, py, x, y, t, shallow) {
  const g = ctx.createLinearGradient(px, py, px, py + TILE);
  g.addColorStop(0, shallow ? '#22707c' : '#114e66');
  g.addColorStop(1, shallow ? '#17525e' : '#0a364e');
  ctx.fillStyle = g;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(170,235,240,0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const wy = py + 12 + i * 17 + hash(x, y, i) * 6;
    const drift = Math.sin(t * 0.9 + x * 1.3 + y + i * 2.1) * 4;
    ctx.beginPath();
    ctx.moveTo(px + 6 + drift, wy);
    ctx.quadraticCurveTo(px + 20 + drift, wy - 3.5, px + 34 + drift, wy);
    ctx.quadraticCurveTo(px + 44 + drift, wy + 3, px + 54 + drift, wy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,214,140,0.20)';
  const spark = hash(x, y, 9);
  ctx.fillRect(px + 8 + spark * 38, py + 8 + hash(x, y, 10) * 40, 7, 2);
  // Stone canal banks where the water meets the quay.
  ctx.fillStyle = 'rgba(190,215,220,0.5)';
  if (x === 5) ctx.fillRect(px, py, 3.5, TILE);
  if (x === 7) ctx.fillRect(px + TILE - 3.5, py, 3.5, TILE);
}

function drawStreet(ctx, px, py, x, y, base, joint) {
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = joint;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const cy = py + 8 + i * 14;
    ctx.beginPath();
    ctx.arc(px + 12 + (i % 2) * 16, cy, 11, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + 40 - (i % 2) * 10, cy, 11, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(px + 4 + hash(x, y, 3) * 40, py + 4 + hash(x, y, 4) * 44, 9, 5);
  // Quay clutter on some street tiles: barrels, crates, puddles.
  const clutter = hash(x, y, 21);
  if (clutter > 0.84) {
    ctx.fillStyle = '#6e4f2a';
    ctx.beginPath(); ctx.ellipse(px + 48, py + 47, 8, 6.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(px + 48, py + 47, 8, 6.5, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + 40, py + 47); ctx.lineTo(px + 56, py + 47); ctx.stroke();
  } else if (clutter > 0.72) {
    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(px + 5, py + 42, 15, 13);
    ctx.strokeStyle = 'rgba(40,24,10,0.7)';
    ctx.strokeRect(px + 5.5, py + 42.5, 14, 12);
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 42); ctx.lineTo(px + 20, py + 55);
    ctx.moveTo(px + 20, py + 42); ctx.lineTo(px + 5, py + 55);
    ctx.stroke();
  } else if (clutter < 0.14) {
    ctx.fillStyle = 'rgba(120,200,220,0.20)';
    ctx.beginPath(); ctx.ellipse(px + 30, py + 46, 17, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,122,0.28)';
    ctx.fillRect(px + 20, py + 44.5, 12, 2);
  }
}

function drawBridge(ctx, px, py, x, y, broken) {
  drawWater(ctx, px, py, x, y, 0, false);
  ctx.fillStyle = broken ? '#5a4630' : '#7a5a36';
  ctx.fillRect(px, py + 13, TILE, 34);
  ctx.strokeStyle = 'rgba(40,24,10,0.65)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 4 + i * 13, py + 14);
    ctx.lineTo(px + 4 + i * 13, py + 46);
    ctx.stroke();
  }
  ctx.fillStyle = '#4c3620';
  ctx.fillRect(px, py + 10, TILE, 5);
  ctx.fillRect(px, py + 45, TILE, 5);
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(px + 3, py + 6, 5, 12);
  ctx.fillRect(px + TILE - 8, py + 42, 5, 12);
  if (broken) {
    ctx.strokeStyle = '#241708';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 14);
    ctx.lineTo(px + 30, py + 32);
    ctx.lineTo(px + 20, py + 46);
    ctx.stroke();
  }
}

function drawHouse(ctx, px, py, x, y) {
  drawStreet(ctx, px, py, x, y, '#27404a', 'rgba(0,0,0,0.25)');
  ctx.fillStyle = '#3d2c33';
  ctx.fillRect(px + 5, py + 16, 50, 38);
  ctx.fillStyle = hash(x, y, 5) > 0.5 ? '#7a3b34' : '#5f4a6e';
  ctx.beginPath();
  ctx.moveTo(px + 2, py + 20);
  ctx.lineTo(px + 30, py + 3);
  ctx.lineTo(px + 58, py + 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 8 + i * 13, py + 18 - Math.abs(i - 1.5) * 3);
    ctx.lineTo(px + 12 + i * 11, py + 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(px + 13, py + 30, 9, 11);
  ctx.fillRect(px + 38, py + 30, 9, 11);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(px + 17, py + 30, 1.6, 11);
  ctx.fillRect(px + 42, py + 30, 1.6, 11);
  ctx.fillStyle = '#241a20';
  ctx.fillRect(px + 44, py + 2, 7, 12);
}

function drawStall(ctx, px, py, x, y) {
  drawStreet(ctx, px, py, x, y, '#2c4a50', 'rgba(0,0,0,0.22)');
  const stripes = ['#b8563f', '#e8dcc0', '#3f7a72', '#e8dcc0'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = stripes[(i + (hash(x, y, 6) > 0.5 ? 1 : 0)) % 4];
    ctx.beginPath();
    ctx.moveTo(px + 6 + i * 12, py + 26);
    ctx.lineTo(px + 12 + i * 12, py + 10);
    ctx.lineTo(px + 24 + i * 12, py + 10);
    ctx.lineTo(px + 18 + i * 12, py + 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#5a4126';
  ctx.fillRect(px + 8, py + 34, 44, 16);
  ctx.fillStyle = '#c98f4e';
  ctx.fillRect(px + 11, py + 37, 10, 9);
  ctx.fillRect(px + 25, py + 37, 10, 9);
  ctx.fillStyle = '#8fc46a';
  ctx.beginPath(); ctx.arc(px + 45, py + 41, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#e06a5a';
  ctx.beginPath(); ctx.arc(px + 38, py + 43, 4, 0, 7); ctx.fill();
}

function drawTower(ctx, px, py) {
  drawStreet(ctx, px, py, 0, 0, '#24414c', 'rgba(0,0,0,0.25)');
  ctx.fillStyle = '#46586a';
  ctx.beginPath();
  ctx.moveTo(px + 18, py + 56);
  ctx.lineTo(px + 23, py + 18);
  ctx.lineTo(px + 37, py + 18);
  ctx.lineTo(px + 42, py + 56);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 20 + i, py + 26 + i * 8);
    ctx.lineTo(px + 40 - i, py + 26 + i * 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c3644';
  ctx.fillRect(px + 17, py + 12, 26, 8);
  const glow = ctx.createRadialGradient(px + 30, py + 10, 2, px + 30, py + 10, 30);
  glow.addColorStop(0, 'rgba(255,224,150,0.95)');
  glow.addColorStop(0.35, 'rgba(255,190,90,0.45)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px + 30, py + 10, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  rr(ctx, px + 24, py + 3, 12, 14, 3); ctx.fill();
  ctx.strokeStyle = '#6e4f1c'; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawBoat(ctx, px, py, x, y, t) {
  drawWater(ctx, px, py, x, y, t, false);
  ctx.fillStyle = '#5f4126';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + 40);
  ctx.lineTo(px + 54, py + 40);
  ctx.lineTo(px + 46, py + 54);
  ctx.lineTo(px + 14, py + 54);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(px + 10, py + 33, 40, 8);
  ctx.strokeStyle = '#3a2a16';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + 30, py + 34); ctx.lineTo(px + 30, py + 6); ctx.stroke();
  ctx.fillStyle = 'rgba(232,220,192,0.92)';
  ctx.beginPath();
  ctx.moveTo(px + 31, py + 8);
  ctx.lineTo(px + 31, py + 30);
  ctx.lineTo(px + 48, py + 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c65b4e';
  ctx.beginPath();
  ctx.moveTo(px + 30, py + 6); ctx.lineTo(px + 42, py + 9); ctx.lineTo(px + 30, py + 12);
  ctx.closePath(); ctx.fill();
}

function drawGate(ctx, px, py) {
  drawStreet(ctx, px, py, 0, 4, '#31525a', 'rgba(0,0,0,0.22)');
  ctx.fillStyle = '#54687c';
  ctx.fillRect(px + 2, py + 4, 12, 52);
  ctx.fillRect(px + 46, py + 4, 12, 52);
  ctx.fillStyle = '#3c4c5e';
  ctx.fillRect(px + 2, py + 4, 56, 9);
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 8.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WEST GATE', px + 30, py + 11);
  ctx.fillStyle = 'rgba(255,217,122,0.16)';
  ctx.fillRect(px + 14, py + 13, 32, 43);
}

function drawTile(ctx, state, x, y, t) {
  const px = OX + x * TILE;
  const py = OY + y * TILE;
  const glyph = tileAt(state, x, y);
  const flooded = isFlooded(state, x, y);
  if (glyph === '~') drawWater(ctx, px, py, x, y, t, false);
  else if (glyph === '=') drawBridge(ctx, px, py, x, y, false);
  else if (glyph === 'x') drawBridge(ctx, px, py, x, y, true);
  else if (glyph === 'H') drawHouse(ctx, px, py, x, y);
  else if (glyph === 'm') drawStall(ctx, px, py, x, y);
  else if (glyph === 'T') drawTower(ctx, px, py);
  else if (glyph === 'b') drawBoat(ctx, px, py, x, y, t);
  else if (glyph === 'G') drawGate(ctx, px, py);
  else if (glyph === '^') {
    drawStreet(ctx, px, py, x, y, '#3a5a5e', 'rgba(0,0,0,0.25)');
    ctx.fillStyle = '#57797c';
    ctx.fillRect(px + 6, py + 38, 48, 8);
    ctx.fillRect(px + 12, py + 28, 36, 8);
    ctx.fillRect(px + 18, py + 18, 24, 8);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIGH +10', px + 30, py + 55);
  } else if (glyph === 's') drawStreet(ctx, px, py, x, y, '#2e4c4c', 'rgba(0,0,0,0.28)');
  else if (glyph === 'l') drawStreet(ctx, px, py, x, y, '#33555a', 'rgba(0,0,0,0.24)');
  else drawStreet(ctx, px, py, x, y, (x + y) % 2 ? '#2c4e56' : '#31565e', 'rgba(0,0,0,0.20)');

  if (flooded && glyph !== '~' && glyph !== 'x' && glyph !== 'b') {
    ctx.fillStyle = 'rgba(18,84,104,0.62)';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(170,230,235,0.5)';
    ctx.lineWidth = 1.3;
    const drift = Math.sin(t * 1.1 + x + y * 2) * 3;
    ctx.beginPath();
    ctx.moveTo(px + 7 + drift, py + 20);
    ctx.quadraticCurveTo(px + 22 + drift, py + 16, px + 36 + drift, py + 20);
    ctx.quadraticCurveTo(px + 46 + drift, py + 23, px + 54 + drift, py + 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 5 - drift, py + 42);
    ctx.quadraticCurveTo(px + 24 - drift, py + 38, px + 42 - drift, py + 42);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 8.5px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FLOODED', px + 4, py + 57);
  }
  ctx.strokeStyle = 'rgba(6,24,32,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawUnitFigure(ctx, unit, cx, cy, t) {
  const f = unit.side === 'warden' ? 1 : -1;
  const bob = Math.sin(t * 2 + unit.x * 2 + unit.y) * 1.1;
  const big = unit.kind === 'captain' || unit.kind === 'brute' ? 1.42 : 1.24;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(big, big);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 17, 15, 5, 0, 0, 7); ctx.fill();
  // cloak body
  ctx.fillStyle = unit.cloak;
  ctx.beginPath();
  ctx.moveTo(-11, 16);
  ctx.quadraticCurveTo(-12, -4, -6, -12);
  ctx.lineTo(6, -12);
  ctx.quadraticCurveTo(12, -4, 11, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(-6, -12); ctx.lineTo(6, -12); ctx.lineTo(3, 4); ctx.lineTo(-3, 4);
  ctx.closePath(); ctx.fill();
  // belt
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(-8, 6, 16, 3);
  // head
  ctx.fillStyle = unit.side === 'warden' ? '#e8b98d' : '#c99a72';
  ctx.beginPath(); ctx.arc(0, -17, 7, 0, 7); ctx.fill();
  // class / kind silhouette
  ctx.strokeStyle = '#e8e2d2';
  ctx.fillStyle = unit.color;
  ctx.lineWidth = 2.4;
  const kind = unit.cls || unit.kind;
  if (kind === 'warden') {
    ctx.beginPath(); ctx.arc(0, -19, 7.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8a97a8';
    rr(ctx, f * 8 - 6, -8, 12, 19, 3); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(f * 8, 1, 3.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#dfe7ee';
    ctx.beginPath(); ctx.moveTo(-f * 9, 2); ctx.lineTo(-f * 17, -13); ctx.stroke();
  } else if (kind === 'lanterner') {
    ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(0, -30); ctx.lineTo(8, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4f1c';
    ctx.beginPath(); ctx.moveTo(f * 10, 14); ctx.lineTo(f * 13, -24); ctx.stroke();
    const glow = ctx.createRadialGradient(f * 13, -27, 1, f * 13, -27, 20);
    glow.addColorStop(0, 'rgba(255,233,168,0.95)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(f * 13, -27, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    rr(ctx, f * 13 - 4.5, -32, 9, 11, 2); ctx.fill();
  } else if (kind === 'crossbow' || kind === 'sling') {
    ctx.beginPath(); ctx.arc(0, -20, 7, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.strokeStyle = '#5a4126';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(f * 4, -4); ctx.lineTo(f * 18, -7); ctx.stroke();
    ctx.beginPath(); ctx.arc(f * 18, -7, 7, -1.2, 1.2, f < 0); ctx.stroke();
  } else if (kind === 'pike' || kind === 'hook') {
    ctx.fillRect(-7, -25, 14, 5);
    ctx.strokeStyle = '#c8b088';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-f * 8, 15); ctx.lineTo(f * 16, -26); ctx.stroke();
    ctx.fillStyle = '#dfe7ee';
    ctx.beginPath();
    ctx.moveTo(f * 16, -30); ctx.lineTo(f * 20, -22); ctx.lineTo(f * 12, -22);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'medic') {
    ctx.beginPath(); ctx.arc(0, -20, 7.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#eef3e4';
    rr(ctx, f * 7 - 6, 0, 12, 12, 2); ctx.fill();
    ctx.fillStyle = '#4a9a4a';
    ctx.fillRect(f * 7 - 1.5, 2, 3, 8);
    ctx.fillRect(f * 7 - 4, 4.5, 8, 3);
  } else if (kind === 'runner') {
    ctx.fillStyle = '#f2a0b5';
    ctx.beginPath();
    ctx.moveTo(-6, -14); ctx.quadraticCurveTo(-f * 20, -10, -f * 22, -2);
    ctx.quadraticCurveTo(-f * 12, -4, -5, -7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#dfe7ee';
    ctx.beginPath(); ctx.moveTo(f * 9, 0); ctx.lineTo(f * 17, -8); ctx.stroke();
  } else if (kind === 'captain') {
    ctx.fillStyle = '#2c1a16';
    ctx.fillRect(-10, -24, 20, 5);
    ctx.fillRect(-6, -31, 12, 8);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(f * 11, -2, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a6a1f';
    ctx.fillRect(f * 11 - 1.5, 2, 3, 4);
    ctx.strokeStyle = '#dfe7ee';
    ctx.beginPath(); ctx.moveTo(-f * 9, 4); ctx.lineTo(-f * 18, -12); ctx.stroke();
  } else if (kind === 'brute') {
    ctx.fillRect(-8, -26, 16, 6);
    ctx.strokeStyle = '#5a4126';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(f * 9, 6); ctx.lineTo(f * 17, -16); ctx.stroke();
    ctx.fillStyle = '#6e5a42';
    rr(ctx, f * 17 - 6, -24, 12, 10, 2); ctx.fill();
  } else if (kind === 'torch') {
    ctx.strokeStyle = '#5a4126';
    ctx.beginPath(); ctx.moveTo(f * 9, 8); ctx.lineTo(f * 13, -12); ctx.stroke();
    const flame = ctx.createRadialGradient(f * 13, -17, 1, f * 13, -17, 15);
    flame.addColorStop(0, 'rgba(255,220,140,0.95)');
    flame.addColorStop(0.5, 'rgba(240,130,50,0.55)');
    flame.addColorStop(1, 'rgba(240,130,50,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.arc(f * 13, -17, 15, 0, 7); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, -20, 7, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#dfe7ee';
    ctx.beginPath(); ctx.moveTo(f * 9, 2); ctx.lineTo(f * 17, -10); ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, view, t) {
  const px = OX + unit.x * TILE;
  const py = OY + unit.y * TILE;
  const cx = px + TILE / 2;
  const acted = unit.side === 'warden' && unit.acted && state.phase === 'warden';
  if (view.selected === unit) {
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, py + 47, 22, 8, 0, 0, 7); ctx.stroke();
  }
  if (view.targets && view.targets.includes(unit)) {
    ctx.strokeStyle = view.forecastTarget === unit ? '#ffffff' : '#ff5f4d';
    ctx.lineWidth = view.forecastTarget === unit ? 3.4 : 2.6;
    rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
    ctx.fillStyle = '#ff5f4d';
    ctx.beginPath();
    ctx.moveTo(cx - 6, py + 1); ctx.lineTo(cx + 6, py + 1); ctx.lineTo(cx, py + 9);
    ctx.closePath(); ctx.fill();
  }
  ctx.save();
  if (acted) ctx.globalAlpha = 0.55;
  drawUnitFigure(ctx, unit, cx, py + 32, t);
  ctx.restore();
  // nameplate: first name + surname initial fits one tile; the panel
  // and turn strip carry the full names.
  const parts = unit.name.split(' ');
  const short = parts[0] + ' ' + parts[1][0] + '.';
  const label = unit.kind === 'captain' ? '★' + short : short;
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  const w = Math.min(58, ctx.measureText(label).width + 9);
  ctx.fillStyle = unit.side === 'warden' ? 'rgba(10,42,52,0.88)' : 'rgba(62,20,16,0.90)';
  rr(ctx, cx - w / 2, py + 1, w, 14, 4); ctx.fill();
  ctx.strokeStyle = unit.side === 'warden' ? 'rgba(127,212,193,0.7)' : 'rgba(255,120,100,0.75)';
  ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, py + 11.5, w - 4);
  // hp bar
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  rr(ctx, px + 8, py + 50, 44, 7, 3); ctx.fill();
  ctx.fillStyle = frac > 0.55 ? '#7fd46a' : frac > 0.28 ? '#e8b34b' : '#ff5f4d';
  if (frac > 0) { rr(ctx, px + 9, py + 51, 42 * frac, 5, 2); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8.5px Verdana, sans-serif';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, py + 56.5);
  // status pips
  const pips = [];
  if (unit.wet) pips.push(['WET', '#5fb8d4']);
  if (unit.stunned) pips.push(['STUN', '#ffd97a']);
  if (isLit(state, unit.x, unit.y)) pips.push(['LIT', '#ffb84d']);
  if (unit.guarding) pips.push(['GUARD', '#9fc7e8']);
  if (acted) pips.push(['DONE', '#b8c4c8']);
  pips.slice(0, 2).forEach(([text, color], i) => {
    ctx.font = 'bold 7.5px Verdana, sans-serif';
    const pw = ctx.measureText(text).width + 7;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    rr(ctx, px + 3, py + 17 + i * 12, pw, 10.5, 3); ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(text, px + 6.5, py + 25 + i * 12);
  });
}

export function drawBoard(ctx, state, view) {
  const t = view.time || 0;
  ctx.clearRect(0, 0, 812, 552);
  const bg = ctx.createLinearGradient(0, 0, 0, 552);
  bg.addColorStop(0, '#0a2e3e');
  bg.addColorStop(1, '#061e2a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 812, 552);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) drawTile(ctx, state, x, y, t);
  }
  // lantern light pools under the overlays
  for (const s of lightSources(state)) {
    const cx = OX + s.x * TILE + TILE / 2;
    const cy = OY + s.y * TILE + TILE / 2;
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, s.r * TILE * 0.92);
    g.addColorStop(0, 'rgba(255,205,110,0.30)');
    g.addColorStop(0.7, 'rgba(255,180,80,0.12)');
    g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, s.r * TILE * 0.92, 0, 7); ctx.fill();
  }
  // movement range
  if (view.range) {
    for (const node of view.range.values()) {
      if (node.cost === 0) continue;
      const px = OX + node.x * TILE;
      const py = OY + node.y * TILE;
      ctx.fillStyle = 'rgba(70,150,255,0.27)';
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(160,205,255,0.85)';
      ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, 7); ctx.fill();
      ctx.font = 'bold 9px Verdana, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(node.cost), px + TILE - 6, py + 14);
    }
  }
  // attack range ring for the selected unit
  if (view.selected && view.selected.hp > 0) {
    const u = view.selected;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const d = Math.abs(x - u.x) + Math.abs(y - u.y);
        if (d >= u.range[0] && d <= u.range[1]) {
          const px = OX + x * TILE;
          const py = OY + y * TILE;
          ctx.strokeStyle = 'rgba(255,95,77,0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          rr(ctx, px + 5, py + 5, TILE - 10, TILE - 10, 7); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
  }
  // hover path arrows
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#ffe27a';
    ctx.fillStyle = '#ffe27a';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = OX + p.x * TILE + TILE / 2;
      const cy = OY + p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    const last = view.path[view.path.length - 1];
    const prev = view.path[view.path.length - 2];
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    const lx = OX + last.x * TILE + TILE / 2;
    const ly = OY + last.y * TILE + TILE / 2;
    ctx.beginPath();
    ctx.moveTo(lx + Math.cos(ang) * 11, ly + Math.sin(ang) * 11);
    ctx.lineTo(lx + Math.cos(ang + 2.5) * 10, ly + Math.sin(ang + 2.5) * 10);
    ctx.lineTo(lx + Math.cos(ang - 2.5) * 10, ly + Math.sin(ang - 2.5) * 10);
    ctx.closePath(); ctx.fill();
  }
  if (view.cursor) {
    const px = OX + view.cursor.x * TILE;
    const py = OY + view.cursor.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    rr(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 6); ctx.stroke();
  }
  // units north to south so southern figures overlap naturally
  const units = state.units.filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const unit of units) drawUnit(ctx, state, unit, view, t);
  // floating combat text
  for (const fl of view.floaters || []) {
    const cx = OX + fl.x * TILE + TILE / 2;
    const cy = OY + fl.y * TILE + 18 - fl.age * 26;
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.globalAlpha = Math.max(0, 1 - fl.age);
    ctx.strokeText(fl.text, cx, cy);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, cx, cy);
    ctx.globalAlpha = 1;
  }
  // frame + compass labels
  ctx.strokeStyle = '#c98f4e';
  ctx.lineWidth = 2.4;
  rr(ctx, OX - 5, OY - 5, GRID_W * TILE + 10, GRID_H * TILE + 10, 8); ctx.stroke();
  ctx.font = 'bold 10px Georgia, serif';
  for (const [text, align, lx] of [['◆ LANTERN QUAY', 'left', OX + 4], ['RAIDER BOATS ◆', 'right', OX + GRID_W * TILE - 4]]) {
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(4,24,34,0.78)';
    rr(ctx, align === 'left' ? lx - 2 : lx - w + 2, OY + GRID_H * TILE - 19, w, 16, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.95)';
    ctx.textAlign = align;
    ctx.fillText(text, lx + (align === 'left' ? 4 : -4), OY + GRID_H * TILE - 7.5);
  }
  void key;
}
