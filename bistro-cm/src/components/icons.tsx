import type { SVGProps } from 'react';
type P = SVGProps<SVGSVGElement> & { size?: number };
const I = ({ size = 20, children, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>{children}</svg>
);
export const Plus = (p: P) => <I {...p}><path d="M12 5v14M5 12h14" /></I>;
export const Minus = (p: P) => <I {...p}><path d="M5 12h14" /></I>;
export const Check = (p: P) => <I {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></I>;
export const X = (p: P) => <I {...p}><path d="M6 6l12 12M18 6 6 18" /></I>;
export const Arrow = (p: P) => <I {...p}><path d="M5 12h14M13 6l6 6-6 6" /></I>;
export const Back = (p: P) => <I {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></I>;
export const Heart = ({ filled, ...p }: P & { filled?: boolean }) => <I {...p} fill={filled ? 'currentColor' : 'none'}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></I>;
export const Spark = (p: P) => <I {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></I>;
export const Bag = (p: P) => <I {...p}><path d="M5 8h14l-1 12H6L5 8ZM9 8V7a3 3 0 0 1 6 0v1" /></I>;
export const User = (p: P) => <I {...p}><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></I>;
export const Home = (p: P) => <I {...p}><path d="M4 11.5 12 5l8 6.500V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1v-7.500Z" /></I>;
export const Grid = (p: P) => <I {...p}><path d="M5 6h14M5 12h14M5 18h9" /></I>;
export const Sun = (p: P) => <I {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.900l1.4 1.400M17.7 17.700l1.4 1.400M19.1 4.900l-1.4 1.400M6.3 17.700l-1.4 1.4" /></I>;
export const Moon = (p: P) => <I {...p}><path d="M20 14.500A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.500Z" /></I>;
export const Users = (p: P) => <I {...p}><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19.500c.6-3.1 3-4.7 6-4.700s5.4 1.6 6 4.700M16 5.600a3.2 3.2 0 0 1 0 5.800M17.5 15c2 .5 3.2 2 3.6 4.5" /></I>;
export const Clock = (p: P) => <I {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.500V12l3 2" /></I>;
export const Shuffle = (p: P) => <I {...p}><path d="M4 7h3.500c2 0 3.2 1 4.3 2.700l1.4 2.600C14.3 14 15.5 17 17.5 17H20M4 17h3.500c1.3 0 2.3-.5 3.1-1.300M20 7h-2.500c-1.3 0-2.3.5-3.1 1.300M17.5 4.5 20 7l-2.5 2.500M17.5 14.5 20 17l-2.5 2.5" /></I>;
export const Send = (p: P) => <I {...p}><path d="M12 19V5M6 11l6-6 6 6" /></I>;
export const Truck = (p: P) => <I {...p}><path d="M3 7h10v9H3zM13 10h4l3 3v3h-7M7.5 18.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16.5 18.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" /></I>;
export const Store = (p: P) => <I {...p}><path d="M4 10v9h16v-9M3 6.5 5 4h14l2 2.500c0 1.9-1.3 3.5-3 3.500s-3-1.3-3-3c0 1.7-1.3 3-3 3s-3-1.3-3-3c0 1.7-1.3 3-3 3s-3-1.6-3-3.500ZM10 19v-5h4v5" /></I>;
export const Link = (p: P) => <I {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.700l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1" /></I>;
export const Gift = (p: P) => <I {...p}><path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500S10.5 3.5 8 4.500s-.500 3 4 3ZM12 7.500s1.5-4 4-3 .500 3-4 3Z" /></I>;
export const Trash = (p: P) => <I {...p}><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></I>;
export const Search = (p: P) => <I {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></I>;
export const Phone = (p: P) => <I {...p}><path d="M6 4h3l1.5 4-2 1.500a11 11 0 0 0 6 6l1.5-2 4 1.500v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4 6.2 2 2 0 0 1 6 4Z" /></I>;

/** monogramă tipografică — înlocuiește logo-ul până la primirea fișierului oficial */
export const Monogram = ({ size = 36 }: { size?: number }) => (
  <span aria-hidden className="grid shrink-0 place-items-center rounded-[30%] bg-ink font-display font-extrabold leading-none tracking-tighter text-bg" style={{ width: size, height: size, fontSize: size * 0.42 }}>CM</span>
);
