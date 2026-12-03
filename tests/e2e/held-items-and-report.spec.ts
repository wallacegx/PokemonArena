import { expect, test } from "@playwright/test";
import {
  assertImagesLoaded,
  attachHealthMonitors,
  bootApp,
  loadDevStage,
  openUnitStatusModal,
  startAndSpeedUpBattle,
} from "./helpers";

test.describe("Held Items, Geometria de HUD & Relatório de Batalha", () => {
  test("10. Held Items Lote 1: badges sem overlap + .is-spent + Relatório Completo", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Held Items Reativos (");

    // Pré-batalha: badges e ícones carregados sem overlap sobre a barra de HP
    expect(await page.locator(".unit-held-badge").count()).toBeGreaterThanOrEqual(4);
    await assertImagesLoaded(page, "#arena-hud-overlay");

    const overlapViolations = await page.evaluate(() => {
      const violations: string[] = [];
      for (const hud of Array.from(document.querySelectorAll(".unit-hud"))) {
        const hp = hud.querySelector(".unit-hp-track");
        if (!hp) continue;
        const hpRect = hp.getBoundingClientRect();
        for (const badge of Array.from(hud.querySelectorAll(".unit-held-badge"))) {
          const bRect = badge.getBoundingClientRect();
          const overlaps = !(
            bRect.bottom <= hpRect.top + 1 ||
            bRect.top >= hpRect.bottom - 1 ||
            bRect.right <= hpRect.left + 1 ||
            bRect.left >= hpRect.right - 1
          );
          if (overlaps) {
            violations.push(hud.textContent?.trim() ?? "unit-hud");
          }
        }
      }
      return violations;
    });
    expect(overlapViolations, `HUD overlap detected: ${overlapViolations.join(", ")}`).toEqual([]);

    // Inicia em 2x para capturar item consumível ficando .is-spent durante o combate
    await startAndSpeedUpBattle(page, 1);
    await page.locator(".unit-held-badge.is-spent").first().waitFor({ state: "attached", timeout: 15_000 });

    // Acelera para 4x e abre o Relatório
    const speedBtn = page.getByRole("button", { name: /Speed:/ });
    if (await speedBtn.isVisible()) {
      await speedBtn.click();
    }

    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });
    await page.getByRole("button", { name: "📊 Relatório" }).click();

    const reportModal = page.locator(".modal-card").last();
    await expect(reportModal).toBeVisible();
    await expect(reportModal.locator(".report-seg-bar").first()).toBeVisible();
    await expect(reportModal.locator(".report-breakdown-box").first()).toBeVisible();
    await expect(reportModal.locator(".report-fate-pill").first()).toBeVisible();
    await expect(reportModal.getByText(/Derrotado por:/).first()).toBeVisible();

    mon.assertClean();
  });

  test("11. Held Items Lote 2: Crit, Quick Claw, King's Rock, Orbs, White Herb, Big Root, Bright Powder", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Held Items Reativos II");

    await startAndSpeedUpBattle(page, 2);
    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });

    mon.assertClean();
  });

  test("12. Held Items Lote 3: Quebra-Imunidade, Pedras de Clima & Inspeção de Held Item Inimigo", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Quebra-Imunidade & Pedras de Clima");

    // Inimigo Rhydon deve exibir badge de Held Item na arena e card somente-leitura no StatusModal
    const enemyHeldHud = page.locator(".unit-hud.is-enemy").filter({
      has: page.locator(".unit-held-badge"),
    });
    await expect(enemyHeldHud.first()).toBeVisible();

    const enemyWin = await openUnitStatusModal(page, enemyHeldHud);
    await expect(enemyWin).toHaveClass(/is-enemy/);
    await expect(enemyWin.getByText(/Held Item/).first()).toBeVisible();
    await enemyWin.locator(".status-float-header button").click();

    await startAndSpeedUpBattle(page, 2);
    await page.getByText("🧪 Resultado do Teste Dev").waitFor({ state: "visible", timeout: 30_000 });

    mon.assertClean();
  });
});
