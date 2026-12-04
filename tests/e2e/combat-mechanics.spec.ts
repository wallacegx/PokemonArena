import { expect, test } from "@playwright/test";
import {
  attachHealthMonitors,
  bootApp,
  loadDevStage,
  openUnitStatusModal,
  startAndSpeedUpBattle,
} from "./helpers";

test.describe("Mecânicas de Combate, Clima, Abilities, Ultimates & Ditto", () => {
  test("5. Clima Sol + Sinergias + Intimidate + Dash (dev_sun_synergy)", async ({ page }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Clima Sol + Sinergias");

    await startAndSpeedUpBattle(page, 2);

    await expect(page.locator(".battle-weather-badge")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".unit-stage-chip").first()).toBeVisible({ timeout: 10_000 });
    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });

    mon.assertClean();
  });

  test("6. Fogo Amigo + AoE + Levitate + Sturdy + Wonder Guard (dev_friendly_fire_aoe)", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Fogo Amigo + AoE");

    await startAndSpeedUpBattle(page, 2);
    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });

    mon.assertClean();
  });

  test("7. Areia vs Granizo + Lava Plume + Magic Guard (dev_weather_clash)", async ({ page }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Areia vs Granizo");

    await startAndSpeedUpBattle(page, 2);
    await expect(page.locator(".battle-weather-badge")).toBeVisible({ timeout: 10_000 });
    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });

    mon.assertClean();
  });

  test("8. Ultimates + Barra de Energia + Stage Pills + StatusModal ao vivo", async ({ page }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Ultimates + Barra de Energia");

    // Abre StatusModal de um aliado na arena antes de iniciar a luta
    const statusWin = await openUnitStatusModal(page, page.locator(".unit-hud.is-ally"));
    const liveStrip = statusWin.locator(".status-live-strip");

    // Inicia em 2x para ativar e observar os ticks ao vivo no StatusModal e stage pills na arena
    await startAndSpeedUpBattle(page, 1);
    await expect(liveStrip).toBeVisible({ timeout: 8_000 });

    const t1 = (await liveStrip.textContent()) ?? "";
    await page.waitForTimeout(450);
    const t2 = (await liveStrip.textContent()) ?? "";
    expect(t2).not.toBe(t1);

    await expect(page.locator(".unit-stage-chip").first()).toBeVisible({ timeout: 12_000 });

    // Acelera para 4x para concluir rápido
    const speedBtn = page.getByRole("button", { name: /Speed:/ });
    if (await speedBtn.isVisible()) {
      await speedBtn.click();
    }

    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });
    mon.assertClean();
  });

  test("9. Ditto Transform em alcance melee (anda 1 tile e copia Charizard/Gyarados)", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Ditto Transform");

    await expect(
      page.locator(".unit-hud.is-ally .unit-micro-plate .unit-micro-label").first()
    ).toBeVisible();

    await startAndSpeedUpBattle(page, 1);

    await page.waitForFunction(
      () => {
        const allyNames = Array.from(document.querySelectorAll(".unit-hud.is-ally .unit-name")).map(
          (el) => el.textContent?.trim() ?? ""
        );
        return allyNames.includes("Charizard") || allyNames.includes("Gyarados");
      },
      undefined,
      { timeout: 15_000 }
    );

    mon.assertClean();
  });

  test("14. Mecânicas Especiais: Leech Seed real, Trap DoT, Shadow Force, Magnitude & Recharge", async ({
    page,
  }) => {
    test.setTimeout(75_000);
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Mecânicas Especiais");

    await startAndSpeedUpBattle(page, 2);
    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 55_000 });

    await page.getByRole("button", { name: "📊 Relatório" }).click();
    const reportModal = page.locator(".modal-card").last();
    await expect(reportModal).toBeVisible();
    await expect(reportModal.getByText(/Venusaur/).first()).toBeVisible();

    mon.assertClean();
  });
});
