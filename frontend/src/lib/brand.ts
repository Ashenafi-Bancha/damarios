/**
 * The brand in one place: name, short name, Amharic name, the three areas of work, website and email.
 * Change a value here and it changes everywhere on the website and in the admin.
 */
export const BRAND = {
  name: 'Damario’s Apparel Hub',
  nameCaps: 'DAMARIO’S APPAREL HUB',
  /** For small spaces (menu, browser tab, signatures). */
  short: 'Damario’s',
  shortCaps: 'DAMARIO’S',
  /** Amharic name: a transliteration until the owner confirms the official Amharic text. */
  nameAm: 'ዳማሪዮስ አፓረል ሀብ',
  shortAm: 'ዳማሪዮስ',
  /** The three areas of work, as on the brand line. */
  pillars: ['Garment Production', 'Skill Training', 'Global Placement'],
  pillarsAm: ['የአልባሳት ምርት', 'የክህሎት ስልጠና', 'ዓለም አቀፍ የሥራ ምደባ'],
  domain: 'damariosapparelhub.com',
  email: 'info@damariosapparelhub.com',
  founder: 'Dr. Senait Mario',
  place: 'Wolaita Sodo, Ethiopia',
} as const;

/** "GARMENT PRODUCTION · SKILL TRAINING · GLOBAL PLACEMENT" (or the Amharic line). */
export const brandLine = (am = false) => (am ? BRAND.pillarsAm : BRAND.pillars).join(' · ');
