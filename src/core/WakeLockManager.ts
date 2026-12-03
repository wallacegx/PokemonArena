interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener(type: "release", listener: () => void): void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: "screen"): Promise<WakeLockSentinelLike>;
  };
}

class WakeLockManager {
  private sentinel: WakeLockSentinelLike | null = null;
  private inFlight: Promise<void> | null = null;
  private initialized = false;

  init(): void {
    if (this.initialized) return;
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const nav = navigator as Navigator & NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== "function") return;

    this.initialized = true;

    const tryAcquire = (): void => {
      if (document.visibilityState === "visible" && (!this.sentinel || this.sentinel.released)) {
        void this.acquire();
      }
    };

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        tryAcquire();
      }
    });

    window.addEventListener("pageshow", tryAcquire);
    window.addEventListener("pointerdown", tryAcquire, { passive: true });
    window.addEventListener("keydown", tryAcquire, { passive: true });

    tryAcquire();
  }

  private async acquire(): Promise<void> {
    if (this.inFlight) return this.inFlight;
    if (this.sentinel && !this.sentinel.released) return;
    if (document.visibilityState !== "visible") return;

    const nav = navigator as Navigator & NavigatorWithWakeLock;
    if (!nav.wakeLock) return;

    this.inFlight = (async () => {
      try {
        const lock = await nav.wakeLock!.request("screen");
        this.sentinel = lock;
        lock.addEventListener("release", () => {
          if (this.sentinel === lock) {
            this.sentinel = null;
          }
        });
      } catch {
        // Ignora silenciosamente quando bloqueado por economia de bateria,
        // falta de HTTPS ou exigência de gesto do usuário (tentará no próximo toque).
      } finally {
        this.inFlight = null;
      }
    })();

    return this.inFlight;
  }
}

export const wakeLockManager = new WakeLockManager();
