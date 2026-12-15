// Turn rules for When the Mountain Calls. One keyboard turn at a time: the @
// moves (or chooses in an encounter), then every foe acts. Foes telegraph a
// heavy blow with "!" the turn before it lands, so an ordinary encounter is a
// real choice — strike, shove, brace, or eat — never a dice roll in the dark.
import { BLOCKING, GEAR, HAZARD, MAP_H, MAP_W, QUESTS, buildRegion, questForSeed, rngFrom } from "./world.js";

const FOE_KINDS = [
  { glyph: "w", name: "ridge wolf", hp: 6, damage: 2 },
  { glyph: "g", name: "scree goblin", hp: 5, damage: 2 },
  { glyph: "s", name: "snow wraith", hp: 7, damage: 3 },
  { glyph: "k", name: "crag kite", hp: 4, damage: 2 },
];

export function createRun(seed) {
  const questId = questForSeed(seed);
  const quest = QUESTS[questId];
  const run = {
    seed,
    questId,
    quest,
    region: 0,
    x: 4,
    y: Math.floor(MAP_H / 2),
    hp: 16,
    maxHp: 16,
    stamina: 6,
    rations: 2,
    turn: 0,
    gear: new Set(),
    objectiveDone: false,
    changed: false,
    over: false,
    won: false,
    log: [],
    foes: [],
    regions: new Map(),
  };
  enterRegion(run, 0, run.x, run.y);
  log(run, `Seed ${seed}: ${quest.title}. The clue stone (?) stands by the gate.`);
  return run;
}

export function log(run, text) {
  run.log.unshift(text);
  run.log = run.log.slice(0, 5);
}

export function regionData(run, index = run.region) {
  const key = `${index}:${run.changed ? "changed" : "calm"}`;
  if (!run.regions.has(key)) {
    run.regions.set(key, buildRegion(run.seed, index, run.quest, run.changed));
  }
  return run.regions.get(key);
}

function spawnFoes(run, regionIndex) {
  const rng = rngFrom(run.seed * 977 + regionIndex * 331 + (run.changed ? 53 : 0));
  const count = regionIndex === 0 ? 0 : 1 + Math.floor(rng() * 2) + (run.changed ? 1 : 0);
  const foes = [];
  const data = regionData(run, regionIndex);
  for (let i = 0; i < count; i += 1) {
    const kind = FOE_KINDS[Math.floor(rng() * FOE_KINDS.length)];
    let x = 8 + Math.floor(rng() * (MAP_W - 14));
    let y = 3 + Math.floor(rng() * (MAP_H - 6));
    if (BLOCKING.has(data.grid[y][x])) { x = Math.floor(MAP_W / 2) + 4; y = Math.floor(MAP_H / 2); }
    foes.push({ ...kind, x, y, maxHp: kind.hp, intent: false, region: regionIndex });
  }
  return foes;
}

export function enterRegion(run, index, x, y) {
  run.region = index;
  run.x = x;
  run.y = y;
  run.foes = spawnFoes(run, index);
  const data = regionData(run, index);
  log(run, `Region ${index + 1} of 9 — ${data.name}${run.changed ? " (the pass has changed)" : ""}.`);
}

export function tileAt(run, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return "#";
  return regionData(run).grid[y][x];
}

export function foeAt(run, x, y) {
  return run.foes.find((foe) => foe.hp > 0 && foe.x === x && foe.y === y) || null;
}

export function adjacentFoe(run) {
  return run.foes.find(
    (foe) => foe.hp > 0 && Math.abs(foe.x - run.x) + Math.abs(foe.y - run.y) === 1,
  ) || null;
}

function gateBlocked(run, tile) {
  if (tile !== run.quest.gateTile) return false;
  return !run.gear.has(run.quest.gearId);
}

function passable(run, x, y) {
  const tile = tileAt(run, x, y);
  if (BLOCKING.has(tile)) return false;
  if (gateBlocked(run, tile)) return false;
  return true;
}

function hurt(run, amount, why) {
  const softened = run.gear.has("charm") ? Math.max(1, amount - 1) : amount;
  run.hp -= softened;
  log(run, `${why} You take ${softened} damage (${Math.max(0, run.hp)}/${run.maxHp} HP).`);
  if (run.hp <= 0) {
    run.hp = 0;
    run.over = true;
    run.won = false;
    log(run, "Death ends the run. The mountain keeps its secret this time.");
  }
}

function foeTurn(run, braced = false) {
  for (const foe of run.foes) {
    if (foe.hp <= 0 || run.over) continue;
    const dist = Math.abs(foe.x - run.x) + Math.abs(foe.y - run.y);
    if (dist === 1) {
      if (foe.intent) {
        const blow = foe.damage + 2;
        hurt(run, braced ? Math.ceil(blow / 2) : blow,
          `The ${foe.name}'s telegraphed blow lands${braced ? " on your brace" : ""}!`);
        foe.intent = false;
      } else {
        foe.intent = true;
        log(run, `The ${foe.name} winds up (!) — brace, shove it, or finish it next turn.`);
      }
    } else if (dist <= 7 && run.turn % 2 === 0) {
      // Foes close in every other turn, preferring the longer axis.
      const dx = Math.sign(run.x - foe.x);
      const dy = Math.sign(run.y - foe.y);
      const tries = Math.abs(run.x - foe.x) >= Math.abs(run.y - foe.y)
        ? [[foe.x + dx, foe.y], [foe.x, foe.y + dy]]
        : [[foe.x, foe.y + dy], [foe.x + dx, foe.y]];
      for (const [nx, ny] of tries) {
        if (passable(run, nx, ny) && !foeAt(run, nx, ny) && !(nx === run.x && ny === run.y)) {
          foe.x = nx;
          foe.y = ny;
          break;
        }
      }
      foe.intent = false;
    }
  }
}

function endTurn(run, braced = false) {
  run.turn += 1;
  if (!run.over) foeTurn(run, braced);
  run.stamina = Math.min(6, run.stamina + (braced ? 2 : 1));
}

/** Move the @ one tile (or bump a foe, which is a strike). Returns a short code. */
export function move(run, dx, dy) {
  if (run.over) return "over";
  const nx = run.x + dx;
  const ny = run.y + dy;
  const data = regionData(run);
  const gap = data.gaps.find((g) => g.x === nx && g.y === ny);
  if (gap) {
    // Step through the pass into the neighbouring region, mirrored entry.
    const midX = Math.floor(MAP_W / 2);
    const midY = Math.floor(MAP_H / 2);
    const entry = gap.x === 0 ? [MAP_W - 2, midY]
      : gap.x === MAP_W - 1 ? [1, midY]
        : gap.y === 0 ? [midX, MAP_H - 2]
          : [midX, 1];
    enterRegion(run, gap.to, entry[0], entry[1]);
    endTurn(run);
    return "region";
  }
  const foe = foeAt(run, nx, ny);
  if (foe) return choose(run, 1);
  const tile = tileAt(run, nx, ny);
  if (gateBlocked(run, tile)) {
    const gear = GEAR[run.quest.gearId];
    log(run, `The ${run.quest.gateName} bars the way. You need the ${gear.name} (${gear.opens}).`);
    return "blocked";
  }
  if (!passable(run, nx, ny)) {
    log(run, "The mountain says no. That way is blocked.");
    return "blocked";
  }
  run.x = nx;
  run.y = ny;
  if (HAZARD.has(tile)) hurt(run, 1, tile === "~" ? "Meltwater soaks and chills you." : "Loose scree cuts your boots.");
  onStep(run, tile);
  endTurn(run);
  return "moved";
}

function onStep(run, tile) {
  if (tile === "?") log(run, run.quest.clue);
  for (const [gearId, gear] of Object.entries(GEAR)) {
    if (tile === gear.glyph && !run.gear.has(gearId)) {
      run.gear.add(gearId);
      log(run, `Taken: ${gear.name} — ${gear.opens}. Gear shapes the way now.`);
      regionData(run).grid[run.y][run.x] = ".";
    }
  }
  if (tile === run.quest.objective && run.region === 8 && !run.objectiveDone) {
    run.objectiveDone = true;
    run.changed = true;
    run.regions.clear();
    const done = {
      relic: "You seize the Sun Relic! Behind you the pass changes: storm snow, rockfall, meltwater.",
      curse: "You break the Hollow Curse! Behind you the pass changes: storm snow, rockfall, meltwater.",
      beast: "You drive out the Crag Beast! Behind you the pass changes: storm snow, rockfall, meltwater.",
    }[run.questId];
    log(run, done);
    log(run, "Return through the changed pass to the gate G in region 1.");
    // The summit's own foes stir at the noise.
    run.foes = spawnFoes(run, run.region);
  }
  if (tile === "G" && run.region === 0 && run.objectiveDone && !run.over) {
    run.over = true;
    run.won = true;
    log(run, "Home through the changed pass. The mountain called; you answered.");
  }
}

/**
 * The encounter choice — the heart of an ordinary fight:
 * 1 strike, 2 shove toward hazard/high ground, 3 brace, 4 eat a ration.
 */
export function choose(run, option) {
  if (run.over) return "over";
  const foe = adjacentFoe(run);
  if (!foe) {
    if (option === 4) return eatRation(run);
    log(run, "No foe is close enough for that. Move, or wait with .");
    return "none";
  }
  if (option === 1) {
    const highGround = tileAt(run, run.x, run.y) === "^";
    const damage = 3 + (highGround ? 2 : 0);
    foe.hp -= damage;
    log(run, `You strike the ${foe.name} for ${damage}${highGround ? " from high ground (^)" : ""}.`);
    if (foe.hp <= 0) log(run, `The ${foe.name} flees into the rocks. The way is clear.`);
    endTurn(run);
    return "strike";
  }
  if (option === 2) {
    if (run.stamina < 2) {
      log(run, "Too winded to shove (needs 2 stamina). Brace to recover.");
      return "none";
    }
    run.stamina -= 2;
    const dx = Math.sign(foe.x - run.x);
    const dy = Math.sign(foe.y - run.y);
    const tx = foe.x + dx;
    const ty = foe.y + dy;
    const target = tileAt(run, tx, ty);
    if (passable(run, tx, ty) && !foeAt(run, tx, ty)) {
      foe.x = tx;
      foe.y = ty;
      foe.intent = false;
      if (HAZARD.has(target) || target === run.quest.gateTile) {
        foe.hp -= 4;
        log(run, `You shove the ${foe.name} into the ${target === "~" ? "meltwater" : "hazard"} for 4! Its wind-up is ruined.`);
      } else {
        log(run, `You shove the ${foe.name} back a tile and ruin its wind-up. Now you hold the ground.`);
      }
      if (foe.hp <= 0) log(run, `The ${foe.name} is done. The way is clear.`);
    } else {
      foe.hp -= 2;
      foe.intent = false;
      log(run, `You slam the ${foe.name} against the rock for 2 and ruin its wind-up.`);
      if (foe.hp <= 0) log(run, `The ${foe.name} is done. The way is clear.`);
    }
    endTurn(run);
    return "shove";
  }
  if (option === 3) {
    log(run, `You brace behind your pack. The ${foe.name}'s blow will land soft, and you catch your breath.`);
    endTurn(run, true);
    return "brace";
  }
  if (option === 4) return eatRation(run, true);
  return "none";
}

function eatRation(run, inFight = false) {
  if (run.rations <= 0) {
    log(run, "No rations left. The mountain is a thin kitchen.");
    return "none";
  }
  run.rations -= 1;
  const healed = Math.min(6, run.maxHp - run.hp);
  run.hp += healed;
  log(run, `You eat a ration and recover ${healed} HP${inFight ? ", but the foe still acts" : ""}.`);
  endTurn(run);
  return "eat";
}

/** True when the quest gear is in hand and the guarded ground will open. */
export function canOpenGate(run) {
  return run.gear.has(run.quest.gearId);
}

export function wait(run) {
  if (run.over) return "over";
  log(run, "You wait, watching the pass.");
  endTurn(run);
  return "wait";
}

export function outcome(run) {
  if (!run.over) return "";
  return run.won
    ? `Victory in ${run.turn} turns with ${run.hp}/${run.maxHp} HP left. Quest settled, changed pass crossed, gate regained.`
    : `The run ends in region ${run.region + 1} (${regionData(run).name}) after ${run.turn} turns. Death ends the run — climb again with a new seed.`;
}
