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

    // Aba Paredes & Obstáculos -> alterna pincel ciano, pinta no grid e persiste obstacles
    await editorCard.getByRole("button", { name: "🧱 Paredes & Obst." }).click();
    await expect(editorCard.getByRole("button", { name: /Parede \(Vermelho\)/ })).toBeVisible();
    const obsBrushBtn = editorCard.getByRole("button", { name: /Obstáculo \(Ciano\)/ });
    await expect(obsBrushBtn).toBeVisible();
    await obsBrushBtn.click();
    await expect(obsBrushBtn).toHaveClass(/btn-accent/);

    const arenaCanvas = editorCard.locator("canvas").first();
    const cBox = await arenaCanvas.boundingBox();
    expect(cBox).not.toBeNull();
    if (cBox) {
      await page.mouse.click(cBox.x + cBox.width * (7.5 / 15), cBox.y + cBox.height * (5.5 / 11));
    }
    await expect(editorCard.getByText(/1 obst\./)).toBeVisible();
    await editorCard.getByRole("button", { name: "Salvar & Aplicar" }).click();

    const savedHasObstacle = await page.evaluate(() => {
      const raw = localStorage.getItem("pokemon_arena_custom_maps_v1");
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Record<string, { obstacles?: Array<{ x: number; y: number }> }>;
      return Object.values(parsed).some((ov) => Array.isArray(ov.obstacles) && ov.obstacles.length >= 1);
    });
    expect(savedHasObstacle).toBe(true);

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

  test("5. Seletor de Mapas: submenu de regiões, sem header redundante e layout desacoplado", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);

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
        viridian_forest_1: true,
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
    await expect(mapModal.locator(".map-region-card")).toHaveCount(5);
    await assertImagesLoaded(page, ".map-selector-modal");

    // Entra na região Kanto
    await mapModal.locator(".map-region-card", { hasText: "Kanto" }).click();
    await expect(mapModal.locator(".map-selector-layout")).toBeVisible();
    await assertImagesLoaded(page, ".map-selector-modal");

    const canvasBox = await mapModal.locator(".map-stage-canvas-box").boundingBox();
    const diffRowBox = await mapModal.locator(".map-diff-row").boundingBox();
    const encColBox = await mapModal.locator(".map-encounters-col").boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(diffRowBox).not.toBeNull();
    expect(encColBox).not.toBeNull();

    expect(diffRowBox!.y + diffRowBox!.height).toBeLessThanOrEqual(canvasBox!.y + 2);
    expect(encColBox!.x).toBeGreaterThanOrEqual(canvasBox!.x + canvasBox!.width - 2);

    // Volta para regiões e fecha pelo Voltar inferior
    await mapModal.getByRole("button", { name: "← Regiões" }).click();
    await expect(mapModal.locator(".map-regions-view")).toBeVisible();
    await mapModal.getByRole("button", { name: "Voltar" }).click();
    await expect(mapModal).toBeHidden();
    mon.assertClean();
  });

  test("6. Banco: clique abre StatusModal (sem menu ⋮), barrinha de XP visível e Vender com confirmação", async ({
    page,
  }) => {
    const mon = attachHealthMonitors(page);
    await bootApp(page);

    // Prepara 2 Pokémon no banco (1 com 50% de XP e 1 extra para liberar venda)
    await page.evaluate(() => {
      const raw = localStorage.getItem("pokemon_arena_pmd_save_v1");
      const data = raw ? JSON.parse(raw) : {};
      const baseMon = data.roster?.[0] ?? {
        uniqueId: "mon_1",
        dexId: 25,
        currentLevel: 5,
        currentXp: 0,
        nature: "Hardy",
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        basicMoveSlug: "quick_attack",
        unlockedMoves: ["quick_attack"],
        heldItemIds: [],
      };
      data.roster = [
        { ...baseMon, uniqueId: "test_mon_fav", isFavorite: true, currentXp: 250 },
        { ...baseMon, uniqueId: "test_mon_sell", dexId: 1, isFavorite: false, currentXp: 120 },
      ];
      localStorage.setItem("pokemon_arena_pmd_save_v1", JSON.stringify(data));
    });
    await bootApp(page);

    await expect(page.locator(".slot-menu-btn")).toHaveCount(0);
    await expect(page.locator(".roster-slot .slot-xp-track")).toHaveCount(2);

    // Clique no primeiro slot (favorito) abre StatusModal e protege venda
    await page.locator(".roster-slot").first().click();
    const statusWin = page.locator(".status-float-win").last();
    await expect(statusWin).toBeVisible();
    const sellBtn = statusWin.locator(".status-sell-btn");
    await expect(sellBtn).toBeDisabled();
    await expect(sellBtn).toHaveText(/Favorito/);

    // Desfavorita no ♥ dentro do StatusModal -> libera botão Vender
    await statusWin.locator(".status-top-fav-btn").click();
    await expect(sellBtn).toBeEnabled();
    await expect(sellBtn).toHaveText(/Vender/);

    // Vender abre modal de confirmação e remove do banco ao confirmar
    await sellBtn.click();
    const confirmCard = page.locator(".modal-card").last();
    await expect(confirmCard).toBeVisible();
    await expect(confirmCard.getByText("Vender Pokémon")).toBeVisible();
    await confirmCard.getByRole("button", { name: "Sim, Vender" }).click();

    await expect(statusWin).toBeHidden();
    await expect(page.locator(".roster-slot")).toHaveCount(1);
    mon.assertClean();
  });
});
