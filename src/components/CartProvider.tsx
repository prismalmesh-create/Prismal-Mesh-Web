"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MAX_QTY, PRODUCTS, type Product } from "@/lib/products";

type Lines = Record<string, number>;
type Item = { product: Product; qty: number };

type CartContextValue = {
  items: Item[];
  count: number;
  total: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const KEY = "prismal-cart";

function sanitize(raw: unknown): Lines {
  const out: Lines = {};
  if (raw && typeof raw === "object") {
    for (const [id, qty] of Object.entries(raw as Record<string, unknown>)) {
      if (PRODUCTS.some((p) => p.id === id) && Number.isInteger(qty) && (qty as number) > 0) {
        out[id] = Math.min(qty as number, MAX_QTY);
      }
    }
  }
  return out;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<Lines>({});
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setLines(sanitize(JSON.parse(saved)));
    } catch {
      /* sin almacenamiento: el carrito vive solo en memoria */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* ignorar */
    }
  }, [lines, loaded]);

  const add = useCallback((id: string) => {
    setLines((l) => ({ ...l, [id]: Math.min((l[id] ?? 0) + 1, MAX_QTY) }));
    setOpen(true);
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setLines((l) => {
      const next = { ...l };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(qty, MAX_QTY);
      return next;
    });
  }, []);

  const clear = useCallback(() => setLines({}), []);

  const value = useMemo<CartContextValue>(() => {
    const items = PRODUCTS.filter((p) => lines[p.id]).map((p) => ({ product: p, qty: lines[p.id] }));
    return {
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      total: items.reduce((n, i) => n + i.qty * i.product.price, 0),
      open,
      setOpen,
      add,
      setQty,
      clear,
    };
  }, [lines, open, add, setQty, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
