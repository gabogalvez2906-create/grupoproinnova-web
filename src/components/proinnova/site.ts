/** Canonical origin of the published site (GitHub Pages custom domain). */
export const SITE_URL = "https://grupoproinnova.com";

/** Single source of truth for company details shown across the site. */
export const CONTACT = {
  // Alias on Hostinger that delivers to ggalvez@grupoproinnova.com.
  email: "contacto@grupoproinnova.com",
  // First = main line (also the WhatsApp number); it is the telephone in the JSON-LD.
  phones: ["+502 4214 1321", "+502 4142 0285"],
  // WhatsApp goes to the second number (Gabo, 2026-09-23). Keep both fields in step.
  whatsapp: "50242141321",
  whatsappLabel: "+502 4214 1321",
  // Attention hours, Monday to Saturday (Gabo, 2026-12-06; matches the Google Business Profile). Also emitted as openingHoursSpecification.
  hours: "Lunes a sábado, de 7:00 a. m. a 7:00 p. m.",
  hoursShort: "Lunes a sábado, 7 a. m. a 7 p. m.",
  opens: "07:00",
  closes: "19:00",
  /** Official profiles; also emitted as `sameAs` in the JSON-LD. */
  social: { linkedin: "https://www.linkedin.com/company/grupo-proinnova/" },
  /** Google Business Profile (Maps CID). Emitted in `sameAs`, not shown as a link. */
  googleProfile: "https://www.google.com/maps?cid=16335641489318755706",
  website: "grupoproinnova.com",
  location: "Ciudad de Guatemala, Guatemala",
} as const;

/**
 * Google Analytics 4 measurement ID: account "Grupo Proinnova", property "grupoproinnova.com",
 * web stream 16398136620 (gabogalvez2906, created 2026-11-23). Empty = analytics off.
 * See analytics.ts.
 */
export const GA_ID: string = "G-S1WL4PEL2E";

/** Floors in the hero model. The hero's level meter reads this too, so they stay in sync. */
export const BUILDING_FLOORS = 8;

export function waHref(text: string) {
  return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/\s+/g, "")}`;
}
