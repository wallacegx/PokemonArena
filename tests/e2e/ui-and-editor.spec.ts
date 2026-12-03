import { expect, test } from "@playwright/test";
import {
  assertImagesLoaded,
  attachHealthMonitors,
  bootApp,
  closeTopModal,
  loadDevStage,
} from "./helpers";

test.describe("UI, Modais Principais, Editor de Mapas & Preview Tático", () => {
  test("1. Boot limpo + zero imagens quebradas + zero HTTP >= 400", async ({ page }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);

    await expect(page.getByRole("button", { name: "Criar Mapa" })).toBeVisible();
    await expect(page.getByRole("button", { name: "👁️ Focos" })).toBeVisible();
    await assertImagesLoaded(page);
    mon.assertClean();
  });

  test("2. Modais principais (Itens, Held Items + Reativos, Loja, Pokédex, Fusão)", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);

    // Itens
    await page.getByRole("button", { name: /Itens$/ }).click();
    await expect(page.locator(".modal-card").last()).toBeVisible();
    await assertImagesLoaded(page, ".modal-card");
    await closeTopModal(page);

    // Held Items + aba Reativos
    await page.getByRole("button", { name: /Held Items/ }).click();
    const heldCard = page.locator(".modal-card").last();
    await expect(heldCard).toBeVisible();
    await heldCard.getByRole("button", { name: "Reativos" }).click();
    await assertImagesLoaded(page, ".modal-card");
    await closeTopModal(page);

    // Loja
    await page.getByRole("button", { name: /Loja/ }).click();
    await expect(page.locator(".modal-card").last()).toBeVisible();
    await assertImagesLoaded(page, ".modal-card");
    await closeTopModal(page);

    // Pokédex (busca por número #025 + detalhes do inicial capturado)
    await page.getByRole("button", { name: /Pokédex/ }).click();
    const dexCard = page.locator(".modal-card").last();
    await expect(dexCard).toBeVisible();
    const dexSearch = page.locator("#pokedex-search-input");
    await expect(dexSearch).toBeVisible();
    await dexSearch.fill("25");
    await expect(dexCard.getByText(/#025/).first()).toBeVisible();
    await assertImagesLoaded(page, ".modal-card");
    await closeTopModal(page);

    // Fusão overlay toggle
    const fusionBtn = page.getByRole("button", { name: /Fusão/ });
    await fusionBtn.click();
    await expect(fusionBtn).toHaveClass(/active/);
    await fusionBtn.click();
    await expect(fusionBtn).not.toHaveClass(/active/);

    mon.assertClean();
  });

  test("3. Editor de Mapas: Props Coringa (146 props) e Tilesets PMDO (20 biomas)", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);

    await page.getByRole("button", { name: "Criar Mapa" }).click();
    const editorCard = page.locator(".modal-card-wide");
    await expect(editorCard).toBeVisible();
    await editorCard.getByRole("button", { name: "🎨 Mapa & Tileset" }).click();

    await expect(page.locator("#map-editor-source-picker option").first()).toBeAttached({
      timeout: 10_000,
    });

    // Props Coringa -> ativa Layer 2 Objetos automaticamente
    await editorCard.getByRole("button", { name: "🪨 Props Coringa" }).click();
    await expect(editorCard.getByRole("button", { name: "🌳 Objetos (Cam. 2)" })).toHaveClass(
      /btn-accent/
    );
    await expect(editorCard.getByRole("button", { name: /Pedras & Caverna/ })).toBeVisible();
    await expect(editorCard.getByRole("button", { name: /Gelo & Cristais/ })).toBeVisible();
    await expect(editorCard.getByRole("button", { name: /Cercas, Caixas & Placas/ })).toBeVisible();

    await page.waitForFunction(() => {
      const canvases = Array.from(
        document.querySelectorAll(".modal-card-wide canvas")
      ) as HTMLCanvasElement[];
      return canvases.some((c) => c.width === 256 && c.height === 640);
    });

    // Aba PMDO -> lista >= 19 biomas compactados
    await editorCard.getByRole("button", { name: "🌀 PMDO" }).click();
    const pmdoCount = await page.locator("#map-editor-source-picker option").count();
    expect(pmdoCount).toBeGreaterThanOrEqual(19);
    await page.waitForFunction(() => {
      const canvases = Array.from(
        document.querySelectorAll(".modal-card-wide canvas")
      ) as HTMLCanvasElement[];
      return canvases.some((c) => c.width === 384 && c.height >= 192);
    });

    mon.assertClean();
  });

  test("4. Preview Tático na Preparação (hover + toggle 👁️ Focos + oculta na batalha)", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);
    await loadDevStage(page, "Ultimates + Barra de Energia");

    const focusBtn = page.getByRole("button", { name: "👁️ Focos" });
    await expect(focusBtn).toBeVisible();
    await expect(focusBtn).toHaveClass(/btn-card/);

    await focusBtn.click();
    await expect(focusBtn).toHaveClass(/btn-accent/);

    const canvasBox = await page.locator("#phaser-mount canvas").boundingBox();
    expect(canvasBox).not.toBeNull();
    if (canvasBox) {
      await page.mouse.move(
        canvasBox.x + canvasBox.width * (4.5 / 15),
        canvasBox.y + canvasBox.height * (5.5 / 11)
      );
      await page.waitForTimeout(150);
    }

    await focusBtn.click();
    await expect(focusBtn).toHaveClass(/btn-card/);

    await page.getByRole("button", { name: "Iniciar Batalha" }).click();
    await expect(focusBtn).toBeHidden();

    mon.assertClean();
  });
});
