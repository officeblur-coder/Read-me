// Scanează un cod QR cu camera telefonului (camera din spate). Folosește cititorul din browser când există (Chrome / Android),
// altfel decodează imaginile cu jsQR. Merge doar pe https (lyrasdelivery.ro) sau localhost.
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

export default function QrScanner({ onResult, onClose }: { onResult: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null, alive = true, raf = 0, busy = false;
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = BD ? new BD({ formats: ["qr_code"] }) : null;
    const done = (code: string) => { if (!alive || !code.trim()) return; alive = false; navigator.vibrate?.(80); onResult(code.trim()); };
    const tick = async () => {
      const v = video.current;
      if (alive && v && v.readyState >= 2 && !busy) {
        busy = true;
        try {
          if (detector) { const r = await detector.detect(v); if (r[0]?.rawValue) done(r[0].rawValue); }
          else if (ctx) {
            const w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * (w / v.videoWidth));
            canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h);
            const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            if (r?.data) done(r.data);
          }
        } catch { /* cadru imperfect: încercăm din nou */ }
        busy = false;
      }
      if (alive) raf = requestAnimationFrame(tick);
    };
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then(s => { stream = s; if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); } raf = requestAnimationFrame(tick); })
      .catch(() => setErr("Nu pot porni camera. Permite accesul la cameră din setările browserului sau scrie codul de mână."));
    if (!navigator.mediaDevices) setErr("Browserul nu permite camera aici. Scrie codul de mână.");
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); };
  }, [onResult]);
  return (
    <div className="qr-scan" role="dialog" aria-label="Scanează cardul">
      <video ref={video} playsInline muted />
      <div className="qr-frame" />
      <p>{err || "Ține codul QR al cardului în pătrat"}</p>
      <button className="qr-close" onClick={onClose}>Închide</button>
    </div>
  );
}
