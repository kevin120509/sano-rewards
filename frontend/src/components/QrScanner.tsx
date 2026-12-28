import { useLocale, tr } from '../lib/i18n';
import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/**
 * Lector de QR con la cámara (Mostrador): lee el código de la tarjeta del cliente (ej. "E-8909").
 * Usa el lector nativo del navegador si existe (Chrome/Android) y si no, jsQR (iPhone, otros).
 */
export function QrScanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  useLocale();
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let done = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const native = BD ? new BD({ formats: ['qr_code'] }) : null;

    const finish = (text: string) => {
      if (done) return;
      done = true;
      onResult(text.trim());
    };

    const tick = async () => {
      const v = video.current;
      if (done || !v) return;
      if (v.readyState >= 2 && v.videoWidth) {
        try {
          if (native) {
            const r = await native.detect(v);
            if (r[0]?.rawValue) return finish(r[0].rawValue);
          } else if (ctx) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (r?.data) return finish(r.data);
          }
        } catch { /* cuadro ilegible: se intenta con el siguiente */ }
      }
      timer = window.setTimeout(tick, 200);
    };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin_camara');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (done || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        tick();
      } catch {
        setErr(tr("No se pudo abrir la cámara. Da permiso de cámara al navegador o escribe el código del cliente."));
      }
    })();

    return () => {
      done = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="qrscan" role="dialog" aria-modal="true" aria-label={tr("Escanear QR del cliente")}>
      <div className="qrscan__box">
        <p className="qrscan__title">{tr("Apunta al QR de la tarjeta del cliente")}</p>
        {err ? <p className="note note--error" role="alert">{tr(err)}</p>
          : <div className="qrscan__frame"><video ref={video} muted playsInline /></div>}
        <button type="button" className="btn btn--ghost" onClick={onClose}>{tr("Cancelar")}</button>
      </div>
    </div>
  );
}
