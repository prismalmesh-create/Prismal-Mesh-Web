"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAX_QTY, type Product } from "@/lib/products";
import { useCatalog } from "./CatalogProvider";

type Lines = Record<string, number>;
type Item = { product: Product; qty: number };
export type Added = { name: string; image?: string; key: number };

export type CartStep = "cart" | "datos";

type CartContextValue = {
  items: Item[];
  count: number;
  total: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  step: CartStep;
  setStep: (s: CartStep) => void;
  add: (id: string) => void;
  buyNow: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  // Último producto agregado: se muestra un aviso breve en vez de abrir el carrito.
  added: Added | null;
  dismissAdded: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const KEY = "prismal-cart";

export function sanitizeCart(raw: unknown): Lines {
  const out: Lines = {};
  if (raw && typeof raw === "object") {
    for (const [id, qty] of Object.entries(raw as Record<string, unknown>)) {
      if (id && Number.isInteger(qty) && (qty as number) > 0) {
        out[id] = Math.min(qty as number, MAX_QTY);
      }
    }
  }
  return out;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { products, status } = useCatalog();
  const [lines, setLines] = useState<Lines>({});
  const [loaded, setLoaded] = useState(false);
  const [open, setOpenRaw] = useState(false);
  const [step, setStep] = useState<CartStep>("cart");
  const [added, setAdded] = useState<Added | null>(null);
  // Evita que la hidratación inicial sobreescriba un clear() disparado antes por un hijo (ej. ClearCart en /gracias/).
  const clearedRef = useRef(false);

  const setOpen = useCallback((v: boolean) => {
    if (!v) setStep("cart");
    setOpenRaw(v);
  }, []);

  useEffect(() => {
    if (!clearedRef.current) {
      try {
        const saved = localStorage.getItem(KEY);
        if (saved) setLines(sanitizeCart(JSON.parse(saved)));
      } catch {
        /* sin almacenamiento: el carrito vive solo en memoria */
      }
    }
    setLoaded(true);
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("carrito") === "1") {
        setOpen(true);
        params.delete("carrito");
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
        window.history.replaceState(null, "", nextUrl);
      }
    } catch {
      /* ignorar */
    }
  }, [setOpen]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* ignorar */
    }
  }, [lines, loaded]);

  // Al presionar Atrás en Android con el carrito abierto, volver al paso anterior o cerrar el carrito.
  useEffect(() => {
    if (!open) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      if (step === "datos") setStep("cart");
      else setOpen(false);
    };
    window.addEventListener("prismal:back", onBack);
    return () => window.removeEventListener("prismal:back", onBack);
  }, [open, step, setOpen]);

  // Cuando el catálogo ya cargó, se quitan del carrito los productos que ya no existen.
  useEffect(() => {
    if (status !== "ready") return;
    setLines((l) => {
      const next: Lines = {};
      for (const [id, qty] of Object.entries(l)) if (products.some((p) => p.id === id)) next[id] = qty;
      return Object.keys(next).length === Object.keys(l).length ? l : next;
    });
  }, [products, status]);

  // Tope por producto: MAX_QTY o las piezas que haya en stock, lo que sea menor.
  const maxFor = useCallback(
    (id: string) => Math.min(MAX_QTY, products.find((p) => p.id === id)?.stock ?? 0),
    [products]
  );

  const add = useCallback(
    (id: string) => {
      const max = maxFor(id);
      if (max <= 0) return;
      clearedRef.current = false;
      setLines((l) => ({ ...l, [id]: Math.min((l[id] ?? 0) + 1, max) }));
      const p = products.find((x) => x.id === id);
      if (p) setAdded({ name: p.name, image: p.images[0], key: Date.now() });
    },
    [maxFor, products]
  );

  const buyNow = useCallback(
    (id: string) => {
      const max = maxFor(id);
      if (max <= 0) return;
      clearedRef.current = false;
      setAdded(null);
      setLines((l) => (l[id] && l[id] > 0 ? l : { ...l, [id]: 1 }));
      setStep("datos");
      setOpenRaw(true);
    },
    [maxFor]
  );

  const setQty = useCallback(
    (id: string, qty: number) => {
      clearedRef.current = false;
      setLines((l) => {
        const next = { ...l };
        if (qty <= 0) delete next[id];
        else next[id] = Math.min(qty, Math.max(maxFor(id), 1));
        return next;
      });
    },
    [maxFor]
  );

  const clear = useCallback(() => {
    clearedRef.current = true;
    setLines({});
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignorar */
    }
  }, []);

  const dismissAdded = useCallback(() => setAdded(null), []);

  const value = useMemo<CartContextValue>(() => {
    const items = products
      .filter((p) => lines[p.id] && p.stock > 0)
      .map((p) => ({ product: p, qty: Math.min(lines[p.id], p.stock, MAX_QTY) }));
    return {
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      total: items.reduce((n, i) => n + i.qty * i.product.price, 0),
      open,
      setOpen,
      step,
      setStep,
      add,
      buyNow,
      setQty,
      clear,
      added,
      dismissAdded,
    };
  }, [products, lines, open, setOpen, step, add, buyNow, setQty, clear, added, dismissAdded]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
