import { playerData } from "../../core/PlayerData";
import { ITEMS_CATALOG, SHOP_ITEM_IDS } from "../../data/items";
import { openModalOverlay } from "./modalUtils";

export function openShopModal(): void {
  openModalOverlay("Loja Pokémon", (body, close) => {
    const cart: Record<string, number> = {};
    for (const id of SHOP_ITEM_IDS) cart[id] = 0;

    const listEl = document.createElement("div");
    listEl.style.display = "flex";
    listEl.style.flexDirection = "column";
    listEl.style.gap = "8px";

    const footer = document.createElement("div");
    footer.className = "sub-panel";
    footer.style.display = "flex";
    footer.style.justifyContent = "space-between";
    footer.style.alignItems = "center";
    footer.style.flexWrap = "wrap";
    footer.style.gap = "8px";

    const totalLbl = document.createElement("div");
    totalLbl.style.color = "#f5c221";
    totalLbl.style.fontSize = "16px";

    const buyBtn = document.createElement("button");
    buyBtn.className = "btn btn-primary";
    buyBtn.textContent = "Confirmar Compra";

    const render = () => {
      listEl.innerHTML = "";
      let total = 0;
      for (const id of SHOP_ITEM_IDS) {
        const item = ITEMS_CATALOG[id];
        const qty = cart[id];
        const sub = qty * item.price;
        total += sub;

        const row = document.createElement("div");
        row.className = "sub-panel";
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.justifyContent = "space-between";
        row.style.gap = "10px";
        row.style.flexWrap = "wrap";

        const left = document.createElement("div");
        left.style.display = "flex";
        left.style.alignItems = "center";
        left.style.gap = "10px";
        left.style.flex = "1";
        left.style.minWidth = "190px";

        const badge = document.createElement("div");
        badge.style.width = "34px";
        badge.style.height = "34px";
        badge.style.borderRadius = "8px";
        badge.style.background = item.icon ? "rgba(255,255,255,0.06)" : item.color;
        badge.style.border = `1px solid ${item.color}`;
        badge.style.display = "flex";
        badge.style.alignItems = "center";
        badge.style.justifyContent = "center";
        badge.style.fontSize = "12px";
        if (item.icon) {
          badge.innerHTML = `<img src="${item.icon}" alt="${item.name}" style="width:26px;height:26px;object-fit:contain;image-rendering:pixelated" />`;
        } else {
          badge.textContent = item.shortLabel;
        }

        const info = document.createElement("div");
        info.innerHTML = `
          <div style="font-size:14px">${item.name} <span style="color:#9aa7c2;font-size:12px">(Possui: ${playerData.getItemQty(id)})</span></div>
          <div style="font-size:11px;color:#9aa7c2">${item.description} • ${item.price} G cada</div>
        `;
        left.append(badge, info);

        const controls = document.createElement("div");
        controls.style.display = "flex";
        controls.style.alignItems = "center";
        controls.style.gap = "6px";

        const minus = document.createElement("button");
        minus.className = "btn btn-secondary";
        minus.textContent = "-";
        minus.style.padding = "4px 10px";
        minus.addEventListener("click", () => {
          cart[id] = Math.max(0, cart[id] - 1);
          render();
        });

        const qtyEl = document.createElement("span");
        qtyEl.style.minWidth = "28px";
        qtyEl.style.textAlign = "center";
        qtyEl.textContent = String(qty);

        const plus = document.createElement("button");
        plus.className = "btn btn-primary";
        plus.textContent = "+";
        plus.style.padding = "4px 10px";
        plus.addEventListener("click", () => {
          cart[id] = Math.min(99, cart[id] + 1);
          render();
        });

        const subEl = document.createElement("span");
        subEl.style.minWidth = "64px";
        subEl.style.textAlign = "right";
        subEl.style.color = "#f5c221";
        subEl.textContent = `${sub} G`;

        controls.append(minus, qtyEl, plus, subEl);
        row.append(left, controls);
        listEl.append(row);
      }

      totalLbl.textContent = `Total: ${total} G (Seu Ouro: ${playerData.money} G)`;
      buyBtn.disabled = total <= 0 || playerData.money < total;
    };

    buyBtn.addEventListener("click", () => {
      let total = 0;
      for (const id of SHOP_ITEM_IDS) total += cart[id] * ITEMS_CATALOG[id].price;
      if (total <= 0 || !playerData.spendMoney(total)) return;
      for (const id of SHOP_ITEM_IDS) {
        if (cart[id] > 0) playerData.addItem(id, cart[id]);
      }
      close();
    });

    footer.append(totalLbl, buyBtn);
    body.append(listEl, footer);
    render();
  });
}
