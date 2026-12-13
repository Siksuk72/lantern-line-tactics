// LANTERN LINE data: the six named wardens, fourteen named raiders,
// three canal missions, and every class the forecast panel can quote.

export const GRID_W = 13;
export const GRID_H = 9;

export const WARDEN_CLASSES = {
  warden:    { label: 'Warden',     weapon: 'Bridge sword',  move: 4, range: [1, 1], dmg: 7,  hit: 88, hp: 26, speed: 6,  color: '#e8b34b', cloak: '#7a4a1e', ability: 'Shieldwall',  abilityText: 'Guard: +3 DEF, adjacent allies +2 DEF until next round.' },
  lanterner: { label: 'Lanterner',  weapon: 'Flare staff',   move: 4, range: [1, 3], dmg: 4,  hit: 82, hp: 19, speed: 8,  color: '#ffd97a', cloak: '#8a6a1f', ability: 'Raise Light', abilityText: 'Light radius 3→4 and flare: enemies in light may be STUNNED.' },
  crossbow:  { label: 'Crossbow',   weapon: 'Quay crossbow', move: 3, range: [2, 4], dmg: 8,  hit: 80, hp: 18, speed: 7,  color: '#7fd4c1', cloak: '#1f5a52', ability: 'Aimed Bolt',  abilityText: '+25 HIT and +3 DMG on the next shot; cannot move after.' },
  pike:      { label: 'Pikeman',    weapon: 'Long pike',     move: 4, range: [1, 2], dmg: 6,  hit: 86, hp: 24, speed: 5,  color: '#9fc7e8', cloak: '#2c4a6e', ability: 'Brace Pike',  abilityText: 'Counter any raider who attacks from range 2 this round.' },
  medic:     { label: 'Apothecary', weapon: 'Salt tonic',    move: 4, range: [1, 2], dmg: 3,  hit: 90, hp: 19, speed: 9,  color: '#b8e6a0', cloak: '#3d6428', ability: 'Mend',        abilityText: 'Heal an ally in range 2 for 9 HP and clear WET/STUN.' },
  runner:    { label: 'Runner',     weapon: 'Gaff knife',    move: 6, range: [1, 1], dmg: 5,  hit: 92, hp: 17, speed: 11, color: '#f2a0b5', cloak: '#6e2c44', ability: 'Dash',        abilityText: '+3 MOVE now; crosses flooded shallows at no extra cost.' },
};

export const RAIDER_KINDS = {
  raider:  { label: 'Boat Raider',  weapon: 'Boarding axe', move: 4, range: [1, 1], dmg: 6,  hit: 78, hp: 18, speed: 6,  color: '#c65b4e', cloak: '#4a2320' },
  sling:   { label: 'Slinger',      weapon: 'River sling',  move: 4, range: [2, 3], dmg: 5,  hit: 76, hp: 14, speed: 8,  color: '#d98a5f', cloak: '#54301e' },
  hook:    { label: 'Hookman',      weapon: 'Cargo hook',   move: 5, range: [1, 2], dmg: 5,  hit: 82, hp: 16, speed: 9,  color: '#b56a8a', cloak: '#42222f' },
  torch:   { label: 'Torchbearer',  weapon: 'Pitch torch',  move: 4, range: [1, 1], dmg: 7,  hit: 74, hp: 17, speed: 7,  color: '#e08a3c', cloak: '#4f2d12' },
  brute:   { label: 'Hull Brute',   weapon: 'Mast maul',    move: 3, range: [1, 1], dmg: 10, hit: 70, hp: 30, speed: 3,  color: '#8a7fd4', cloak: '#2e2a52' },
  captain: { label: 'Captain',      weapon: 'Drowned bell', move: 4, range: [1, 2], dmg: 9,  hit: 84, hp: 34, speed: 10, color: '#ff5f4d', cloak: '#571c16' },
};

// Roster order is also the order the campaign panel lists the wardens.
export const WARDEN_ROSTER = [
  { id: 'mara',   name: 'Mara Voss',  cls: 'warden' },
  { id: 'ilo',    name: 'Ilo Fen',    cls: 'lanterner' },
  { id: 'sella',  name: 'Sella Quay', cls: 'crossbow' },
  { id: 'bram',   name: 'Bram Holt',  cls: 'pike' },
  { id: 'odette', name: 'Odette Rue', cls: 'medic' },
  { id: 'nix',    name: 'Nix Marlow', cls: 'runner' },
];

// Terrain glyphs, one character per tile, rows north to south:
//   . quay street   s low quay (floods first)  l lower street (floods later)
//   ~ canal water   = bridge deck               x broken bridge (impassable)
//   H house/market roof (impassable, blocks shots)  m market stall (cover)
//   T lantern tower (impassable, light radius 3)    ^ high steps (+HIT)
//   b boat deck     G west gate (raiders must never reach it)
export const MISSIONS = [
  {
    id: 'last-bridge',
    title: 'Mission 1 · The Last Bridge',
    place: 'Lantern Quay, floodrise',
    objective: 'Rout the raiders: fell Captain Rook, then drive the rest to 4 or fewer.',
    loseText: 'Lose if every warden falls, or a raider reaches the West Gate.',
    floodStart: 1,
    rows: [
      'H..s.~~~.b.HH',
      '..m.s=x=s.m.b',
      '.T..s~~~s..Tb',
      '..^.l~~~l.m..',
      'G...=====....',
      '..^.l~~~l.m..',
      '.T..s~~~s..Tb',
      '..m.s=x=s.m.b',
      'H..s.~~~.b.HH',
    ],
    wardens: [[5, 4], [3, 3], [2, 2], [4, 5], [2, 6], [4, 3]],
    raiders: [
      ['captain', 'Rook Harrow', 8, 4],
      ['brute', 'Gannet Cole', 9, 3],
      ['raider', 'Pell Dray', 8, 2],
      ['raider', 'Sorn Wick', 8, 6],
      ['hook', 'Tamsin Grey', 9, 5],
      ['sling', 'Odo Brine', 10, 2],
      ['sling', 'Veska Lind', 10, 6],
      ['torch', 'Marla Fenn', 9, 1],
      ['torch', 'Joss Kett', 9, 7],
      ['raider', 'Hald Orme', 10, 4],
      ['hook', 'Runa Skell', 11, 3],
      ['raider', 'Bex Tallow', 11, 5],
      ['sling', 'Corin Ash', 11, 1],
      ['brute', 'Mabel Rook', 11, 7],
    ],
  },
  {
    id: 'market-bells',
    title: 'Mission 2 · Market of Bells',
    place: 'Bellmarket, two canals',
    objective: 'Clear the Bellmarket: fell Captain Rook and rout her crew to 3 or fewer.',
    loseText: 'Lose if every warden falls, or a raider reaches the West Gate.',
    floodStart: 2,
    rows: [
      '..H.s~~~s.H..',
      '.m..s=x=s..m.',
      '.T.m.~~~.m.Tb',
      '..m.l~~~l.m..',
      'G...=====....',
      '..m.l~~~l.m..',
      '.T.m.~~~.m.Tb',
      '.m..s=x=s..m.',
      '..H.s~~~s.H..',
    ],
    wardens: [[5, 4], [3, 3], [2, 1], [4, 3], [2, 7], [3, 6]],
    raiders: [
      ['captain', 'Rook Harrow', 8, 4],
      ['torch', 'Marla Fenn', 8, 3],
      ['torch', 'Joss Kett', 8, 5],
      ['hook', 'Tamsin Grey', 9, 2],
      ['hook', 'Runa Skell', 9, 6],
      ['sling', 'Odo Brine', 10, 1],
      ['sling', 'Veska Lind', 10, 7],
      ['raider', 'Pell Dray', 10, 4],
      ['raider', 'Sorn Wick', 11, 3],
      ['brute', 'Gannet Cole', 11, 5],
      ['sling', 'Corin Ash', 12, 2],
      ['raider', 'Bex Tallow', 12, 6],
    ],
  },
  {
    id: 'floodgate',
    title: 'Mission 3 · Floodgate Dawn',
    place: 'The floodgate, last light',
    objective: 'Hold the floodgate: fell Captain Rook before the river takes the quay.',
    loseText: 'Lose if every warden falls, or a raider reaches the West Gate.',
    floodStart: 3,
    rows: [
      'H...s~~~s..bH',
      '..m.l=x=l.m..',
      '.T..s~~~s..Tb',
      '....l~~~l....',
      'G...=====....',
      '....l~~~l.m..',
      '.T..s~~~s..Tb',
      '..m.l=x=l.m..',
      'H...s~~~s..bH',
    ],
    wardens: [[5, 4], [3, 3], [2, 2], [4, 5], [2, 6], [4, 3]],
    raiders: [
      ['captain', 'Rook Harrow', 7, 4],
      ['brute', 'Gannet Cole', 8, 3],
      ['brute', 'Mabel Rook', 8, 5],
      ['hook', 'Tamsin Grey', 8, 2],
      ['hook', 'Runa Skell', 8, 6],
      ['sling', 'Odo Brine', 9, 1],
      ['sling', 'Veska Lind', 9, 7],
      ['torch', 'Marla Fenn', 9, 4],
      ['raider', 'Pell Dray', 10, 2],
      ['raider', 'Sorn Wick', 10, 6],
      ['raider', 'Hald Orme', 11, 4],
      ['sling', 'Corin Ash', 11, 1],
      ['raider', 'Bex Tallow', 11, 7],
      ['torch', 'Joss Kett', 12, 4],
    ],
  },
];

export const HOW_TO_PLAY = [
  'Click a warden, then a blue tile to move; red-ringed raiders can be attacked.',
  'Click a raider once for the damage forecast, again (or ATTACK) to strike.',
  'The river rises every 2 rounds: low quays (s) flood first, then lower streets.',
  'Fight from lantern light: +15 HIT. A target standing in darkness is −15 to hit.',
  'Keys: Tab next warden · arrows + Enter cursor · 1 ability · W wait · E end turn.',
];
