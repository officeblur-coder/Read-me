// Cardul cadou virtual, format 9:16 (1080 × 1920), alb-negru, simplu: QR unic, valoarea, „Pentru …”, urarea și valabilitatea.
// Totul e un singur SVG (fără fonturi sau imagini externe), ca să arate la fel pe ecran, la print și ca imagine PNG.
import { forwardRef, useMemo } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";

export type GiftData = { code: string; amount: number; to?: string; message?: string; expires?: string | null };

const BRAND = "Lyra's Delivery";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Arial, Helvetica, sans-serif";
const dmy = (iso?: string | null) => iso ? iso.slice(0, 10).split("-").reverse().join(".") : "";
const fmt = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");

/** rupe textul pe rânduri de cel mult `max` caractere */
function wrap(t: string, max: number, lines: number) {
  const out: string[] = [];
  let cur = "";
  for (const w of t.trim().split(/\s+/)) {
    if ((cur + " " + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/.{0,2}$/, "…"); }
  return out;
}


export const GiftCardSvg = forwardRef<SVGSVGElement, GiftData & { className?: string; preview?: boolean }>(function GiftCardSvg({ code, amount, to, message, expires, className, preview }, ref) {
  const qr = useMemo(() => {
    const q = qrcode(0, "H"); q.addData(code || "LYRA"); q.make();
    const n = q.getModuleCount(); let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { n, d };
  }, [code]);
  const msg = wrap(message || "", 32, 3);
  const amt = fmt(amount || 0);
  const big = amt.length <= 3 ? 300 : amt.length <= 4 ? 250 : 190;
  const [b1, ...rest] = BRAND.toUpperCase().replace("'", "’").split(" ");
  const who = to?.trim() || "";
  // poziții: QR-ul urcă puțin dacă nu e nici destinatar, nici urare
  const hasText = !!(who || msg.length);
  const qrSize = 500, qrY = hasText ? 1150 : 1040, qrX = (1080 - qrSize) / 2, pad = 30;
  const cell = (qrSize - pad * 2) / qr.n;
  const INK = "#111111", SOFT = "#555555";
  return (
    <svg ref={ref} className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920" role="img" aria-label={`Card cadou ${amt} lei, cod ${code}`}>
      <rect width="1080" height="1920" fill="#ffffff" />
      {/* rama dublă, subțire */}
      <rect x="48" y="48" width="984" height="1824" rx="36" fill="none" stroke={INK} strokeWidth="4" />
      <rect x="66" y="66" width="948" height="1788" rx="24" fill="none" stroke={INK} strokeWidth="1.5" />

      {/* marca: LYRA'S DELIVERY */}
      <text x="540" y="210" textAnchor="middle" fontFamily={SERIF} fontSize="78" fontWeight="700" letterSpacing="8" fill={INK}>{b1}</text>
      <text x="540" y="262" textAnchor="middle" fontFamily={SANS} fontSize="26" fontWeight="700" letterSpacing="16" fill={INK}>{rest.join(" ")}</text>
      <path d="M420 290c44-13 196-13 240 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />

      <line x1="160" y1="400" x2="370" y2="400" stroke={INK} strokeWidth="2" /><line x1="710" y1="400" x2="920" y2="400" stroke={INK} strokeWidth="2" />
      <text x="540" y="411" textAnchor="middle" fontFamily={SANS} fontSize="30" fontWeight="700" letterSpacing="12" fill={INK}>CARD CADOU</text>

      {/* valoarea */}
      <text x="540" y={big >= 300 ? 700 : 680} textAnchor="middle" fontFamily={SERIF} fontSize={big} fontWeight="700" fill={INK} letterSpacing="-4">{amt}</text>
      <text x="540" y="790" textAnchor="middle" fontFamily={SANS} fontSize="52" fontWeight="700" letterSpacing="24" fill={INK}>LEI</text>
      <line x1="440" y1="850" x2="640" y2="850" stroke={INK} strokeWidth="2" />

      {who && <>
        <text x="540" y="930" textAnchor="middle" fontFamily={SANS} fontSize="24" fontWeight="700" letterSpacing="10" fill={SOFT}>PENTRU</text>
        <text x="540" y="1000" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize={who.length > 22 ? 50 : 62} fill={INK}>{who}</text>
      </>}
      {msg.map((l, i) => <text key={i} x="540" y={(who ? 1058 : 940) + i * 42} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="32" fill={SOFT}>{l}</text>)}

      {/* QR */}
      <rect x={qrX} y={qrY} width={qrSize} height={qrSize} rx="28" fill="#ffffff" stroke={INK} strokeWidth="3" />
      <g transform={`translate(${qrX + pad} ${qrY + pad}) scale(${cell})`} opacity={preview ? .15 : 1}><path d={qr.d} fill="#000000" shapeRendering="crispEdges" /></g>
      {!preview && <g transform={`translate(540 ${qrY + qrSize / 2})`}>
        <circle r="44" fill="#ffffff" /><circle r="36" fill="#ffffff" stroke={INK} strokeWidth="4" />
        <text y="14" textAnchor="middle" fontFamily={SERIF} fontSize="40" fontWeight="700" fill={INK}>{b1[0]}</text>
      </g>}
      {preview && <g><rect x={540 - 170} y={qrY + qrSize / 2 - 46} width="340" height="92" rx="46" fill={INK} />
        <text x="540" y={qrY + qrSize / 2 - 6} textAnchor="middle" fontFamily={SANS} fontSize="28" fontWeight="700" fill="#ffffff">QR unic</text>
        <text x="540" y={qrY + qrSize / 2 + 28} textAnchor="middle" fontFamily={SANS} fontSize="22" fill="#dddddd">se generează la emitere</text></g>}

      <text x="540" y={qrY + qrSize + 78} textAnchor="middle" fontFamily="'Courier New', monospace" fontSize="40" fontWeight="700" letterSpacing="5" fill={INK}>{code}</text>
      <text x="540" y={qrY + qrSize + 130} textAnchor="middle" fontFamily={SANS} fontSize="27" fill={INK}>{expires ? `Valabil până la ${dmy(expires)}` : "Fără termen de valabilitate"}</text>
      <text x="540" y="1812" textAnchor="middle" fontFamily={SANS} fontSize="21" letterSpacing="1" fill={SOFT}>Se prezintă la restaurant · soldul rămas se păstrează pe card</text>
    </svg>
  );
});

/** salvează cardul ca imagine PNG 1080 × 1920 (pentru WhatsApp / email) */
export async function downloadPng(svg: SVGSVGElement, name: string) {
  const xml = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error("img")); img.src = url; });
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
    c.getContext("2d")!.drawImage(img, 0, 0, 1080, 1920);
    const blob = await new Promise<Blob | null>(r => c.toBlob(r, "image/png"));
    if (!blob) return;
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } finally { URL.revokeObjectURL(url); }
}

/** la print: doar cardul, pe o pagină 9:16 (108 × 192 mm), fără margini */
export function printCard() {
  document.body.classList.add("gc-printing");
  const done = () => { document.body.classList.remove("gc-printing"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  setTimeout(() => { window.print(); setTimeout(done, 1000); }, 60);
}

/** copia de print a cardului (ascunsă pe ecran) */
export function GiftPrint(p: GiftData) {
  return createPortal(<div className="gc-print"><GiftCardSvg {...p} /></div>, document.body);
}
