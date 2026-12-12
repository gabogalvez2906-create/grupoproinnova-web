/**
 * Guides (/guia/<slug>/): long answers to what people ask before hiring a builder.
 * Same copy rules as services.ts: only claims the company already makes, no prices,
 * no invented clients, years or certifications.
 */
import ingenierosPlanos from "../../assets/obra/ingenieros-revisando-planos.webp";
import ingenierosPlanosJpg from "../../assets/obra/ingenieros-revisando-planos.jpg";
import type { Photo } from "./services";

export interface Guide {
  slug: string;
  /** Short name: breadcrumbs, footer. */
  name: string;
  seoTitle: string;
  seoDescription: string;
  eyebrow: string;
  h1: string;
  lead: string;
  hero: Photo;
  heroJpg: string;
  /** Date the content was written (ISO), for the Article schema. */
  published: string;
  intro: string[];
  steps: { title: string; body: string }[];
  closing: { title: string; paragraphs: string[] };
  faqs: { q: string; a: string }[];
  /** Service slugs linked at the end. */
  related: string[];
}

export const GUIDES: Guide[] = [
  {
    slug: "como-elegir-constructora-en-guatemala",
    name: "Cómo elegir una constructora",
    seoTitle: "Cómo Elegir una Empresa Constructora en Guatemala | Proinnova",
    seoDescription:
      "Guía para elegir una empresa constructora en Guatemala: presupuesto desglosado, cronograma, contrato, licencia, supervisión y obras entregadas. 8 puntos antes de firmar.",
    eyebrow: "Guía · Empresa constructora en Guatemala",
    h1: "Cómo elegir una empresa constructora en Guatemala",
    lead: "Ocho puntos que conviene revisar antes de firmar con una constructora, para que su obra se entregue a tiempo, dentro del presupuesto y sin sorpresas.",
    hero: { src: ingenierosPlanos, alt: "Ingenieros revisando los planos de una obra antes de construir" },
    heroJpg: ingenierosPlanosJpg,
    published: "2026-12-12",
    intro: [
      "Elegir constructora es la decisión que más pesa en el resultado de una obra. Dos empresas pueden presentar precios parecidos y terminar en obras muy distintas: una se entrega en la fecha acordada y la otra se alarga meses, con costos que nadie había mencionado al principio.",
      "La diferencia casi nunca está en el precio por metro cuadrado. Está en cómo se presupuesta, quién responde por el resultado completo y qué tan claro queda todo por escrito antes de empezar. Estos son los puntos que conviene revisar con cualquier empresa constructora en Guatemala, sea para una casa, una bodega, un local o un edificio.",
    ],
    steps: [
      {
        title: "Pida un presupuesto desglosado por actividad",
        body: "Un precio global por metro cuadrado no dice qué incluye. Un presupuesto desglosado separa terracería, cimentación, estructura, muros, instalaciones y acabados, con cantidades y unidades. Así puede comparar ofertas de verdad y detectar lo que una constructora dejó fuera para parecer más barata.",
      },
      {
        title: "Exija un cronograma por escrito",
        body: "Pregunte cuánto dura cada etapa y en qué orden se ejecuta. Un cronograma por escrito le permite saber si la obra va al día y es la base para reclamar si se atrasa. Desconfíe de quien solo le da una fecha de entrega sin explicar cómo va a llegar a ella.",
      },
      {
        title: "Busque un solo responsable de toda la obra",
        body: "Cuando el diseño, la obra gris, las instalaciones y los acabados quedan en manos distintas, cada uno responde solo por lo suyo y los problemas quedan en medio. Un contratista general coordina todas las especialidades y responde ante usted por el tiempo, el costo y la calidad del proyecto completo.",
      },
      {
        title: "Revise obras que la constructora ya entregó",
        body: "Pida ver proyectos terminados parecidos al suyo y, si puede, visite alguno. Una obra entregada dice más que cualquier render: cómo quedaron los acabados, cómo se resolvieron los detalles y si el cliente volvería a contratar a la misma empresa.",
      },
      {
        title: "Confirme que tiene capacidad real para su obra",
        body: "Pregunte cuántas obras lleva en paralelo y quién va a supervisar la suya. Una empresa saturada atrasa a todos sus clientes. Lo que importa es que su proyecto tenga supervisión técnica propia y un equipo asignado desde el inicio.",
      },
      {
        title: "Aclare quién hace los planos y la licencia",
        body: "La licencia de construcción se tramita ante la municipalidad con planos y documentación técnica. Defina desde el principio si la constructora se encarga del diseño, los planos, el cálculo estructural y el trámite, o si usted los aporta. Empezar sin licencia expone la obra a multas y paros.",
      },
      {
        title: "Ponga todo en un contrato claro",
        body: "El contrato debe describir el alcance, el presupuesto, la forma de pago ligada al avance, el cronograma, cómo se manejan los cambios y qué garantía cubre la obra. Si un cambio no está por escrito, después es difícil saber quién lo pidió y quién lo paga.",
      },
      {
        title: "Fíjese en cómo le informan el avance",
        body: "Pregunte cada cuánto recibirá reportes, con qué detalle y quién se los envía. Un buen constructor le muestra el avance contra el cronograma y el gasto contra el presupuesto, para que usted tome decisiones a tiempo y no al final.",
      },
    ],
    closing: {
      title: "Cómo trabajamos en Grupo Proinnova",
      paragraphs: [
        "Somos una empresa constructora guatemalteca que integra en un solo equipo el diseño, la obra civil, las estructuras, las instalaciones y los acabados. Antes de empezar le entregamos un presupuesto desglosado por actividad, sin costos ocultos, y un cronograma por escrito, y un solo responsable lo acompaña de la idea a la entrega.",
        "Hemos entregado más de 50 proyectos y tenemos capacidad para sostener más de ocho obras en simultáneo, cada una con su propia supervisión. Construimos casas, edificios, naves industriales, bodegas, locales comerciales y oficinas en todo el país.",
      ],
    },
    faqs: [
      {
        q: "¿Qué debe incluir el presupuesto de una constructora?",
        a: "El desglose por actividad con cantidades, unidades y precios: terracería, cimentación, estructura, muros, losas, instalaciones y acabados. También debe decir qué no incluye, para que pueda comparar ofertas en igualdad de condiciones.",
      },
      {
        q: "¿Es mejor contratar por partes o a un contratista general?",
        a: "Contratar por partes puede parecer más barato, pero deja la coordinación en sus manos y nadie responde por el conjunto. Un contratista general coordina todas las especialidades y responde por el resultado completo, lo que reduce atrasos y cambios en obra.",
      },
      {
        q: "¿Quién tramita la licencia de construcción?",
        a: "Puede hacerlo el propietario o la constructora. Conviene acordarlo desde el inicio. En Grupo Proinnova preparamos los planos y la documentación y gestionamos la licencia como parte del proyecto.",
      },
      {
        q: "¿Cómo sé si una constructora cumple los plazos?",
        a: "Pida un cronograma por escrito, pregunte por obras entregadas y hable con clientes anteriores si es posible. Confirme también cuántas obras lleva en paralelo y quién supervisará la suya.",
      },
    ],
    related: ["construccion-de-casas", "construccion-de-edificios", "naves-industriales"],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);

export const guidePath = (slug: string) => `/guia/${slug}/`;
