import { TYPE_COLORS } from "../../core/TypeChart";

export function openModalOverlay(
  title: string,
  buildBody: (body: HTMLElement, close: () => void, overlay: HTMLElement) => void,
  onDismiss?: () => void
): () => void {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";

  const card = document.createElement("div");
  card.className = "modal-card";

  const header = document.createElement("div");
  header.className = "modal-header";

  const titleEl = document.createElement("div");
  titleEl.className = "modal-title";
  titleEl.textContent = title;

  const closeBtn = document.createElement("button");
  closeBtn.className = "btn btn-secondary";
  closeBtn.textContent = "X";
  closeBtn.style.minWidth = "38px";
  closeBtn.style.height = "36px";

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.remove();
    onDismiss?.();
  };

  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });

  header.append(titleEl, closeBtn);

  const body = document.createElement("div");
  body.className = "modal-body";
  card.append(header, body);
  overlay.append(card);
  document.body.append(overlay);

  buildBody(body, close, overlay);
  return close;
}

export function openConfirmModal(
  title: string,
  message: string,
  confirmText: string,
  onConfirm: () => void
): void {
  openModalOverlay(title, (body, close) => {
    const msg = document.createElement("div");
    msg.className = "sub-panel";
    msg.style.fontSize = "14px";
    msg.style.color = "#e6ecf7";
    msg.textContent = message;

    const btnRow = document.createElement("div");
    btnRow.style.display = "flex";
    btnRow.style.gap = "8px";
    btnRow.style.justifyContent = "flex-end";

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "btn btn-card";
    cancelBtn.textContent = "Cancelar";
    cancelBtn.addEventListener("click", close);

    const okBtn = document.createElement("button");
    okBtn.className = "btn btn-primary";
    okBtn.textContent = confirmText;
    okBtn.addEventListener("click", () => {
      close();
      onConfirm();
    });

    btnRow.append(cancelBtn, okBtn);
    body.append(msg, btnRow);
  });
}

export function renderTypeBadges(types: string[]): HTMLElement {
  const wrap = document.createElement("span");
  wrap.style.display = "inline-flex";
  wrap.style.gap = "4px";
  for (const t of types) {
    const badge = document.createElement("span");
    badge.className = "type-badge";
    badge.textContent = t;
    badge.style.background = TYPE_COLORS[t] ?? "#777";
    wrap.append(badge);
  }
  return wrap;
}
