import { expect, type Locator, type Page } from "@playwright/test";

export function attachHealthMonitors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedHttp: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(String(err));
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      failedHttp.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    assertClean() {
      expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(" | ")}`).toEqual([]);
      expect(failedHttp, `Failed HTTP responses: ${failedHttp.join(" | ")}`).toEqual([]);
    },
  };
}

export async function bootApp(page: Page): Promise<void> {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("#phaser-mount canvas").waitFor({ state: "visible", timeout: 20_000 });
  await expect(page.getByRole("button", { name: "🧪 Dev Tests" })).toBeVisible();
}

export async function loadDevStage(page: Page, stageTitleSubstr: string): Promise<void> {
  await page.getByRole("button", { name: "🧪 Dev Tests" }).click();
  const modal = page.locator(".modal-card").last();
  await expect(modal).toBeVisible();
  const card = modal.locator(".sub-panel").filter({ hasText: stageTitleSubstr }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: /Carregar|Testar/i }).click();
  await page.locator(".unit-hud").first().waitFor({ state: "visible", timeout: 15_000 });
}

export async function startAndSpeedUpBattle(page: Page, speedClicks = 2): Promise<void> {
  await page.getByRole("button", { name: "Iniciar Batalha" }).click();
  const speedBtn = page.getByRole("button", { name: /Speed:/ });
  if (await speedBtn.isVisible()) {
    for (let i = 0; i < speedClicks; i++) {
      await speedBtn.click();
    }
  }
}

export async function closeTopModal(page: Page): Promise<void> {
  const closeBtn = page.locator(".modal-card .modal-header button").last();
  await expect(closeBtn).toBeVisible();
  await closeBtn.click();
}

export async function assertImagesLoaded(page: Page, scopeSelector = "body"): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate((selector) => {
          const root = document.querySelector(selector);
          if (!root) return { pending: 1, broken: [] as string[] };
          const imgs = Array.from(root.querySelectorAll("img")).filter((img) => {
            const style = window.getComputedStyle(img);
            return style.display !== "none" && style.visibility !== "hidden" && img.offsetParent !== null;
          });
          let pending = 0;
          const broken: string[] = [];
          for (const img of imgs) {
            if (!img.complete) {
              pending++;
            } else if (img.naturalWidth === 0) {
              broken.push(img.getAttribute("src") ?? img.alt ?? "(sem src)");
            }
          }
          return { pending, broken };
        }, scopeSelector),
      { timeout: 10_000 }
    )
    .toEqual({ pending: 0, broken: [] });
}

export async function openUnitStatusModal(page: Page, hudLocator: Locator): Promise<Locator> {
  const hud = hudLocator.first();
  await expect(hud).toBeVisible();
  const box = await hud.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    for (const dy of [28, 40, 18, 52]) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height + dy);
      const win = page.locator(".status-float-win").last();
      if (await win.isVisible().catch(() => false)) {
        return win;
      }
      await page.waitForTimeout(80);
    }
  }
  const win = page.locator(".status-float-win").last();
  await expect(win).toBeVisible();
  return win;
}
