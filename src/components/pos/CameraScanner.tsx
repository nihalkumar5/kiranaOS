'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Check, ScanLine, Zap } from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called with each barcode read. Resolve to the product name that was added, or null if none matched. */
  onCode: (code: string) => Promise<string | null>;
  billCount: number;
  billTotal: number;
};

type Controls = { stop: () => void; switchTorch?: (on: boolean) => Promise<void> };

// Phone camera scanner: keeps scanning so the cashier can scan item after item.
export default function CameraScanner({ open, onClose, onCode, billCount, billTotal }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const busyRef = useRef(false);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [torch, setTorch] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setFlash(null);

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('This browser cannot open the camera. Open the app over https in Chrome or Safari.');
        return;
      }
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 120 });
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          videoRef.current!,
          async (result) => {
            if (!result || busyRef.current) return;
            const code = result.getText().trim();
            const now = Date.now();
            // The same pack stays in front of the camera for a moment: count it once
            if (code === lastRef.current.code && now - lastRef.current.at < 1800) return;
            lastRef.current = { code, at: now };
            busyRef.current = true;
            try {
              const name = await onCodeRef.current(code);
              if (navigator.vibrate) navigator.vibrate(name ? 60 : [40, 60, 40]);
              setFlash(name ? { ok: true, text: `${name} added` } : { ok: false, text: `No item with barcode ${code}` });
            } finally {
              busyRef.current = false;
              setTimeout(() => setFlash(null), 1600);
            }
          },
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls as Controls;
        setTorchAvailable(typeof (controls as Controls).switchTorch === 'function');
      } catch (e: any) {
        if (cancelled) return;
        const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
        setError(
          denied
            ? 'Camera permission is off. Allow the camera for this site in the browser settings, then try again.'
            : 'Could not start the camera. Close other apps using it and try again.',
        );
      }
    })();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
      setTorch(false);
    };
  }, [open]);

  if (!open) return null;

  const toggleTorch = async () => {
    try {
      await controlsRef.current?.switchTorch?.(!torch);
      setTorch((t) => !t);
    } catch {
      setTorchAvailable(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Scan barcode with camera" className="fixed inset-0 z-[160] bg-black flex flex-col">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" muted playsInline autoPlay />

        {/* Aim box */}
        {!error && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-44 w-[78%] max-w-sm rounded-3xl shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]">
              <span className="absolute inset-0 rounded-3xl ring-2 ring-white/90" />
              <span className="absolute left-4 right-4 top-1/2 h-0.5 -translate-y-1/2 bg-rose-500/90 animate-pulse" />
            </div>
          </div>
        )}

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button type="button" onClick={onClose} aria-label="Close scanner" className="h-11 w-11 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer backdrop-blur">
            <X className="w-5 h-5" />
          </button>
          <p className="rounded-full bg-black/50 px-3 py-1.5 text-[13px] font-semibold text-white backdrop-blur flex items-center gap-1.5">
            <ScanLine className="w-4 h-4" /> Point at the barcode
          </p>
          {torchAvailable ? (
            <button type="button" onClick={toggleTorch} aria-label={torch ? 'Turn off flash' : 'Turn on flash'} className={`h-11 w-11 rounded-full flex items-center justify-center cursor-pointer backdrop-blur ${torch ? 'bg-amber-300 text-black' : 'bg-black/50 text-white'}`}>
              <Zap className="w-5 h-5" />
            </button>
          ) : (
            <span className="w-11" />
          )}
        </div>

        {/* Result flash */}
        {flash && (
          <div className="absolute inset-x-4 top-[calc(50%+6.5rem)] flex justify-center">
            <p className={`rounded-2xl px-4 py-2.5 text-[14px] font-semibold shadow-lg ${flash.ok ? 'bg-emerald-500 text-white' : 'bg-white text-rose-700'}`}>{flash.text}</p>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <div className="max-w-sm rounded-3xl bg-white p-6 text-center">
              <p className="text-[15px] font-semibold text-slate-900">Camera not available</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{error}</p>
              <button type="button" onClick={onClose} className="mt-5 h-11 w-full rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer">Close</button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom bar: running bill */}
      <div className="bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[12px] text-slate-500">{billCount} {billCount === 1 ? 'item' : 'items'} in bill</p>
          <p className="text-xl font-bold text-slate-900 tabular-nums">₹{billTotal.toFixed(0)}</p>
        </div>
        <button type="button" onClick={onClose} className="h-12 px-6 rounded-2xl bg-brand-gradient text-[15px] font-bold flex items-center gap-2 cursor-pointer">
          <Check className="w-5 h-5" /> Done
        </button>
      </div>
    </div>
  );
}
