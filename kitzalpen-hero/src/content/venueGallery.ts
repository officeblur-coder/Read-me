import type { Lang } from './hero';

/** Restaurant, bar and house-detail photos from the owner's photo shoot (Dec 2026) – public/images/gallery/. */
type T = Record<Lang, string>;
export interface GPic { id: string; alt: T; w?: number; h?: number }
export interface GTab { id: string; label: T; pics: GPic[] }

export const VENUE_TABS: GTab[] = [
  { id: 'stube', label: { de: 'Gaststube', en: 'Dining room' }, pics: [
    { id: 'r-heart', alt: { de: 'Gedeckter Tisch mit Herzstühlen, dahinter die Gaststube', en: 'Laid table with heart chairs, the dining room behind' } },
    { id: 'r-bench', alt: { de: 'Die Gaststube mit blauer Eckbank und Fenstern in den Schnee', en: 'The dining room with blue corner bench and windows onto the snow' } },
    { id: 'r-table', alt: { de: 'Tischdekoration mit Tannenzweigen und Gläsern', en: 'Table decoration with fir sprigs and glasses' } },
    { id: 'r-group', alt: { de: 'Lange Tafel für Gruppen unter dem Gondel-Wandbild', en: 'Long table for groups below the gondola mural' } },
    { id: 'r-window', alt: { de: 'Tische am Fenster mit Winterdekoration', en: 'Tables by the window with winter decoration' } },
    { id: 'r-lake', alt: { de: 'Ecktisch vor dem Bergsee-Wandbild', en: 'Corner table in front of the mountain-lake mural' } },
    { id: 'r-corner', alt: { de: 'Die Gaststube mit Blick in den verschneiten Garten', en: 'The dining room looking onto the snowy garden' } },
    { id: 'r-wide', alt: { de: 'Die ganze Gaststube mit Holzdecke und Korblampen', en: 'The whole dining room with wooden ceiling and wicker lamps' } },
  ] },
  { id: 'bar', label: { de: 'Bar & Stube', en: 'Bar & stube' }, pics: [
    { id: 'b-stube', alt: { de: 'Die Stube mit Kachelofen, Holztisch und Bergmotiv an der Bar', en: 'The stube with tiled stove, wooden table and mountain motif at the bar' } },
    { id: 'b-counter', alt: { de: 'Die Bar mit Bergmotiv neben dem Kachelofen', en: 'The bar with mountain motif next to the tiled stove' } },
    { id: 'b-window', alt: { de: 'Die Fensterbar mit Schaffellhockern', en: 'The window bar with sheepskin stools' } },
    { id: 'b-corner', alt: { de: 'Eckbank mit Herz-Fensterläden und warmem Licht', en: 'Corner bench with heart shutters and warm light' } },
    { id: 'b-table', alt: { de: 'Der große Stubentisch aus Altholz', en: 'The large stube table in reclaimed wood' } },
    { id: 'b-nook', alt: { de: 'Die Stube mit Blick zur Fensterbar', en: 'The stube looking towards the window bar' } },
    { id: 'b-signs', alt: { de: 'Wegweiser Winter BBQ, Ice Bar und Après Ski', en: 'Signposts Winter BBQ, Ice Bar and Après Ski' } },
  ] },
];

export const HOUSE_DETAILS: GPic[] = [
  { id: 'h-welcome', alt: { de: 'Treppengeländer aus Altholz und Welcome-Tafel', en: 'Reclaimed-wood banister and welcome board' } },
  { id: 'h-arch', alt: { de: 'Rundbogen zum Sitzplatz am Balkonfenster', en: 'Archway to the seat by the balcony window' } },
  { id: 'h-ski', alt: { de: 'Alte Holzski mit Lederbindung an der Wand', en: 'Old wooden skis with leather bindings on the wall' } },
  { id: 'h-heart', alt: { de: 'Kranz mit Herz „Treue“', en: 'Wreath with a heart reading “Treue”' } },
  { id: 'h-trees', alt: { de: 'Holzbäume und Schlitten als Wandschmuck', en: 'Wooden trees and a sled as wall decoration' } },
  { id: 'h-deer', alt: { de: 'Hirschmotiv auf Jute', en: 'Deer motif on jute' } },
];

export const GALLERY_COPY = {
  de: { venueEyebrow: 'Gaststube & Bar', venueTitle: 'Holz, Licht und Herz.', detailsEyebrow: 'Liebe zum Detail', detailsTitle: 'Kleine Dinge, die ankommen lassen.', detailsSub: 'Altholz, alte Ski, Herzen und Kerzenlicht – im ganzen Haus.' },
  en: { venueEyebrow: 'Dining room & bar', venueTitle: 'Wood, light and heart.', detailsEyebrow: 'Love of detail', detailsTitle: 'Little things that make you feel at home.', detailsSub: 'Reclaimed wood, old skis, hearts and candlelight – all through the house.' },
};
