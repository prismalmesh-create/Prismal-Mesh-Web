// Puente ligero hacia Capacitor cuando la tienda corre dentro de la app Android.
// No agrega dependencias nativas al bundle web: si no existe window.Capacitor, hace fallback web limpio.

type CapPluginListener = { remove: () => Promise<void> };

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  Plugins?: {
    App?: {
      addListener: (event: string, cb: (data: any) => void) => Promise<CapPluginListener> | CapPluginListener;
      exitApp: () => Promise<void>;
    };
    Browser?: {
      open: (opts: { url: string; toolbarColor?: string; presentationStyle?: "fullscreen" | "popover" }) => Promise<void>;
      close: () => Promise<void>;
    };
    Share?: {
      share: (opts: { title?: string; text?: string; url?: string; dialogTitle?: string }) => Promise<void>;
    };
  };
};

function getCap(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

export function isNativeApp(): boolean {
  try {
    return Boolean(getCap()?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Abre Mercado Pago Checkout Pro.
 * En la app Android usa Chrome Custom Tabs (@capacitor/browser) para soportar 3-D Secure,
 * Google Sign-In y retorno por Android App Links; en web hace redirección normal.
 */
export async function openCheckoutUrl(url: string): Promise<void> {
  if (!isSafeHttpsUrl(url)) {
    throw new Error("URL de pago no válida");
  }
  const browser = getCap()?.Plugins?.Browser;
  if (isNativeApp() && browser?.open) {
    await browser.open({ url, toolbarColor: "#0E0E10" });
    return;
  }
  window.location.href = url;
}

/** Comparte un producto usando hoja nativa de Android, Web Share API o portapapeles. */
export async function shareProduct(opts: { title: string; text: string; url: string }): Promise<"shared" | "copied" | "failed"> {
  try {
    const capShare = getCap()?.Plugins?.Share;
    if (isNativeApp() && capShare?.share) {
      await capShare.share({ ...opts, dialogTitle: "Compartir producto" });
      return "shared";
    }
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share(opts);
      return "shared";
    }
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(opts.url);
      return "copied";
    }
  } catch (err) {
    // El usuario canceló la hoja de compartir: no es un error real.
    if (err instanceof Error && (err.name === "AbortError" || /cancel/i.test(err.message))) {
      return "shared";
    }
  }
  return "failed";
}

/**
 * Registra el botón físico/gesto Atrás de Android y los Android App Links (retorno desde Mercado Pago).
 */
export function registerNativeLifecycle(onAppPath: (pathAndQuery: string) => void): () => void {
  const cap = getCap();
  const app = cap?.Plugins?.App;
  const browser = cap?.Plugins?.Browser;
  if (!isNativeApp() || !app?.addListener) return () => {};

  const handles: CapPluginListener[] = [];
  let active = true;

  const track = (p: Promise<CapPluginListener> | CapPluginListener) => {
    Promise.resolve(p)
      .then((h) => {
        if (!active) void h.remove();
        else handles.push(h);
      })
      .catch(() => {});
  };

  // Botón / gesto Atrás: primero permite cerrar drawers/modales con evento cancelable "prismal:back".
  track(
    app.addListener("backButton", (ev: { canGoBack?: boolean }) => {
      const backEvent = new CustomEvent("prismal:back", { cancelable: true });
      const handled = !window.dispatchEvent(backEvent);
      if (handled) return;

      const atRoot = window.location.pathname === "/" || window.location.pathname === "";
      if (!atRoot && (ev?.canGoBack || window.history.length > 1)) {
        window.history.back();
      } else {
        void app.exitApp();
      }
    }),
  );

  // Android App Links (p. ej. https://prismalmesh.com/gracias/?external_reference=... o /producto/?id=...)
  track(
    app.addListener("appUrlOpen", (ev: { url?: string }) => {
      if (!ev?.url) return;
      try {
        const u = new URL(ev.url);
        if (u.hostname !== "prismalmesh.com" && u.hostname !== "www.prismalmesh.com") return;
        void browser?.close?.().catch(() => {});
        const target = `${u.pathname || "/"}${u.search}${u.hash}`;
        onAppPath(target);
      } catch {
        /* ignorar URLs malformadas */
      }
    }),
  );

  return () => {
    active = false;
    for (const h of handles) void h.remove().catch(() => {});
  };
}
