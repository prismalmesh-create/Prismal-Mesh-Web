"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import type { Category, Product } from "@/lib/products";

type Status = "loading" | "ready" | "error";
type CatalogValue = { products: Product[]; status: Status; reload: () => void };

const CatalogContext = createContext<CatalogValue | null>(null);
const CACHE_KEY = "prismal-catalog-cache";

function readCache(): Product[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as Product[]) : null;
  } catch {
    return null;
  }
}

function writeCache(list: Product[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {
    /* ignorar cuota llena */
  }
}

// Lee los productos activos (la base de datos solo entrega los activos al público).
async function fetchProducts(): Promise<Product[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/products?select=id,name,description,price,compare_at_price,category,images,stock&order=sort_order.asc,name.asc`,
    { headers: { apikey: SUPABASE_KEY }, cache: "no-store" }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows: unknown = await res.json();
  if (!Array.isArray(rows)) throw new Error("Respuesta inesperada");
  return rows.map((r) => {
    const price = Number(r.price);
    const rawCompare = r.compare_at_price != null ? Number(r.compare_at_price) : null;
    return {
      id: String(r.id),
      name: String(r.name),
      description: String(r.description ?? ""),
      price,
      compareAtPrice: rawCompare && Number.isFinite(rawCompare) && rawCompare > price ? rawCompare : null,
      category: r.category as Category,
      images: Array.isArray(r.images) ? r.images.map(String) : [],
      stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
    };
  });
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const skip = pathname.startsWith("/admin") || pathname.startsWith("/proveedor") || pathname.startsWith("/punto");
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<Status>(skip ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (skip) return;
    let alive = true;
    const cached = readCache();
    if (cached && products.length === 0) {
      setProducts(cached);
      setStatus("ready");
    } else if (!cached) {
      setStatus("loading");
    }
    fetchProducts()
      .then((list) => {
        if (!alive) return;
        setProducts(list);
        setStatus("ready");
        writeCache(list);
      })
      .catch((err) => {
        console.error("No se pudo cargar el catálogo", err);
        if (!alive) return;
        if (cached) {
          setProducts(cached);
          setStatus("ready");
        } else {
          setStatus("error");
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, skip]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const value = useMemo(() => ({ products, status, reload }), [products, status, reload]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog debe usarse dentro de CatalogProvider");
  return ctx;
}
