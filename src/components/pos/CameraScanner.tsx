'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Check, ScanLine, Zap, Camera } from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called with each barcode read. Resolve to the product name that was added, or null if none matched. */
  onCode: (code: string) => Promise<string | null>;
  billCount: number;
  billTotal: number;
};

type Controls = { stop: () => void };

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
  const [attempt, setAttempt] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  // Shared handler for a barcode read from the live camera or a photo
  const handleCode = async (raw: string) => {
    const code = raw.trim();
    const now = Date.now();
    // The same pack stays in front of the camera for a moment: count it once
    if (busyRef.current || (code === lastRef.current.code && now - lastRef.current.at < 1800)) return;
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
  };

  const makeReader = async () => {
    const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.QR_CODE,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    return new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setFlash(null);

    const inAppBrowser = /FBAN|FBAV|Instagram|Line\/|WhatsApp|; wv\)/i.test(navigator.userAgent);

    (async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError(
          inAppBrowser
            ? 'This in-app browser cannot use the camera. Open the link in Chrome or Safari, or scan from a photo below.'
            : 'The camera only works on an https link (like kirana-os-new.vercel.app). You can still scan from a photo below.',
        );
        return;
      }
      try {
        // Ask for the back camera; fall back to any camera on laptops or odd phones
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
        } catch (e: any) {
          if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') throw e;
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current!;
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        video.srcObject = stream;
        await video.play().catch(() => undefined);

        const track = stream.getVideoTracks()[0];
        const caps: any = track?.getCapabilities?.() || {};
        setTorchAvailable(!!caps.torch);

        const reader = await makeReader();
        if (cancelled) return;
        const controls = await reader.decodeFromVideoElement(video, (result) => {
          if (result) handleCode(result.getText());
        });
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls as Controls;
      } catch (e: any) {
        if (cancelled) return;
        const name = e?.name || 'Error';
        const msg =
          name === 'NotAllowedError' || name === 'SecurityError'
            ? 'Camera permission is blocked. Tap the lock icon next to the address, allow Camera, then tap Try again.'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'No camera was found on this device.'
              : name === 'NotReadableError' || name === 'AbortError'
                ? 'Another app is using the camera. Close it and tap Try again.'
                : `The camera could not start (${name}). Tap Try again, or scan from a photo.`;
        setError(msg);
      }
    })();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setTorch(false);
    };
  }, [open, attempt]);

  const scanPhoto = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const reader = await makeReader();
      const result = await reader.decodeFromImageUrl(url);
      await handleCode(result.getText());
    } catch {
      setFlash({ ok: false, text: 'No barcode found in the photo. Hold it closer and try again.' });
      setTimeout(() => setFlash(null), 2200);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  if (!open) return null;

  const toggleTorch = async () => {
    try {
      const track = streamRef.current?.getVideoTracks()[0];
      await track?.applyConstraints({ advanced: [{ torch: !torch } as any] });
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
              <div className="mt-5 grid gap-2">
                <button type="button" onClick={() => photoRef.current?.click()} className="h-11 w-full rounded-xl bg-brand-gradient text-sm font-bold cursor-pointer">Scan from a photo</button>
                <button type="button" onClick={() => { setError(null); setAttempt((n) => n + 1); }} className="h-11 w-full rounded-xl ring-1 ring-slate-200 text-slate-800 text-sm font-bold cursor-pointer">Try again</button>
                <button type="button" onClick={onClose} className="h-10 w-full text-slate-500 text-sm font-semibold cursor-pointer">Close</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) scanPhoto(f);
          e.target.value = '';
        }}
      />

      {/* Bottom bar: running bill */}
      <div className="bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-3">
        <button type="button" onClick={() => photoRef.current?.click()} aria-label="Scan from a photo" title="Scan from a photo" className="h-12 w-12 shrink-0 rounded-2xl ring-1 ring-slate-200 text-slate-700 flex items-center justify-center cursor-pointer">
          <Camera className="w-5 h-5" />
        </button>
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
