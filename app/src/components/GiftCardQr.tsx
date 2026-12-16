// Cardul cadou virtual, format 9:16 (1080 × 1920): QR unic, valoarea, „Pentru …”, urarea și valabilitatea.
// Totul e un singur SVG (fără fonturi sau imagini externe), ca să arate la fel pe ecran, la print și ca imagine PNG.
import { forwardRef, useId, useMemo } from "react";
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

/** o stea cu 4 colțuri (sclipire) */
const Spark = ({ x, y, r, o = 1, fill }: { x: number; y: number; r: number; o?: number; fill: string }) =>
  <path d={`M${x} ${y - r}C${x + r * .12} ${y - r * .12} ${x + r * .12} ${y - r * .12} ${x + r} ${y}C${x + r * .12} ${y + r * .12} ${x + r * .12} ${y + r * .12} ${x} ${y + r}C${x - r * .12} ${y + r * .12} ${x - r * .12} ${y + r * .12} ${x - r} ${y}C${x - r * .12} ${y - r * .12} ${x - r * .12} ${y - r * .12} ${x} ${y - r}Z`} fill={fill} opacity={o} />;

export const GiftCardSvg = forwardRef<SVGSVGElement, GiftData & { className?: string; preview?: boolean }>(function GiftCardSvg({ code, amount, to, message, expires, className, preview }, ref) {
  const qr = useMemo(() => {
    const q = qrcode(0, "H"); q.addData(code || "LYRA"); q.make();
    const n = q.getModuleCount(); let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { n, d };
  }, [code]);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const msg = wrap(message || "", 30, 3);
  const amt = fmt(amount || 0);
  const big = amt.length <= 3 ? 330 : amt.length <= 4 ? 270 : 200;
  // poziții: QR-ul coboară puțin dacă nu e nici destinatar, nici urare
  const hasText = !!(to?.trim() || msg.length);
  const qrSize = 470, qrY = hasText ? 1180 : 1090, qrX = (1080 - qrSize) / 2, pad = 34;
  const cell = (qrSize - pad * 2) / qr.n;
  return (
    <svg ref={ref} className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920" role="img" aria-label={`Card cadou ${amt} lei, cod ${code}`}>
      <defs>
        <linearGradient id={`${uid}gc-bg`} x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stopColor="#2a110c" /><stop offset=".45" stopColor="#1a0b08" /><stop offset="1" stopColor="#0b0605" /></linearGradient>
        <radialGradient id={`${uid}gc-glow`} cx=".5" cy=".24" r=".55"><stop offset="0" stopColor="#ff7a1a" stopOpacity=".42" /><stop offset=".55" stopColor="#ff7a1a" stopOpacity=".08" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${uid}gc-glow2`} cx=".5" cy=".78" r=".5"><stop offset="0" stopColor="#d49a3a" stopOpacity=".22" /><stop offset="1" stopColor="#d49a3a" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${uid}gc-gold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1c9" /><stop offset=".35" stopColor="#f3c76a" /><stop offset=".6" stopColor="#c98a2e" /><stop offset="1" stopColor="#ffe3a0" /></linearGradient>
        <linearGradient id={`${uid}gc-goldv`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff4d6" /><stop offset=".45" stopColor="#f5c766" /><stop offset=".75" stopColor="#d18f2f" /><stop offset="1" stopColor="#f9d98c" /></linearGradient>
        <pattern id={`${uid}gc-dots`} width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#f3c76a" opacity=".09" /></pattern>
      </defs>
      <rect width="1080" height="1920" fill={`url(#${uid}gc-bg)`} />
      <rect width="1080" height="1920" fill={`url(#${uid}gc-dots)`} />
      <rect width="1080" height="1920" fill={`url(#${uid}gc-glow)`} />
      <rect width="1080" height="1920" fill={`url(#${uid}gc-glow2)`} />
      {/* arcuri decorative */}
      <g fill="none" stroke={`url(#${uid}gc-gold)`} opacity=".16"><circle cx="540" cy="560" r="360" strokeWidth="2" /><circle cx="540" cy="560" r="420" strokeWidth="1" /><circle cx="540" cy="560" r="300" strokeWidth="1" strokeDasharray="2 14" /></g>
      {/* rama */}
      <rect x="44" y="44" width="992" height="1832" rx="54" fill="none" stroke={`url(#${uid}gc-gold)`} strokeWidth="3" />
      <rect x="62" y="62" width="956" height="1796" rx="40" fill="none" stroke={`url(#${uid}gc-gold)`} strokeWidth="1" opacity=".5" />
      {[[62, 62], [1018, 62], [62, 1858], [1018, 1858]].map(([x, y], i) => <Spark key={i} x={x} y={y} r={22} fill={`url(#${uid}gc-gold)`} />)}
      <Spark x={196} y={330} r={26} o={.85} fill={`url(#${uid}gc-gold)`} /><Spark x={890} y={250} r={18} o={.8} fill={`url(#${uid}gc-gold)`} /><Spark x={930} y={760} r={30} o={.75} fill={`url(#${uid}gc-gold)`} /><Spark x={150} y={820} r={14} o={.7} fill={`url(#${uid}gc-gold)`} /><Spark x={860} y={1000} r={12} o={.6} fill={`url(#${uid}gc-gold)`} /><Spark x={240} y={1050} r={20} o={.55} fill={`url(#${uid}gc-gold)`} />

      {/* marca */}
      <text x="540" y="196" textAnchor="middle" fontFamily={SERIF} fontSize="64" fontWeight="700" letterSpacing="10" fill={`url(#${uid}gc-gold)`}>{BRAND.split(" ")[0].toUpperCase()}</text>
      <text x="540" y="246" textAnchor="middle" fontFamily={SANS} fontSize="22" fontWeight="700" letterSpacing="14" fill="#f3e2c0" opacity=".8">{BRAND.split(" ").slice(1).join(" ").toUpperCase()}</text>
      <path d="M430 270c40-12 180-12 220 0" fill="none" stroke="#ff7a1a" strokeWidth="5" strokeLinecap="round" />

      <text x="540" y="392" textAnchor="middle" fontFamily={SANS} fontSize="30" fontWeight="700" letterSpacing="16" fill="#f3e2c0">CARD CADOU</text>

      {/* valoarea */}
      <text x="540" y={big > 300 ? 700 : 680} textAnchor="middle" fontFamily={SERIF} fontSize={big} fontWeight="700" fill={`url(#${uid}gc-goldv)`} letterSpacing="-6">{amt}</text>
      <text x="540" y="800" textAnchor="middle" fontFamily={SANS} fontSize="58" fontWeight="700" letterSpacing="26" fill={`url(#${uid}gc-gold)`}>LEI</text>

      {/* ornament */}
      <g stroke={`url(#${uid}gc-gold)`} strokeWidth="2" opacity=".85"><line x1="250" y1="868" x2="500" y2="868" /><line x1="580" y1="868" x2="830" y2="868" /></g>
      <path d="M540 850l18 18-18 18-18-18z" fill={`url(#${uid}gc-gold)`} />

      {to?.trim() && <>
        <text x="540" y="950" textAnchor="middle" fontFamily={SANS} fontSize="24" fontWeight="700" letterSpacing="10" fill="#c9b08a">PENTRU</text>
        <text x="540" y="1022" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize={to.trim().length > 22 ? 50 : 64} fill="#fff6e6">{to.trim()}</text>
      </>}
      {msg.map((l, i) => <text key={i} x="540" y={(to?.trim() ? 1082 : 960) + i * 44} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="34" fill="#e8d6bb" opacity=".92">{l}</text>)}

      {/* QR */}
      <rect x={qrX - 10} y={qrY - 10} width={qrSize + 20} height={qrSize + 20} rx="44" fill="none" stroke={`url(#${uid}gc-gold)`} strokeWidth="3" />
      <rect x={qrX} y={qrY} width={qrSize} height={qrSize} rx="34" fill="#fffaf0" />
      <g transform={`translate(${qrX + pad} ${qrY + pad}) scale(${cell})`} opacity={preview ? .18 : 1}><path d={qr.d} fill="#140b07" shapeRendering="crispEdges" /></g>
      {!preview && <g transform={`translate(540 ${qrY + qrSize / 2})`}>
        <circle r="44" fill="#fffaf0" /><circle r="36" fill={`url(#${uid}gc-gold)`} />
        <text y="14" textAnchor="middle" fontFamily={SERIF} fontSize="40" fontWeight="700" fill="#2a110c">{BRAND[0]}</text>
      </g>}
      {preview && <g><rect x={540 - 170} y={qrY + qrSize / 2 - 46} width="340" height="92" rx="46" fill="#2a110c" />
        <text x="540" y={qrY + qrSize / 2 - 6} textAnchor="middle" fontFamily={SANS} fontSize="28" fontWeight="700" fill="#f3c76a">QR unic</text>
        <text x="540" y={qrY + qrSize / 2 + 28} textAnchor="middle" fontFamily={SANS} fontSize="22" fill="#e8d6bb">se generează la emitere</text></g>}

      <text x="540" y={qrY + qrSize + 78} textAnchor="middle" fontFamily="'Courier New', monospace" fontSize="40" fontWeight="700" letterSpacing="6" fill="#fff1d2">{code}</text>
      <text x="540" y={qrY + qrSize + 132} textAnchor="middle" fontFamily={SANS} fontSize="27" fill="#d9c3a0">{expires ? `Valabil până la ${dmy(expires)}` : "Fără termen de valabilitate"}</text>
      <text x="540" y="1820" textAnchor="middle" fontFamily={SANS} fontSize="21" letterSpacing="2" fill="#a88f70">Se prezintă la restaurant · soldul rămas se păstrează pe card</text>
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
