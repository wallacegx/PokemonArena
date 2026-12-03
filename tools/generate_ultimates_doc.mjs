#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const POKEDEX_PATH = path.join(ROOT, "public", "assets", "data", "pokedex_pmdo.json");
const MOVES_PATH = path.join(ROOT, "public", "assets", "data", "moves_pmdo.json");
const ULTIMATE_TS_PATH = path.join(ROOT, "src", "core", "UltimateSystem.ts");
const OUT_MD_PATH = path.join(ROOT, "ULTIMATES_POR_LINHA_EVOLUTIVA.md");

const KIND_LABELS = {
  damage: "Dano",
  weather: "Clima",
  heal_ally: "Cura Aliado",
  heal_self: "Cura Própria",
  buff_self: "Buff Próprio",
  buff_team: "Buff Time",
  protect: "Proteção",
  status_enemy: "Status/Debuff",
};

const TARGET_DESCRIPTIONS = {
  nearest: "Inimigo mais próximo (IA básica / padrão).",
  highest_hp: "Inimigo com maior HP absoluto dentro da range (debuffs/status em tanques).",
  farthest: "Inimigo mais distante dentro da range (golpes Dash que mergulham na backline).",
  best_heal_ally: "Aliado ferido seguindo a regra inteligente (não desperdiça cura, menor % HP).",
  strongest_ally: "Aliado (excluindo o usuário) com maior poder ofensivo em até 3 tiles (Helping Hand).",
  nearby_allies: "Usuário + todos os aliados num raio de aura (3–4 tiles).",
  self: "Aplicado no próprio Pokémon (self-buff / self-heal / protect / invocação de clima).",
};

function loadLiveUltimateModule() {
  const result = esbuild.buildSync({
    entryPoints: [ULTIMATE_TS_PATH],
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
    target: "node20",
  });
  const code = result.outputFiles[0].text;
  const mod = { exports: {} };
  const sandbox = {
    module: mod,
    exports: mod.exports,
    require,
    console,
    Map,
    Set,
    Math,
  };
  vm.runInNewContext(code, sandbox, { filename: ULTIMATE_TS_PATH });
  return mod.exports;
}

function extractCuratedDexIds() {
  const src = fs.readFileSync(ULTIMATE_TS_PATH, "utf8");
  const start = src.indexOf("const CURATED_SPECIES_ULTIMATES");
  const end = src.indexOf("const ultimateCache");
  const block = src.slice(start, end);
  const ids = new Set();
  for (const m of block.matchAll(/^\s*(\d+)\s*:/gm)) {
    ids.add(Number(m[1]));
  }
  return ids;
}

function createDbAdapter() {
  const pokedexJson = JSON.parse(fs.readFileSync(POKEDEX_PATH, "utf8"));
  const movesJson = JSON.parse(fs.readFileSync(MOVES_PATH, "utf8"));

  const movesBySlug = new Map();
  for (const mv of Object.values(movesJson.moves)) {
    movesBySlug.set(mv.slug, mv);
  }
  const fallbackMove = movesBySlug.get("tackle") ?? Object.values(movesJson.moves)[0];

  const pokemonByDex = new Map();
  const pokemonBySlug = new Map();
  for (const entry of Object.values(pokedexJson.entries)) {
    pokemonByDex.set(entry.dex_id, entry);
    pokemonBySlug.set(entry.slug, entry);
  }

  const db = {
    movesBySlug,
    pokemonByDex,
    pokemonBySlug,
    getMove(slug) {
      return movesBySlug.get(slug) ?? fallbackMove;
    },
    getPokemon(dexId) {
      return pokemonByDex.get(dexId);
    },
    getFullLevelUpDamagingMoves(dexId) {
      const mon = pokemonByDex.get(dexId);
      if (!mon) return [{ level: 1, move: fallbackMove }];
      const seen = new Set();
      const out = [];
      const sorted = [...mon.learnset.level_up].sort((a, b) => a.level - b.level);
      for (const entry of sorted) {
        if (seen.has(entry.move_slug)) continue;
        const mv = movesBySlug.get(entry.move_slug);
        if (mv && mv.released !== false && mv.base_power > 0 && mv.category !== "Status") {
          seen.add(entry.move_slug);
          out.push({ level: entry.level, move: mv });
        }
      }
      if (out.length === 0) out.push({ level: 1, move: fallbackMove });
      return out;
    },
  };

  return { db, entries: Array.from(pokemonByDex.values()) };
}

function buildEvolutionFamilies(entries) {
  const bySlug = new Map(entries.map((e) => [e.slug, e]));
  const byDex = new Map(entries.map((e) => [e.dex_id, e]));

  const children = new Map(entries.map((e) => [e.dex_id, []]));
  const parents = new Map(entries.map((e) => [e.dex_id, []]));
  const undirected = new Map(entries.map((e) => [e.dex_id, new Set()]));

  for (const mon of entries) {
    for (const promo of mon.promotions ?? []) {
      const target = bySlug.get(promo.result);
      if (!target || target.dex_id === mon.dex_id) continue;
      if (!children.get(mon.dex_id).includes(target.dex_id)) {
        children.get(mon.dex_id).push(target.dex_id);
      }
      if (!parents.get(target.dex_id).includes(mon.dex_id)) {
        parents.get(target.dex_id).push(mon.dex_id);
      }
      undirected.get(mon.dex_id).add(target.dex_id);
      undirected.get(target.dex_id).add(mon.dex_id);
    }
  }

  for (const list of children.values()) list.sort((a, b) => a - b);
  for (const list of parents.values()) list.sort((a, b) => a - b);

  const visited = new Set();
  const families = [];

  const sortedAll = [...entries].sort((a, b) => a.dex_id - b.dex_id);
  for (const startMon of sortedAll) {
    if (visited.has(startMon.dex_id)) continue;

    // Collect connected component
    const comp = [];
    const queue = [startMon.dex_id];
    visited.add(startMon.dex_id);
    while (queue.length > 0) {
      const cur = queue.shift();
      comp.push(cur);
      for (const nb of undirected.get(cur)) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }

    const roots = comp
      .filter((id) => parents.get(id).length === 0)
      .sort((a, b) => a - b);
    if (roots.length === 0) {
      roots.push(Math.min(...comp));
    }

    const ordered = [];
    const seenInTree = new Set();

    function dfs(id, depth) {
      if (seenInTree.has(id)) return;
      seenInTree.add(id);
      ordered.push({ dexId: id, depth, mon: byDex.get(id) });
      for (const ch of children.get(id)) {
        dfs(ch, depth + 1);
      }
    }

    for (const r of roots) {
      dfs(r, 0);
    }
    // Safety catch if cyclic
    for (const id of comp.sort((a, b) => a - b)) {
      if (!seenInTree.has(id)) {
        ordered.push({ dexId: id, depth: 0, mon: byDex.get(id) });
      }
    }

    const minDex = Math.min(...comp);
    const hasBranching = comp.some((id) => children.get(id).length > 1);
    const maxDepth = Math.max(...ordered.map((o) => o.depth));

    families.push({
      minDex,
      gen: genFromDex(minDex),
      ordered,
      hasBranching,
      maxDepth,
    });
  }

  families.sort((a, b) => a.minDex - b.minDex);
  return families;
}

function genFromDex(dexId) {
  if (dexId <= 151) return 1;
  if (dexId <= 251) return 2;
  if (dexId <= 386) return 3;
  if (dexId <= 493) return 4;
  return 5;
}

function padDex(dexId) {
  return `#${String(dexId).padStart(3, "0")}`;
}

function escapeMd(text) {
  return String(text ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function formatRangeAction(spec, db) {
  const mv = db.movesBySlug.get(spec.moveSlug);
  if (spec.kind === "buff_team") {
    return `\`AURA (${spec.auraRadius ?? 3}t)\` • Buff Time`;
  }
  if (spec.kind === "heal_ally") {
    return spec.teamHeal
      ? `\`AURA (${spec.auraRadius ?? 4}t)\` • Cura Aliados`
      : "`ALLIES` • Cura Aliado";
  }
  if (spec.kind === "heal_self" || spec.kind === "buff_self" || spec.kind === "weather" || spec.kind === "protect") {
    return "`SELF` • Próprio";
  }
  if (!mv) return "USER • Status";
  let action = mv.pmdo_hitbox?.action_type?.replace(/Action$/, "") || "Action";
  if (spec.kind === "damage" && action === "Dash" && mv.category === "Special") {
    action = "Wave";
  }
  const range = mv.range || "SELF";
  return `\`${range}\` • ${action}`;
}

function stageLabel(depth, family) {
  if (family.ordered.length === 1) return "Único";
  const prefix = depth === 0 ? "" : depth === 1 ? "↳ " : "↳↳ ";
  return `${prefix}Est. ${depth + 1}`;
}

function main() {
  const { getSpeciesUltimate, ULTIMATE_TARGET_LABELS } = loadLiveUltimateModule();
  const curatedIds = extractCuratedDexIds();
  const { db, entries } = createDbAdapter();
  const families = buildEvolutionFamilies(entries);

  // Verification of 649 coverage
  const seenDex = new Set();
  for (const fam of families) {
    for (const m of fam.ordered) {
      if (seenDex.has(m.dexId)) {
        throw new Error(`Duplicate dex_id ${m.dexId}`);
      }
      seenDex.add(m.dexId);
    }
  }
  if (seenDex.size !== 649) {
    throw new Error(`Expected 649 Pokémon, got ${seenDex.size}`);
  }

  // Resolve all Ultimates & collect statistics
  const targetCounts = {};
  const kindCounts = {};
  let curatedCount = 0;
  let autoCount = 0;

  const mixedLinearFamilies = [];
  const mixedBranchedFamilies = [];

  for (const fam of families) {
    const famKinds = new Set();
    for (const item of fam.ordered) {
      const ult = getSpeciesUltimate(item.dexId, db);
      const isCurated = curatedIds.has(item.dexId);
      item.ult = ult;
      item.isCurated = isCurated;
      if (isCurated) curatedCount++;
      else autoCount++;

      targetCounts[ult.targetMode] = (targetCounts[ult.targetMode] ?? 0) + 1;
      kindCounts[ult.kind] = (kindCounts[ult.kind] ?? 0) + 1;
      famKinds.add(KIND_LABELS[ult.kind] ?? ult.kind);
    }
    fam.distinctKinds = Array.from(famKinds);
    fam.isMixed = fam.ordered.length > 1 && fam.distinctKinds.length > 1;
    if (fam.isMixed) {
      if (fam.hasBranching) mixedBranchedFamilies.push(fam);
      else mixedLinearFamilies.push(fam);
    }
  }

  const lines = [];
  lines.push("# Ultimates Inatas por Linha Evolutiva (National Pokédex #001–#649)");
  lines.push("");
  lines.push(
    "> Documento gerado automaticamente a partir de [`src/core/UltimateSystem.ts`](file:///c:/PokemonArena/src/core/UltimateSystem.ts), [`pokedex_pmdo.json`](file:///c:/PokemonArena/public/assets/data/pokedex_pmdo.json) e [`moves_pmdo.json`](file:///c:/PokemonArena/public/assets/data/moves_pmdo.json)."
  );
  lines.push("");
  lines.push(
    "**Regra de ordenação:** as famílias aparecem na ordem numérica da National Pokédex pelo **menor `#Dex` da família**. Quando uma linha evolutiva começa, ela segue até o fim (incluindo bebês pré-evolução de gerações posteriores, evoluções cross-gen e ramificações como `#133 Eevee` → Vaporeon, Jolteon, Flareon, Espeon, Umbreon, Leafeon, Glaceon), sem repetir nenhum Pokémon depois."
  );
  lines.push("");

  // Resumo Geral
  lines.push("## Resumo Estatístico");
  lines.push("");
  lines.push(`- **Total de Pokémon cobertos:** \`${seenDex.size}\` (Gen 1–5 completo)`);
  lines.push(`- **Total de linhas/famílias evolutivas:** \`${families.length}\``);
  lines.push(`- **Origem das Ultimates:** \`${curatedCount}\` ⭐ Curadas manualmente • \`${autoCount}\` ⚙️ Automáticas`);
  lines.push(
    `- **Famílias com mais de 1 estágio e papéis mistos (⚠️):** \`${mixedLinearFamilies.length}\` linhas lineares + \`${mixedBranchedFamilies.length}\` linhas ramificadas`
  );
  lines.push("");

  lines.push("### Distribuição por Foco (`targetMode`)");
  lines.push("");
  lines.push("| Foco (`targetMode`) | Rótulo na UI | Qtd Pokémon | Regra |");
  lines.push("|---|---|---:|---|");
  for (const mode of Object.keys(ULTIMATE_TARGET_LABELS)) {
    lines.push(
      `| \`${mode}\` | ${ULTIMATE_TARGET_LABELS[mode]} | ${targetCounts[mode] ?? 0} | ${TARGET_DESCRIPTIONS[mode] ?? ""} |`
    );
  }
  lines.push("");

  lines.push("### Distribuição por Papel (`kind`)");
  lines.push("");
  lines.push("| Papel | Qtd Pokémon |");
  lines.push("|---|---:|");
  for (const [k, lbl] of Object.entries(KIND_LABELS)) {
    lines.push(`| **${lbl}** (\`${k}\`) | ${kindCounts[k] ?? 0} |`);
  }
  lines.push("");

  // Quick index of mixed-role linear families for fast review
  lines.push("## Índice Rápido: Linhas Lineares com Papéis Mistos (⚠️)");
  lines.push("");
  lines.push(
    "> Famílias não-ramificadas onde os estágios mudam de categoria (ex.: `Status/Debuff` → `Clima` → `Dano`). Útil para revisar coerência evolutiva!"
  );
  lines.push("");
  for (const fam of mixedLinearFamilies) {
    const chain = fam.ordered
      .map((o) => `${o.mon.name} (*${o.ult.moveName}*: ${KIND_LABELS[o.ult.kind]})`)
      .join(" → ");
    lines.push(`- **${padDex(fam.minDex)}** ${chain}`);
  }
  lines.push("");

  if (mixedBranchedFamilies.length > 0) {
    lines.push("### Linhas Ramificadas com Papéis Mistos (Eevee, Poliwag, Tyrogue, etc.)");
    lines.push("");
    for (const fam of mixedBranchedFamilies) {
      const chain = fam.ordered
        .map((o) => `${o.mon.name} (*${o.ult.moveName}*: ${KIND_LABELS[o.ult.kind]})`)
        .join(" / ");
      lines.push(`- **${padDex(fam.minDex)}** ${chain}`);
    }
    lines.push("");
  }

  // Group families by Gen of minDex
  const GEN_HEADERS = {
    1: "## Geração I — Kanto (Famílias iniciadas entre #001 e #151)",
    2: "## Geração II — Johto (Famílias iniciadas entre #152 e #251)",
    3: "## Geração III — Hoenn (Famílias iniciadas entre #252 e #386)",
    4: "## Geração IV — Sinnoh (Famílias iniciadas entre #387 e #493)",
    5: "## Geração V — Unova (Famílias iniciadas entre #494 e #649)",
  };

  for (const gen of [1, 2, 3, 4, 5]) {
    lines.push(GEN_HEADERS[gen]);
    lines.push("");
    const genFams = families.filter((f) => f.gen === gen);
    for (const fam of genFams) {
      const namesChain =
        fam.ordered.length === 1
          ? `${fam.ordered[0].mon.name} *(Estágio Único)*`
          : fam.hasBranching
            ? `${fam.ordered[0].mon.name} + ${fam.ordered.length - 1} evoluções (Ramificada)`
            : fam.ordered.map((o) => o.mon.name).join(" → ");
      const warnTag = fam.isMixed
        ? ` — ⚠️ Papéis mistos (${fam.distinctKinds.join(" / ")})`
        : fam.ordered.length > 1
          ? ` — ✅ Coerente (${fam.distinctKinds[0]})`
          : "";

      lines.push(`### ${padDex(fam.minDex)} — ${namesChain}${warnTag}`);
      lines.push("");
      lines.push(
        "| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |"
      );
      lines.push("|---|---|---|---|---|---|---|---|---:|---|---|");

      for (const item of fam.ordered) {
        const { mon, ult, depth, isCurated } = item;
        const origLabel = isCurated ? "⭐ Curada" : "⚙️ Auto";
        const kindLabel = KIND_LABELS[ult.kind] ?? ult.kind;
        const targetLabel = `${ULTIMATE_TARGET_LABELS[ult.targetMode] ?? ult.targetMode} (\`${ult.targetMode}\`)`;
        const rangeAct = formatRangeAction(ult, db);
        const typesStr = mon.types.join(" / ");
        lines.push(
          `| ${padDex(mon.dex_id)} | **${escapeMd(mon.name)}** | ${stageLabel(depth, fam)} | ${escapeMd(typesStr)} | **${escapeMd(ult.moveName)}** | ${origLabel} | ${kindLabel} | ${targetLabel} | ${ult.manaCost} | ${rangeAct} | ${escapeMd(ult.description)} |`
        );
      }
      lines.push("");
    }
  }

  fs.writeFileSync(OUT_MD_PATH, lines.join("\n"), "utf8");
  console.log(
    JSON.stringify(
      {
        outPath: OUT_MD_PATH,
        totalPokemon: seenDex.size,
        totalFamilies: families.length,
        curatedCount,
        autoCount,
        mixedLinearCount: mixedLinearFamilies.length,
        mixedBranchedCount: mixedBranchedFamilies.length,
        targetCounts,
        kindCounts,
      },
      null,
      2
    )
  );
}

main();
