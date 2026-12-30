"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { registerNativeLifecycle } from "@/lib/native";

// Conecta eventos nativos de Android (botón Atrás y App Links) y muestra aviso discreto si no hay conexión.
export default function NativeBridge() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const off = () => setOffline(true);
    const on = () => setOffline(false);
    setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, []);

  useEffect(() => {
    return registerNativeLifecycle((target) => {
      router.push(target);
    });
  }, [router]);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(0.5rem+var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] z-50 mx-auto max-w-md rounded-full border border-amber-400/50 bg-[#1b1b1f]/95 px-4 py-2 text-center text-xs font-medium text-amber-200 shadow-lg backdrop-blur"
    >
      Sin conexión a internet · Mostrando información guardada
    </div>
  );
}
