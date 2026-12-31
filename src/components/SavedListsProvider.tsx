"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useCatalog } from "./CatalogProvider";
import { MAX_FAVORITES, MAX_RECENT, pushRecentId, sanitizeIdList, toggleId } from "@/lib/savedLists";

type SavedListsContextValue = {
  favorites: string[];
  recent: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  recordView: (id: string) => void;
};

const SavedListsContext = createContext<SavedListsContextValue | null>(null);
const FAV_KEY = "prismal-favorites";
const RECENT_KEY = "prismal-recent";

export function SavedListsProvider({ children }: { children: React.ReactNode }) {
  const { products, status } = useCatalog();
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const f = localStorage.getItem(FAV_KEY);
      if (f) setFavorites(sanitizeIdList(JSON.parse(f), MAX_FAVORITES));
      const r = localStorage.getItem(RECENT_KEY);
      if (r) setRecent(sanitizeIdList(JSON.parse(r), MAX_RECENT));
    } catch {
      /* sin almacenamiento */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
    } catch {
      /* ignorar */
    }
  }, [favorites, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
    } catch {
      /* ignorar */
    }
  }, [recent, loaded]);

  // Limpia productos que ya no existen en el catálogo una vez cargado.
  useEffect(() => {
    if (status !== "ready") return;
    const valid = new Set(products.map((p) => p.id));
    setFavorites((prev) => {
      const next = prev.filter((id) => valid.has(id));
      return next.length === prev.length ? prev : next;
    });
    setRecent((prev) => {
      const next = prev.filter((id) => valid.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [products, status]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => toggleId(prev, id, MAX_FAVORITES));
  }, []);

  const recordView = useCallback((id: string) => {
    setRecent((prev) => {
      if (prev[0] === id) return prev;
      return pushRecentId(prev, id, MAX_RECENT);
    });
  }, []);

  const value = useMemo<SavedListsContextValue>(() => {
    const favSet = new Set(favorites);
    return {
      favorites,
      recent,
      isFavorite: (id: string) => favSet.has(id),
      toggleFavorite,
      recordView,
    };
  }, [favorites, recent, toggleFavorite, recordView]);

  return <SavedListsContext.Provider value={value}>{children}</SavedListsContext.Provider>;
}

export function useSavedLists() {
  const ctx = useContext(SavedListsContext);
  if (!ctx) throw new Error("useSavedLists debe usarse dentro de SavedListsProvider");
  return ctx;
}
