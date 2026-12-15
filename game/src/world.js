// Seeded generation of the nine-region mountain pass. One seed sets exactly one
// quest — recover a relic, break a curse, or drive out a beast — a true clue at
// the gate, and the gear that opens the way to the quest's guarded ground.

export const MAP_W = 34;
export const MAP_H = 19;

export const REGION_NAMES = [
  "Gate Meadow", "Pine Steps", "Lantern Hollow",
  "Scree Shelf", "The Wind Col", "Frozen Tarn",
  "Rookery Crags", "Shrine Steps", "The Summit Bowl",
];

export const QUESTS = {
  relic: {
    title: "Recover the Sun Relic",
    text: "The Sun Relic (*) lies in the Summit Bowl, across a chasm (=). Take the Rope from the Pine Steps, cross, seize it, and return to the gate G.",
    clue: "True clue: the relic glints north-east, past a chasm no boot can jump — a rope will serve.",
    gateTile: "=",
    gateName: "chasm",
    gearId: "rope",
    objective: "*",
  },
  curse: {
    title: "Break the Hollow Curse",
    text: "A curse coils in the Summit Bowl shrine (Ω), inside lightless dark (░). Take the Lantern from Lantern Hollow, walk the dark, break it, and return to the gate G.",
    clue: "True clue: the curse sleeps north-east where no light falls — carry a lantern into the dark.",
    gateTile: "░",
    gateName: "lightless dark",
    gearId: "lantern",
    objective: "Ω",
  },
  beast: {
    title: "Drive Out the Crag Beast",
    text: "The Crag Beast (B) dens in the Summit Bowl behind an ice wall (▓). Take the Ice Axe from the Frozen Tarn, cut through, drive it out, and return to the gate G.",
    clue: "True clue: claw-marks run north-east to a wall of ice — an ice axe will open it.",
    gateTile: "▓",
    gateName: "ice wall",
    gearId: "axe",
    objective: "B",
  },
};

export const GEAR = {
  rope: { name: "Rope", glyph: "r", opens: "crosses chasms (=)", region: 1 },
  lantern: { name: "Lantern", glyph: "l", opens: "lights the dark (░)", region: 2 },
  axe: { name: "Ice Axe", glyph: "a", opens: "cuts ice walls (▓)", region: 5 },
  charm: { name: "Ward Charm", glyph: "c", opens: "softens every foe's blow", region: 6 },
};

/** Small deterministic PRNG (mulberry32) so a seed always builds the same pass. */
export function rngFrom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function questForSeed(seed) {
  return ["relic", "curse", "beast"][Math.abs(seed) % 3];
}

const BIOME_FILL = [
  [".", ".", ".", ",", ".", "♣", ".", ","],
  [".", ".", "♣", ".", ",", "♣", ".", "^"],
  [".", ".", ",", ".", "♣", ".", "♠", "."],
  [".", ".", "^", ".", ":", ".", "▲", "."],
  [".", ".", "^", ".", ":", ".", "~", "."],
  [".", ".", "~", ".", ":", ".", "❄", "."],
  [".", ".", "^", ".", "▲", ".", ":", "."],
  [".", ".", ",", ".", "♠", ".", "^", "."],
  [".", ".", "^", ".", ":", ".", "▲", "."],
];

/**
 * Build one region's tile grid. Borders are mountain (#) with a pass gap on each
 * side that has a neighbour region; the interior is seeded scatter kept clear of
 * the gaps, the spawn, and any special tile placed afterwards.
 */
export function buildRegion(seed, regionIndex, quest, changed) {
  const rng = rngFrom(seed * 131 + regionIndex * 7919 + (changed ? 17 : 0));
  const col = regionIndex % 3;
  // Region 1 is the south-west gate meadow and region 9 the north-east summit,
  // so screen-up walks toward the summit.
  const row = 2 - Math.floor(regionIndex / 3);
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) {
    const line = [];
    for (let x = 0; x < MAP_W; x += 1) {
      if (x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1) line.push("#");
      else {
        const fill = BIOME_FILL[regionIndex];
        line.push(fill[Math.floor(rng() * fill.length)]);
      }
    }
    grid.push(line);
  }
  // Carve a guaranteed walking cross through the middle so no region can seal shut.
  const midX = Math.floor(MAP_W / 2);
  const midY = Math.floor(MAP_H / 2);
  for (let x = 1; x < MAP_W - 1; x += 1) if (grid[midY][x] === "▲" || grid[midY][x] === "~") grid[midY][x] = ".";
  for (let y = 1; y < MAP_H - 1; y += 1) if (grid[y][midX] === "▲" || grid[y][midX] === "~") grid[y][midX] = ".";
  // Pass gaps toward neighbour regions, marked with the direction glyph.
  const gaps = [];
  if (col > 0) gaps.push({ x: 0, y: midY, to: regionIndex - 1, glyph: "<" });
  if (col < 2) gaps.push({ x: MAP_W - 1, y: midY, to: regionIndex + 1, glyph: ">" });
  if (row > 0) gaps.push({ x: midX, y: 0, to: regionIndex + 3, glyph: "∧" });
  if (row < 2) gaps.push({ x: midX, y: MAP_H - 1, to: regionIndex - 3, glyph: "∨" });
  for (const gap of gaps) grid[gap.y][gap.x] = gap.glyph;

  const specials = [];
  if (regionIndex === 0) {
    grid[midY][3] = "G"; // the home gate: start here, return here
    grid[midY - 2][5] = "?"; // the true clue, carved on a standing stone
    specials.push({ kind: "clue", x: 5, y: midY - 2 });
  }
  for (const [gearId, gear] of Object.entries(GEAR)) {
    if (gear.region === regionIndex) {
      const gx = 6 + Math.floor(rng() * 8);
      const gy = 4 + Math.floor(rng() * 5);
      grid[gy][gx] = gear.glyph;
      specials.push({ kind: "gear", gearId, x: gx, y: gy });
    }
  }
  if (regionIndex === 8) {
    // The guarded ground: a ring of the quest's gate tile around the objective.
    const ox = MAP_W - 8;
    const oy = 5;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) grid[oy + dy][ox + dx] = quest.gateTile;
      }
    }
    grid[oy][ox] = quest.objective;
    specials.push({ kind: "objective", x: ox, y: oy });
  }
  if (changed) {
    // The changed pass: storm snow and rockfall rework the ground behind you,
    // and a meltwater channel (~) cuts the low path in the middle regions.
    for (let i = 0; i < 26; i += 1) {
      const x = 1 + Math.floor(rng() * (MAP_W - 2));
      const y = 1 + Math.floor(rng() * (MAP_H - 2));
      if (grid[y][x] === "." || grid[y][x] === ",") grid[y][x] = "❄";
    }
    if (regionIndex === 4 || regionIndex === 3) {
      for (let x = 4; x < MAP_W - 4; x += 1) {
        if (grid[midY + 3][x] === "." || grid[midY + 3][x] === ",") grid[midY + 3][x] = "~";
      }
    }
  }
  return { grid, gaps, specials, name: REGION_NAMES[regionIndex] };
}

/** Tiles no boot may enter; gate tiles are handled by the quest gear instead. */
export const BLOCKING = new Set(["#", "▲", "♣", "♠"]);
export const HAZARD = new Set(["~", "^"]);
