import { expect, test } from "@playwright/test";
import {
  attachHealthMonitors,
  bootApp,
  loadDevStage,
  openUnitStatusModal,
} from "./helpers";

test.describe("Mobile Landscape HUD, Touch UX & PWA", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test("13. Mobile Landscape: rail lateral, PWA manifest, gaveta StatusModal e layout estável na batalha", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);

    // PWA manifest & SVG icon servidos corretamente
    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as {
      display?: string;
      orientation?: string;
    };
    expect(manifestJson.display).toBe("fullscreen");
    expect(manifestJson.orientation).toBe("landscape");

    await bootApp(page);

    // Top-bar vira menu lateral esquerdo aproveitando a largura extra sem criar gaps na arena
    const topBarBox = await page.locator(".top-bar").boundingBox();
    expect(topBarBox).not.toBeNull();
    expect(topBarBox!.width).toBeGreaterThanOrEqual(52);
    expect(topBarBox!.width).toBeLessThanOrEqual(160);
    expect(topBarBox!.height).toBeGreaterThanOrEqual(340);

    const bootCanvasBox = await page.locator("#phaser-mount canvas").boundingBox();
    expect(bootCanvasBox).not.toBeNull();
    expect(bootCanvasBox!.height).toBeGreaterThanOrEqual(340);

    // Carrega fase com aliados e verifica gaveta lateral direita do StatusModal
    await loadDevStage(page, "Ultimates + Barra de Energia");
    const prepCanvasBox = await page.locator("#phaser-mount canvas").boundingBox();
    expect(prepCanvasBox).not.toBeNull();

    const statusWin = await openUnitStatusModal(page, page.locator(".unit-hud.is-ally"));
    const winBox = await statusWin.boundingBox();
    expect(winBox).not.toBeNull();
    expect(winBox!.x + winBox!.width).toBeGreaterThanOrEqual(820);
    await statusWin.locator(".status-float-close").click();
    await expect(statusWin).toBeHidden();

    // Iniciar Batalha mantém o layout estável (sem ocultar o banco nem criar faixas pretas laterais)
    await page.getByRole("button", { name: "Iniciar Batalha" }).click();
    await expect(page.locator(".app-shell")).toHaveClass(/is-battle-active/);
    await expect(page.locator(".roster-panel")).toBeVisible();
    await expect(page.getByRole("button", { name: /Speed:/ })).toBeVisible();

    const battleCanvasBox = await page.locator("#phaser-mount canvas").boundingBox();
    const arenaWrapperBox = await page.locator(".arena-wrapper").boundingBox();
    expect(battleCanvasBox).not.toBeNull();
    expect(arenaWrapperBox).not.toBeNull();
    expect(Math.abs(battleCanvasBox!.width - prepCanvasBox!.width)).toBeLessThanOrEqual(4);
    expect(arenaWrapperBox!.width - battleCanvasBox!.width).toBeLessThanOrEqual(24);

    // Seletor de Mapas no Mobile Landscape: pills >= 34px e zero sobreposição sobre o mapa
    await page.evaluate(() => {
      const raw = localStorage.getItem("pokemon_arena_pmd_save_v1");
      const data = raw ? JSON.parse(raw) : {};
      data.isInTutorial = false;
      data.mapCleared = {
        ...(data.mapCleared || {}),
        tutorial_1: true,
        rota_1_1: true,
        viridian_gym_1: true,
        rota_2_1: true,
        rota_22_1: true,
      };
      data.currentMapId = "viridian_forest";
      data.currentDifficulty = 1;
      localStorage.setItem("pokemon_arena_pmd_save_v1", JSON.stringify(data));
    });
    await bootApp(page);
    await page.getByRole("button", { name: /Selecionar Mapa/ }).click();
    const mapModal = page.locator(".modal-card.map-selector-modal");
    await expect(mapModal).toBeVisible();
    await expect(mapModal.locator(".modal-header")).toBeHidden();
    await expect(mapModal.locator(".map-regions-view")).toBeVisible();
    await mapModal.locator(".map-region-card", { hasText: "Kanto" }).click();
    await expect(mapModal.locator(".map-selector-layout")).toBeVisible();
    const diffPillBox = await mapModal.locator(".map-diff-pill").first().boundingBox();
    const mapCanvasBox = await mapModal.locator(".map-stage-canvas-box").boundingBox();
    const encColBox = await mapModal.locator(".map-encounters-col").boundingBox();
    expect(diffPillBox).not.toBeNull();
    expect(mapCanvasBox).not.toBeNull();
    expect(encColBox).not.toBeNull();
    expect(diffPillBox!.height).toBeGreaterThanOrEqual(34);
    expect(encColBox!.x).toBeGreaterThanOrEqual(mapCanvasBox!.x + mapCanvasBox!.width - 2);
    await mapModal.getByRole("button", { name: "Voltar" }).click();
    await expect(mapModal).toBeHidden();

    // Banco no Mobile Landscape: barrinha de XP visível e clique no slot abre gaveta StatusModal com Vender
    await expect(page.locator(".slot-menu-btn")).toHaveCount(0);
    await expect(page.locator(".roster-slot .slot-xp-track").first()).toBeVisible();
    await page.locator(".roster-slot").first().click();
    const benchWin = page.locator(".status-float-win").last();
    await expect(benchWin).toBeVisible();
    const sellBox = await benchWin.locator(".status-sell-btn").boundingBox();
    const drawerBox = await benchWin.boundingBox();
    expect(sellBox).not.toBeNull();
    expect(drawerBox).not.toBeNull();
    expect(sellBox!.x + sellBox!.width).toBeLessThanOrEqual(drawerBox!.x + drawerBox!.width + 1);
    await benchWin.locator(".status-float-close").click();
    await expect(benchWin).toBeHidden();

    mon.assertClean();
  });
});
