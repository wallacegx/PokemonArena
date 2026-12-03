import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

interface RawDiff {
  difficulty: number;
  label: string;
  sceneKey: string;
  image: string;
  gridWidth: number;
  gridHeight: number;
  walls: Array<{ x: number; y: number }>;
  obstacles?: Array<{ x: number; y: number }>;
  presetEnemies: unknown[];
  encounters: unknown[];
}

interface RawStage {
  id: string;
  name: string;
  subtitle: string;
  isGym: boolean;
  isTrainerBattle?: boolean;
  gen: number;
  hiddenInMapSelector?: boolean;
  capRange?: string;
  capMax?: number;
  requirementStageKey?: string;
  difficulties: RawDiff[];
}

function devMapSaverPlugin(): Plugin {
  return {
    name: "pokemon-arena-dev-map-saver",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__dev/save-maps", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: false, error: "Method not allowed" }));
          return;
        }

        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
              stages?: RawStage[];
            };
            if (!Array.isArray(body.stages)) {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ ok: false, error: "Missing stages array" }));
              return;
            }

            const assetsDir = path.resolve(process.cwd(), "public", "assets");
            const mapsDir = path.resolve(assetsDir, "maps");
            const kantoMapsPath = path.resolve(assetsDir, "data", "kanto_maps.json");
            fs.mkdirSync(mapsDir, { recursive: true });

            const existingRaw = fs.readFileSync(kantoMapsPath, "utf8");
            const eol = existingRaw.includes("\r\n") ? "\r\n" : "\n";
            const existingJson = JSON.parse(existingRaw) as {
              source?: string;
              sceneCount?: number;
              stageCount?: number;
              stages?: RawStage[];
            };

            const existingImageBySceneKey = new Map<string, string>();
            for (const st of existingJson.stages ?? []) {
              for (const d of st.difficulties ?? []) {
                if (d.sceneKey && d.image && !d.image.startsWith("data:") && !d.image.startsWith("__")) {
                  existingImageBySceneKey.set(d.sceneKey, d.image);
                }
              }
            }

            let savedImages = 0;
            let totalScenes = 0;
            const cleanStages: RawStage[] = [];

            for (const st of body.stages) {
              if (!st || st.id === "battle_tower") continue;
              const cleanDiffs: RawDiff[] = [];

              for (const d of st.difficulties ?? []) {
                if (!d || d.image === "__BATTLE_TOWER__") continue;
                let imagePath = d.image;

                if (typeof imagePath === "string" && imagePath.startsWith("data:image/png;base64,")) {
                  const base64 = imagePath.slice("data:image/png;base64,".length);
                  const existingRel = existingImageBySceneKey.get(d.sceneKey);
                  const safeKey = (d.sceneKey || `${st.id}_${d.difficulty}`).replace(/[^A-Za-z0-9_-]/g, "_");
                  const relTarget =
                    existingRel && existingRel.startsWith("maps/") && existingRel.endsWith(".png")
                      ? existingRel
                      : `maps/${safeKey}.png`;

                  const absTarget = path.resolve(assetsDir, relTarget);
                  if (!absTarget.startsWith(mapsDir + path.sep)) {
                    throw new Error(`Invalid map image path: ${relTarget}`);
                  }
                  fs.mkdirSync(path.dirname(absTarget), { recursive: true });
                  fs.writeFileSync(absTarget, Buffer.from(base64, "base64"));
                  imagePath = relTarget.replace(/\\/g, "/");
                  savedImages += 1;
                }

                cleanDiffs.push({
                  ...d,
                  image: imagePath,
                });
                totalScenes += 1;
              }

              if (cleanDiffs.length > 0) {
                cleanStages.push({
                  ...st,
                  difficulties: cleanDiffs,
                });
              }
            }

            const outJson = {
              source: existingJson.source ?? "pokemon-autobattler-arena (FireRed)",
              sceneCount: totalScenes,
              stageCount: cleanStages.length,
              stages: cleanStages,
            };

            const outText = `${JSON.stringify(outJson, null, 2).replace(/\r?\n/g, eol)}${eol}`;
            fs.writeFileSync(kantoMapsPath, outText, "utf8");

            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                ok: true,
                stageCount: cleanStages.length,
                sceneCount: totalScenes,
                savedImages,
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : String(err),
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: "./",
  publicDir: "public",
  plugins: [devMapSaverPlugin()],
  server: {
    port: 5173,
    strictPort: true,
  },
});
