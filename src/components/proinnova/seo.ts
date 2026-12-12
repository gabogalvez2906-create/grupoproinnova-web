/**
 * Per-page <head> for the pre-rendered static site: title, description, canonical,
 * Open Graph and JSON-LD. Used only at build time (static-site/entry-server.tsx).
 */
import { CONTACT, SITE_URL } from "./site";
import { HOME_FAQS, HUB, SERVICES, servicePath, type Service } from "./services";
import { GUIDES, guidePath, type Guide } from "./guides";

// Brand first: "Grupo Proinnova" competes with unrelated namesakes (an agricultural project, a
// Spanish firm), so the name leads; "empresa constructora en Guatemala" carries the head search.
export const HOME_TITLE = "Grupo Proinnova | Empresa Constructora en Guatemala";
export const HOME_DESCRIPTION =
  "Grupo Proinnova, empresa constructora en Guatemala: casas, edificios, naves industriales, obra civil, estructuras metálicas y remodelaciones. Cotice su obra.";

export interface PageMeta {
  /** Matches `data-page` on <body>, which tells the client what to hydrate. */
  id: string;
  path: string;
  title: string;
  description: string;
  image: string;
  /** Hero image to preload (the page's largest paint). */
  preload?: string;
  jsonLd: object;
  noindex?: boolean;
}

const abs = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path}`);

const ORG_ID = `${SITE_URL}/#empresa`;

const KNOWS_ABOUT = [
  "Construcción de naves industriales",
  "Construcción de bodegas",
  "Construcción de edificios",
  "Construcción de locales comerciales y restaurantes",
  "Remodelación de oficinas y locales comerciales",
  "Estructuras metálicas",
  "Obra civil y movimiento de tierras",
  "Diseño arquitectónico y planos de construcción",
  "Diseño y construcción de casas",
  "Acabados de construcción",
  "Tablayeso y cielos falsos",
  "Instalaciones hidrosanitarias (plomería) y eléctricas",
];

const organization = {
  "@type": "GeneralContractor",
  "@id": ORG_ID,
  name: "Grupo Proinnova",
  alternateName: "Proinnova",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/favicon.svg`,
  image: `${SITE_URL}/og-image.jpg`,
  description: HOME_DESCRIPTION,
  slogan: "La obra no se apaga.",
  telephone: CONTACT.phones[0],
  email: CONTACT.email,
  address: { "@type": "PostalAddress", addressLocality: "Ciudad de Guatemala", addressCountry: "GT" },
  areaServed: { "@type": "Country", name: "Guatemala" },
  knowsLanguage: "es",
  // What the company does, core lines first. Search engines and AI answers read this to
  // describe the business; installations are listed last on purpose (see ServicesInteractive).
  knowsAbout: KNOWS_ABOUT,
  sameAs: [...Object.values(CONTACT.social), CONTACT.googleProfile],
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    opens: CONTACT.opens,
    closes: CONTACT.closes,
  },
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Servicios de construcción",
    itemListElement: [
      ...SERVICES.map((s) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: s.name, url: abs(servicePath(s.slug)) },
      })),
    ],
  },
};

const website = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#sitio`,
  url: `${SITE_URL}/`,
  name: "Grupo Proinnova",
  alternateName: ["Proinnova", "grupoproinnova.com"],
  inLanguage: "es-GT",
  publisher: { "@id": ORG_ID },
};

const breadcrumbs = (items: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: it.name,
    item: abs(it.path),
  })),
});

function serviceMeta(s: Service): PageMeta {
  const url = abs(servicePath(s.slug));
  return {
    id: `servicio:${s.slug}`,
    path: servicePath(s.slug),
    title: s.seoTitle,
    description: s.seoDescription,
    image: abs(s.heroJpg),
    preload: s.hero.src,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        organization,
        website,
        {
          "@type": "Service",
          "@id": `${url}#servicio`,
          name: s.h1,
          serviceType: s.name,
          description: s.seoDescription,
          url,
          image: abs(s.heroJpg),
          provider: { "@id": ORG_ID },
          areaServed: { "@type": "Country", name: "Guatemala" },
        },
        breadcrumbs([
          { name: "Inicio", path: "/" },
          { name: "Servicios", path: "/servicios/" },
          { name: s.name, path: servicePath(s.slug) },
        ]),
        {
          "@type": "FAQPage",
          mainEntity: s.faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      ],
    },
  };
}

function guideMeta(g: Guide): PageMeta {
  const url = abs(guidePath(g.slug));
  return {
    id: `guia:${g.slug}`,
    path: guidePath(g.slug),
    title: g.seoTitle,
    description: g.seoDescription,
    image: abs(g.heroJpg),
    preload: g.hero.src,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        organization,
        website,
        {
          "@type": "Article",
          "@id": `${url}#guia`,
          headline: g.h1,
          description: g.seoDescription,
          url,
          image: abs(g.heroJpg),
          inLanguage: "es-GT",
          datePublished: g.published,
          dateModified: g.published,
          author: { "@id": ORG_ID },
          publisher: { "@id": ORG_ID },
          mainEntityOfPage: url,
        },
        breadcrumbs([
          { name: "Inicio", path: "/" },
          { name: g.name, path: guidePath(g.slug) },
        ]),
        {
          "@type": "FAQPage",
          mainEntity: g.faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      ],
    },
  };
}

export function pageMetas(): PageMeta[] {
  return [
    {
      id: "home",
      path: "/",
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      image: `${SITE_URL}/og-image.jpg`,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          organization,
          website,
          {
            "@type": "FAQPage",
            "@id": `${SITE_URL}/#preguntas`,
            mainEntity: HOME_FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ],
      },
    },
    {
      id: "servicios",
      path: "/servicios/",
      title: HUB.seoTitle,
      description: HUB.seoDescription,
      image: abs(HUB.heroJpg),
      preload: HUB.hero.src,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          organization,
          website,
          {
            "@type": "CollectionPage",
            "@id": `${SITE_URL}/servicios/#pagina`,
            url: `${SITE_URL}/servicios/`,
            name: HUB.h1,
            description: HUB.seoDescription,
            isPartOf: { "@id": `${SITE_URL}/#sitio` },
            about: { "@id": ORG_ID },
          },
          breadcrumbs([
            { name: "Inicio", path: "/" },
            { name: "Servicios", path: "/servicios/" },
          ]),
        ],
      },
    },
    ...SERVICES.map(serviceMeta),
    ...GUIDES.map(guideMeta),
    {
      id: "404",
      path: "/404.html",
      title: "Página no encontrada | Grupo Proinnova",
      description: HOME_DESCRIPTION,
      image: `${SITE_URL}/og-image.jpg`,
      jsonLd: { "@context": "https://schema.org", "@graph": [organization] },
      noindex: true,
    },
  ];
}

/**
 * /llms.txt (llmstxt.org): a plain summary of the company for ChatGPT, Copilot, Gemini and
 * Perplexity, built from the same data as the pages so it never drifts. Core lines of
 * business come first; installations are one specialty among twelve, not the headline.
 */
export function llmsTxt(): string {
  const lines = [
    "# Grupo Proinnova",
    "",
    `> ${HOME_DESCRIPTION}`,
    "",
    "Grupo Proinnova es una empresa constructora y contratista general en Guatemala. Un solo equipo diseña, construye y remodela proyectos comerciales, industriales y residenciales: naves industriales y bodegas, edificios llave en mano, locales comerciales y restaurantes, remodelación de oficinas y espacios corporativos, estructuras metálicas, obra civil y movimiento de tierras, diseño arquitectónico y planos, acabados, tablayeso y cielos falsos, y diseño y construcción de casas. También ejecuta instalaciones eléctricas e hidrosanitarias, integradas a la obra o como trabajo independiente.",
    "",
    "Más de 50 proyectos entregados y capacidad para más de 8 obras en simultáneo. Presupuesto desglosado y un solo responsable de la idea a la entrega.",
    "",
    `Contacto: ${CONTACT.whatsappLabel} (teléfono y WhatsApp) · ${CONTACT.email} · ${CONTACT.hours} · ${CONTACT.location}.`,
    "",
    "## Servicios",
    "",
    ...SERVICES.map((s) => `- [${s.h1}](${abs(servicePath(s.slug))}): ${s.seoDescription}`),
    "",
    "## Guías",
    "",
    ...GUIDES.map((g) => `- [${g.h1}](${abs(guidePath(g.slug))}): ${g.seoDescription}`),
    "",
    "## Empresa",
    "",
    `- [Inicio](${SITE_URL}/): quiénes somos, valores, servicios, casos de éxito y contacto.`,
    `- [Todos los servicios](${SITE_URL}/servicios/): ${HUB.seoDescription}`,
    "",
  ];
  return lines.join("\n");
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The block that replaces `<!--seo-->…<!--/seo-->` in the built index.html. */
export function headHtml(m: PageMeta): string {
  const url = abs(m.path);
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    m.noindex
      ? `<meta name="robots" content="noindex, follow" />`
      : `<meta name="robots" content="index, follow, max-image-preview:large" />`,
    m.noindex ? "" : `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:site_name" content="Grupo Proinnova" />`,
    `<meta property="og:locale" content="es_GT" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:image" content="${esc(m.image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    m.preload ? `<link rel="preload" as="image" href="${esc(m.preload)}" fetchpriority="high" />` : "",
    // `</` inside JSON would close the script tag early.
    `<script type="application/ld+json">${JSON.stringify(m.jsonLd).replace(/</g, "\\u003c")}</script>`,
  ];
  return tags.filter(Boolean).join("\n    ");
}
