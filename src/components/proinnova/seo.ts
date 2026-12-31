/**
 * Per-page <head> for the pre-rendered static site: title, description, canonical,
 * Open Graph and JSON-LD. Used only at build time (static-site/entry-server.tsx).
 */
import { CONTACT, SITE_URL } from "./site";
import { HOME_FAQS, HUB, SERVICES, servicePath, type Service } from "./services";
import { GUIDES, GUIDE_HUB, guidePath, guidesForService, type Guide } from "./guides";

// The search goes first and the brand closes (Dec 2026): the site already ranks for its own name,
// and "empresa constructora en Guatemala" was still outside the first 30 results.
export const HOME_TITLE = "Empresa Constructora en Guatemala | Grupo Proinnova";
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
  /** Last real change to the page's content (ISO). Goes to <lastmod> in the sitemap. */
  updated: string;
  /** Open Graph type; "website" unless set. */
  ogType?: "article";
}

/** Content dates per page. Change one only when that page's text really changes. */
const HOME_UPDATED = "2026-12-30";
const SERVICES_UPDATED = "2026-12-12";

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
  logo: { "@type": "ImageObject", url: `${SITE_URL}/logo-512.png`, width: 512, height: 512 },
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
    // Service pages whose guide links were added on 2026-12-30 changed with them.
    updated: guidesForService(s.slug).reduce((d, g) => (g.published > d ? g.published : d), SERVICES_UPDATED),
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
    updated: g.updated,
    ogType: "article",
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
          dateModified: g.updated,
          author: { "@id": ORG_ID },
          publisher: { "@id": ORG_ID },
          mainEntityOfPage: url,
          isPartOf: { "@id": `${SITE_URL}/#sitio` },
          about: g.related.map((r) => ({ "@id": `${abs(servicePath(r))}#servicio` })),
          ...(g.sources ? { citation: g.sources.map((c) => ({ "@type": "CreativeWork", name: c.label, url: c.url })) } : {}),
        },
        breadcrumbs([
          { name: "Inicio", path: "/" },
          { name: GUIDE_HUB.name, path: "/guia/" },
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
      updated: HOME_UPDATED,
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
      updated: SERVICES_UPDATED,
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
    {
      id: "guias",
      path: "/guia/",
      title: GUIDE_HUB.seoTitle,
      description: GUIDE_HUB.seoDescription,
      image: abs(GUIDE_HUB.heroJpg),
      preload: GUIDE_HUB.hero.src,
      updated: GUIDE_HUB.updated,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          organization,
          website,
          {
            "@type": "CollectionPage",
            "@id": `${SITE_URL}/guia/#pagina`,
            url: `${SITE_URL}/guia/`,
            name: GUIDE_HUB.h1,
            description: GUIDE_HUB.seoDescription,
            isPartOf: { "@id": `${SITE_URL}/#sitio` },
            publisher: { "@id": ORG_ID },
            hasPart: GUIDES.map((g) => ({ "@id": `${abs(guidePath(g.slug))}#guia` })),
          },
          breadcrumbs([
            { name: "Inicio", path: "/" },
            { name: GUIDE_HUB.name, path: "/guia/" },
          ]),
        ],
      },
    },
    ...GUIDES.map(guideMeta),
    {
      id: "404",
      path: "/404.html",
      title: "Página no encontrada | Grupo Proinnova",
      description: HOME_DESCRIPTION,
      image: `${SITE_URL}/og-image.jpg`,
      updated: SERVICES_UPDATED,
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
    `- [Todas las guías](${SITE_URL}/guia/): ${GUIDE_HUB.seoDescription}`,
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
    `<meta property="og:type" content="${m.ogType ?? "website"}" />`,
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
