// Keyboard wiring and screenshot staging. Every key is one turn of the real
// rules in state.js; ?shot= scenes set up a real run mid-story (quest at the
// gate, an encounter choice, the changed pass on the way back, the outcome).
import { cue } from "./audio.js";
import { renderMap, renderPanel } from "./render.js";
import { choose, createRun, enterRegion, log, move, wait } from "./state.js";

const els = {
  map: document.getElementById("map"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayText: document.getElementById("overlay-text"),
  again: document.getElementById("again"),
  questTitle: document.getElementById("quest-title"),
  questText: document.getElementById("quest-text"),
  clueText: document.getElementById("clue-text"),
  seed: document.getElementById("seed"),
  region: document.getElementById("region"),
  hp: document.getElementById("hp"),
  hpBar: document.getElementById("hp-bar"),
  stamina: document.getElementById("stamina"),
  rations: document.getElementById("rations"),
  turn: document.getElementById("turn"),
  gear: document.getElementById("gear"),
  choiceCard: document.getElementById("choice-card"),
  choiceText: document.getElementById("choice-text"),
  log: document.getElementById("log"),
  status: document.getElementById("status"),
};

const params = new URLSearchParams(location.search);
let seed = Number(params.get("seed")) || 20261217;
let run = createRun(seed);

function draw() {
  els.map.innerHTML = renderMap(run);
  renderPanel(run, els);
}

function act(code) {
  if (code === "region") cue("region");
  else if (code === "strike" || code === "shove" || code === "brace") cue(code);
  draw();
}

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  Q: [-1, -1], E: [1, -1], Z: [-1, 1], C: [1, 1],
};

window.addEventListener("keydown", (event) => {
  if (run.over && (event.key === "Enter" || event.key === "n" || event.key === "N")) {
    seed += 1;
    run = createRun(seed);
    draw();
    event.preventDefault();
    return;
  }
  if (MOVES[event.key]) {
    const [dx, dy] = MOVES[event.key];
    act(move(run, dx, dy));
  } else if (["1", "2", "3", "4"].includes(event.key)) {
    act(choose(run, Number(event.key)));
  } else if (event.key === ".") {
    act(wait(run));
  } else if (event.key === "n" || event.key === "N") {
    seed += 1;
    run = createRun(seed);
    draw();
  } else if (event.key === "g" || event.key === "G") {
    // Gear is taken by stepping on it; g re-reads the ground for the log.
    log(run, "You check the ground at your feet. Gear (r/l/a/c) is taken by stepping onto it.");
    draw();
  } else {
    return;
  }
  event.preventDefault();
});

els.again.addEventListener("click", () => {
  seed += 1;
  run = createRun(seed);
  draw();
});

/** Stage a real run at a story beat for the screenshots. */
function stageShot(name) {
  run = createRun(20261217); // a relic seed: questForSeed picks "relic"
  if (name === "quest") {
    move(run, 1, 0);
    move(run, 0, -1);
    log(run, "The clue stone (?) is true: north-east, past a chasm, and a rope will serve.");
  } else if (name === "encounter") {
    run.gear.add("rope");
    enterRegion(run, 4, 16, 9);
    run.turn = 41;
    run.hp = 12;
    run.foes = [{
      glyph: "w", name: "ridge wolf", hp: 6, maxHp: 6, damage: 2,
      x: 17, y: 9, intent: true, region: 4,
    }, {
      glyph: "g", name: "scree goblin", hp: 5, maxHp: 5, damage: 2,
      x: 22, y: 6, intent: false, region: 4,
    }];
    log(run, "The ridge wolf winds up (!) — brace, shove it toward the meltwater, or finish it.");
    log(run, "Ordinary encounter, real choice: strike, shove, brace, or eat.");
  } else if (name === "return") {
    run.gear.add("rope");
    run.gear.add("charm");
    run.objectiveDone = true;
    run.changed = true;
    run.regions.clear();
    enterRegion(run, 4, 16, 9);
    run.turn = 96;
    run.hp = 9;
    log(run, "The pass has changed behind you: storm snow (❄), meltwater (~), more foes.");
    log(run, "Relic in your pack. Return west and south to the gate G.");
  } else if (name === "end") {
    run.gear.add("rope");
    run.objectiveDone = true;
    run.changed = true;
    run.regions.clear();
    enterRegion(run, 0, 3, 9);
    run.turn = 128;
    run.hp = 7;
    run.over = true;
    run.won = true;
    log(run, "Home through the changed pass. The mountain called; you answered.");
  }
  draw();
}

const shot = params.get("shot");
if (shot) stageShot(shot);
else draw();
