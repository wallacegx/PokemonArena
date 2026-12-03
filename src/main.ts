import { gameDb } from "./core/GameDatabase";
import { playerData } from "./core/PlayerData";
import { wakeLockManager } from "./core/WakeLockManager";
import "./styles.css";
import { AppShell } from "./ui/AppShell";

async function bootstrap(): Promise<void> {
  wakeLockManager.init();

  const root = document.getElementById("app");
  if (!root) throw new Error("#app container not found");

  root.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;height:100%;color:#f5c221;font-size:18px;">
      Carregando dados Pokémon Mystery Dungeon...
    </div>
  `;

  await gameDb.load();
  playerData.init(gameDb);

  const app = new AppShell(root);
  app.mount();
}

void bootstrap();
