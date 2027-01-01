"use client";

// Escáner QR en vivo para mostradores (/punto/).
// Usa BarcodeDetector nativo en Android Chrome y jsQR sobre canvas como respaldo universal (iOS/Firefox/PC).

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
};

export default function QrScanner({
  onScan,
  onClose,
}: {
  onScan: (raw: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Este navegador no permite abrir la cámara. Usa el ingreso manual de folio + PIN.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        setError("No se pudo abrir la cámara (permiso denegado o sin cámara). Puedes escribir el folio y PIN manualmente.");
        return;
      }
      if (!active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        setError("Toca la pantalla o revisa los permisos de cámara.");
        return;
      }
      if (!active) return;
      setReady(true);

      const WinBD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      let detector: BarcodeDetectorLike | null = null;
      if (WinBD) {
        try {
          detector = new WinBD({ formats: ["qr_code"] });
        } catch {
          detector = null;
        }
      }

      let lastTick = 0;
      const tick = async (now: number) => {
        if (!active) return;
        if (now - lastTick >= 180 && video.readyState >= 2 && video.videoWidth > 0) {
          lastTick = now;
          try {
            if (detector) {
              const found = await detector.detect(video);
              const val = found.find((f) => typeof f.rawValue === "string" && f.rawValue.trim())?.rawValue;
              if (val && active) {
                active = false;
                onScan(val.trim());
                return;
              }
            } else {
              const canvas = canvasRef.current;
              if (canvas) {
                const w = Math.min(640, video.videoWidth);
                const h = Math.round((video.videoHeight * w) / video.videoWidth);
                if (canvas.width !== w || canvas.height !== h) {
                  canvas.width = w;
                  canvas.height = h;
                }
                const ctx = canvas.getContext("2d", { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, w, h);
                  const img = ctx.getImageData(0, 0, w, h);
                  const code = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
                  if (code?.data && active) {
                    active = false;
                    onScan(code.data.trim());
                    return;
                  }
                }
              }
            }
          } catch {
            /* reintentar en el siguiente cuadro */
          }
        }
        if (active) rafId = window.requestAnimationFrame((t) => void tick(t));
      };
      rafId = window.requestAnimationFrame((t) => void tick(t));
    }

    void start();
    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [onScan]);

  return (
    <div className="rounded-2xl border border-brand-black/20 bg-brand-black p-4 text-brand-ivory">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-brand-goldLight">📷 Apunta al código QR del cliente</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-white/25 px-3 py-1 text-xs font-medium hover:border-white"
        >
          Cerrar cámara
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 rounded-xl bg-red-500/20 p-3 text-sm text-red-200">
          {error}
        </p>
      ) : (
        <div className="relative mt-3 overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-48 w-48 rounded-2xl border-2 border-brand-gold shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
          {!ready && (
            <p className="absolute inset-x-0 bottom-3 text-center text-xs text-brand-ivory/80">Iniciando cámara…</p>
          )}
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />
      <p className="mt-2 text-xs text-brand-ivory/70">
        Si el cliente muestra el QR de <strong>prismalmesh.com/pedidos/</strong>, el PIN se valida en automático.
      </p>
    </div>
  );
}
