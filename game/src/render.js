// Rendering the ASCII pass: one coloured glyph per tile in a <pre>, the quest
// panel always naming seed, region, quest, clue and gear, and the encounter
// card spelling out the tactical choice whenever a foe is close.
import { GEAR, MAP_H, MAP_W } from "./world.js";
import { adjacentFoe, outcome, regionData } from "./state.js";

function tileClass(run, tile, x, y) {
  if (x === run.x && y === run.y) return "player";
  const foe = run.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
  if (foe) return foe.intent ? "foe-intent" : "foe";
  if (tile === "#") return "wall";
  if (tile === "♣" || tile === "♠") return "tree";
  if (tile === "~") return "water";
  if (tile === "^" || tile === "▲") return "hazard";
  if (tile === run.quest.gateTile) return "gate-tile";
  if (tile === run.quest.objective && run.region === 8) return "quest";
  if (Object.values(GEAR).some((g) => g.glyph === tile)) return "gear";
  if (tile === "?" || tile === "G" || tile === "<" || tile === ">" || tile === "∧" || tile === "∨") return "clue";
  if (tile === "❄" && run.changed) return "changed";
  return "ground";
}

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderMap(run) {
  const data = regionData(run);
  const rows = [];
  for (let y = 0; y < MAP_H; y += 1) {
    let row = "";
    for (let x = 0; x < MAP_W; x += 1) {
      const foe = run.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
      let glyph = data.grid[y][x];
      if (x === run.x && y === run.y) glyph = "@";
      else if (foe) glyph = foe.intent ? "!" : foe.glyph;
      row += `<span class="${tileClass(run, data.grid[y][x], x, y)}">${escapeHtml(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join("\n");
}

export function renderPanel(run, els) {
  const data = regionData(run);
  els.questTitle.textContent = `Quest — ${run.quest.title}${run.objectiveDone ? " (settled: return to G)" : ""}`;
  els.questText.textContent = run.quest.text;
  els.clueText.textContent = run.quest.clue;
  els.seed.textContent = String(run.seed);
  els.region.textContent = `${run.region + 1} of 9 · ${data.name}${run.changed ? " · CHANGED" : ""}`;
  els.hp.textContent = `${run.hp} / ${run.maxHp}`;
  els.hpBar.style.width = `${Math.max(0, (run.hp / run.maxHp) * 100)}%`;
  els.stamina.textContent = `${run.stamina} / 6`;
  els.rations.textContent = String(run.rations);
  els.turn.textContent = String(run.turn);
  els.gear.innerHTML = Object.entries(GEAR).map(([id, gear]) => {
    const have = run.gear.has(id);
    const needed = run.quest.gearId === id ? " ★ quest gear" : "";
    return `<li class="${have ? "have" : "lack"}">${have ? "✓" : "·"} ${gear.glyph} ${gear.name} — ${gear.opens}${needed}</li>`;
  }).join("");
  const foe = adjacentFoe(run);
  els.choiceCard.style.outline = foe && foe.intent ? "2px solid #ff5d6c" : "";
  els.choiceText.textContent = foe
    ? `A ${foe.name} (${foe.glyph}, ${foe.hp}/${foe.maxHp} HP) is beside you${foe.intent ? " and winding up a heavy blow (!)" : ""}. ` +
      `Ground under you: ${data.grid[run.y][run.x] === "^" ? "high ground (^) — strikes hit harder" : "ordinary"}. Choose 1–4:`
    : "No foe is close. Move with the arrow keys or WASD (QEZC for diagonals). Foes that wind up (!) hit hard next turn.";
  els.log.innerHTML = run.log.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("");
  els.status.textContent = run.over
    ? outcome(run)
    : run.objectiveDone
      ? "Quest settled — return through the changed pass to gate G."
      : `Region ${run.region + 1} of 9 · ${run.quest.title}.`;
  if (run.over) {
    els.overlayTitle.textContent = run.won ? "The mountain lets you go" : "The run ends here";
    els.overlayText.textContent = outcome(run);
    els.overlay.hidden = false;
  } else {
    els.overlay.hidden = true;
  }
}
