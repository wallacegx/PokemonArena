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

    mon.assertClean();
  });
});
