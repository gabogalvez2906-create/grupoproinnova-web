/**
 * Guides (/guia/<slug>/): long answers to what people ask before hiring a builder.
 * Same copy rules as services.ts: only claims the company already makes, no prices,
 * no invented clients, years or certifications.
 */
import ingenierosPlanos from "../../assets/obra/ingenieros-revisando-planos.webp";
import ingenierosPlanosJpg from "../../assets/obra/ingenieros-revisando-planos.jpg";
import naveTragaluces from "../../assets/obra/nave-industrial-tragaluces.webp";
import naveTragalucesJpg from "../../assets/obra/nave-industrial-tragaluces.jpg";
import oficinaTablayeso from "../../assets/obra/oficina-remodelacion-tablayeso.webp";
import oficinaTablayesoJpg from "../../assets/obra/oficina-remodelacion-tablayeso.jpg";
import obrerosColado from "../../assets/obra/obreros-colado-losa.webp";
import obrerosColadoJpg from "../../assets/obra/obreros-colado-losa.jpg";
import type { Photo } from "./services";

/** A small reference table inside a guide. First cell of each row is its heading. */
export interface GuideTable {
  eyebrow: string;
  title: string;
  intro: string;
  head: string[];
  rows: string[][];
  note?: string;
  /** Short values: keeps its columns on a phone instead of stacking. */
  compact?: boolean;
}

export interface Guide {
  slug: string;
  /** Short name: breadcrumbs, footer. */
  name: string;
  /** One line for the guides index. */
  summary: string;
  seoTitle: string;
  seoDescription: string;
  eyebrow: string;
  h1: string;
  lead: string;
  hero: Photo;
  heroJpg: string;
  /** Date the content was written (ISO), for the Article schema. */
  published: string;
  /** Last real change to the content (ISO); also the page's lastmod in the sitemap. */
  updated: string;
  introEyebrow: string;
  introTitle: string;
  intro: string[];
  stepsEyebrow: string;
  stepsTitle: string;
  /** Secondary link in the hero, jumps to the steps (or to the calculator when there is one). */
  jump: { href: string; label: string };
  steps: { title: string; body: string }[];
  /** Interactive block shown right after the intro. */
  calculator?: "tablayeso";
  table?: GuideTable;
  closing: { title: string; paragraphs: string[] };
  faqs: { q: string; a: string }[];
  /** Documents the figures come from. Only sources somebody actually read. */
  sources?: { label: string; url: string }[];
  /** Service slugs linked at the end; those service pages link back to the guide. */
  related: string[];
}

export const GUIDES: Guide[] = [
  {
    slug: "como-elegir-constructora-en-guatemala",
    name: "Cómo elegir una constructora",
    summary: "Ocho puntos que conviene revisar antes de firmar: presupuesto, cronograma, contrato, licencia y supervisión.",
    seoTitle: "Cómo Elegir una Empresa Constructora en Guatemala | Proinnova",
    seoDescription:
      "Guía para elegir una empresa constructora en Guatemala: presupuesto desglosado, cronograma, contrato, licencia, supervisión y obras entregadas. 8 puntos antes de firmar.",
    eyebrow: "Guía · Empresa constructora en Guatemala",
    h1: "Cómo elegir una empresa constructora en Guatemala",
    lead: "Ocho puntos que conviene revisar antes de firmar con una constructora, para que su obra se entregue a tiempo, dentro del presupuesto y sin sorpresas.",
    hero: { src: ingenierosPlanos, alt: "Ingenieros revisando los planos de una obra antes de construir" },
    heroJpg: ingenierosPlanosJpg,
    published: "2026-12-12",
    updated: "2026-12-12",
    introEyebrow: "Antes de firmar",
    introTitle: "La constructora define el resultado de su obra.",
    stepsEyebrow: "Qué revisar",
    stepsTitle: "Ocho puntos para elegir bien",
    jump: { href: "#puntos", label: "Ver los 8 puntos ↓" },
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
  {
    slug: "licencia-de-construccion-guatemala",
    name: "Licencia de construcción",
    summary: "Qué documentos y planos pide la Municipalidad de Guatemala, y qué trabajos van por el trámite de modificación ligera.",
    seoTitle: "Licencia de Construcción en Guatemala: Requisitos | Proinnova",
    seoDescription:
      "Requisitos de la licencia de construcción en la Ciudad de Guatemala: formularios F08 y F11, documentos y planos firmados. Con fuentes oficiales.",
    eyebrow: "Guía · Licencia de construcción",
    h1: "Licencia de construcción en Guatemala: requisitos y planos",
    lead: "Qué papeles, planos y firmas se necesitan para pedir la licencia de una casa, una ampliación o una remodelación, según los formularios de la Municipalidad de Guatemala.",
    hero: { src: obrerosColado, alt: "Cuadrilla fundiendo una losa de concreto con supervisión en obra" },
    heroJpg: obrerosColadoJpg,
    published: "2026-12-30",
    updated: "2026-12-30",
    introEyebrow: "Antes de construir",
    introTitle: "La licencia se arma con los planos, no al final.",
    stepsEyebrow: "Requisitos",
    stepsTitle: "Lo que conviene tener listo",
    jump: { href: "#puntos", label: "Ver los requisitos ↓" },
    intro: [
      "La licencia de construcción la extiende la municipalidad del lugar donde está el terreno. Cada municipio tiene sus propios formularios, así que lo primero es confirmar los requisitos vigentes en la suya.",
      "Esta guía resume lo que publica la Ventanilla Única de la Municipalidad de Guatemala para vivienda unifamiliar de hasta 700 m². Construir un comercio, una bodega o un edificio sigue otra ruta, y hay que consultarla antes de diseñar.",
      "La mayor parte del expediente sale del diseño: planos firmados, cálculo estructural y estudio del suelo. Por eso conviene preparar la licencia al mismo tiempo que los planos y no cuando la obra ya quiere empezar.",
    ],
    steps: [
      {
        title: "Papeles de la propiedad",
        body: "Certificación del Registro General de la Propiedad con el historial completo del inmueble, emitida en los últimos seis meses, y solvencia municipal. Si quien construye alquila el inmueble, también el contrato vigente y, si el contrato no lo dice, la autorización del propietario para construir.",
      },
      {
        title: "Papeles del solicitante",
        body: "DPI vigente y boleto de ornato. Si la propiedad está a nombre de una empresa, los documentos de la representación legal inscritos y vigentes.",
      },
      {
        title: "Planos arquitectónicos",
        body: "Plantas acotadas de todos los niveles, elevaciones y secciones. Para ampliar o remodelar una casa, además, fotografías a color de lo que ya está construido.",
      },
      {
        title: "Estructura y suelo",
        body: "Planos estructurales firmados, sellados y timbrados, memoria de diseño estructural, estudio geotécnico y declaración jurada de quien diseña la estructura y de quien ejecuta la obra. También se pide cumplir la norma NRD-1 de CONRED.",
      },
      {
        title: "Profesional colegiado activo",
        body: "Los planos los respalda un arquitecto o ingeniero con colegiado activo. La municipalidad lo verifica al ingresar el expediente.",
      },
      {
        title: "Dictámenes de otras instituciones",
        body: "Constancia de ingreso del trámite ambiental ante el MARN y, para completar el expediente, su resolución favorable. Dictamen del Ministerio de Salud en proyectos de más de 500 m² y del INAB si se cortan árboles con más de 10 m³ de volumen.",
      },
    ],
    table: {
      eyebrow: "Municipalidad de Guatemala",
      title: "¿Licencia completa o modificación ligera?",
      intro: "No todo trabajo necesita el expediente completo. Estos son los dos formularios que sirven para una vivienda.",
      head: ["", "Formulario F08", "Formulario F11"],
      rows: [
        ["Para qué sirve", "Vivienda unifamiliar nueva, ampliación o remodelación de hasta 700 m²", "Modificaciones ligeras"],
        [
          "Ejemplos",
          "Construir la casa, ampliarla más de 30 m² o remodelarla a fondo",
          "Pintura, repellos, cambio de puertas y ventanas, reparación de techo de hasta 100 m², ampliación de vivienda de hasta 30 m²",
        ],
        ["Planos", "Juego completo, firmado, sellado y timbrado", "Plano de lo actual y del área a intervenir, a escala legible"],
        ["Costo del trámite", "Consúltelo en la ventanilla municipal", "Sin costo, según el propio formulario"],
        [
          "No aplica en",
          "Centro Histórico, conjuntos históricos, áreas de amortiguamiento, Santa Clara ni cambios de uso de suelo",
          "Centro Histórico, conjuntos históricos ni áreas de amortiguamiento",
        ],
      ],
      note: "Aunque un trabajo entre como modificación ligera, algunos, como ampliar o cambiar lámina por losa, piden la declaración firmada de un arquitecto o ingeniero.",
    },
    closing: {
      title: "Nosotros preparamos el expediente",
      paragraphs: [
        "En Grupo Proinnova hacemos los planos arquitectónicos, estructurales y de instalaciones, y gestionamos la licencia como parte del proyecto. Así el diseño, el trámite y la obra quedan en manos de un solo responsable.",
        "Si ya tiene planos, los revisamos con usted y le decimos qué falta antes de ingresarlos.",
      ],
    },
    faqs: [
      {
        q: "¿Qué necesito para una licencia de construcción en la Ciudad de Guatemala?",
        a: "Para una casa de hasta 700 m², entre otros: formulario F08, formulario de distancias mínimas de seguridad en obra, DPI, certificación del Registro General de la Propiedad de los últimos seis meses, solvencia municipal, boleto de ornato, trámite ambiental ante el MARN, planos arquitectónicos y estructurales firmados por un profesional colegiado activo, memoria estructural y estudio geotécnico.",
      },
      {
        q: "¿Necesito licencia para remodelar mi casa?",
        a: "Depende del trabajo. En la Ciudad de Guatemala, pintar, repellar, cambiar puertas y ventanas o ampliar hasta 30 m² una vivienda se tramita como modificación ligera con el formulario F11. Una remodelación mayor usa el formulario F08.",
      },
      {
        q: "¿Los requisitos son iguales en todos los municipios?",
        a: "No. Cada municipalidad tiene sus formularios. Villa Nueva, por ejemplo, separa los requisitos de vivienda según si la obra pasa o no de 36 m². Confirme siempre en la municipalidad donde está el terreno.",
      },
      {
        q: "¿Cuánto tarda la licencia?",
        a: "Los formularios que revisamos no publican un plazo. En la práctica depende de que el expediente entre completo y de los dictámenes de otras instituciones que pida su proyecto. Consulte el tiempo vigente en la ventanilla de su municipalidad.",
      },
      {
        q: "¿Una bodega o un local comercial usan el mismo formulario?",
        a: "No. El F08 es solo para vivienda unifamiliar de hasta 700 m². Una obra nueva de comercio, bodega o industria lleva otra ruta. Algunos trabajos menores en un local, como pintar, cambiar puertas o reparar el techo, sí pueden ir como modificación ligera con el F11.",
      },
    ],
    sources: [
      { label: "Municipalidad de Guatemala, guía de requisitos del formulario F08", url: "https://vu.muniguate.com/media/formularios/GUIA_09F_F08_V9.pdf" },
      {
        label: "Municipalidad de Guatemala, formulario F11 de modificación ligera",
        url: "https://vu.muniguate.com/media/formularios/FORMULARIO_F11_MODIFICACI%C3%93N_LIGERA_V9.pdf",
      },
      { label: "Municipalidad de Guatemala, formularios de la Ventanilla Única", url: "https://vu.muniguate.com/docs/" },
      {
        label: "Municipalidad de Villa Nueva, formulario residencial",
        url: "https://www.villanueva.gob.gt/wp-content/uploads/2024/06/municipalidad-villanueva-guatemala-formulario_residencial-vn.pdf",
      },
      { label: "CONRED, Normas para la Reducción de Desastres", url: "https://conred.gob.gt/site/Normas-para-la-Reduccion-de-Desastres" },
    ],
    related: ["diseno-arquitectonico", "construccion-de-casas", "remodelaciones"],
  },
  {
    slug: "cuanto-tablayeso-necesito",
    name: "Calculadora de tablayeso",
    summary: "Calcule planchas, postes, canales, tornillos y pasta para un muro o un cielo falso con sus medidas.",
    seoTitle: "Calculadora de Tablayeso: Planchas por m² | Grupo Proinnova",
    seoDescription:
      "Calcule cuántas planchas de tablayeso, postes, canales, tornillos y pasta lleva su muro o cielo falso en Guatemala. Medidas de plancha y tipos según el uso.",
    eyebrow: "Guía y calculadora · Tablayeso en Guatemala",
    h1: "Cuánto tablayeso necesito para un muro o un cielo falso",
    lead: "Escriba las medidas de su muro o de su cielo y vea al instante cuántas planchas y cuánto material lleva. Sirve para revisar una cotización o planificar una remodelación.",
    hero: { src: oficinaTablayeso, alt: "Oficina en remodelación con divisiones de tablayeso e iluminación indirecta" },
    heroJpg: oficinaTablayesoJpg,
    published: "2026-12-30",
    updated: "2026-12-30",
    introEyebrow: "Antes de comprar",
    introTitle: "Un muro lleva tablayeso por los dos lados.",
    stepsEyebrow: "Para que quede bien",
    stepsTitle: "Lo que la cuenta no dice",
    jump: { href: "#calculadora", label: "Ir a la calculadora ↓" },
    intro: [
      "Una plancha de tablayeso de 4 × 8 pies mide 1.22 × 2.44 metros y cubre 2.98 m². El error más común al calcular es olvidar que una división se forra por las dos caras: un muro de 10 m² necesita unos 21 m² de plancha, es decir, 8 planchas.",
      "La calculadora usa los rendimientos por metro cuadrado del manual técnico de un fabricante, para un muro de una capa por cara con postes cada 61 cm y para un cielo liso corrido. Es una referencia para planificar: la cantidad final sale de las medidas tomadas en el sitio.",
    ],
    calculator: "tablayeso",
    steps: [
      {
        title: "Elija la plancha según el lugar",
        body: "La regular de media pulgada es para interiores secos. En áreas húmedas se usa plancha resistente a la humedad. Donde se pide resistencia al fuego, la plancha especial es solo una parte: cuenta el muro completo, con su estructura y sus sellos.",
      },
      {
        title: "Respete la separación de postes",
        body: "El manual consultado trabaja con postes a cada 61 cm como máximo en este tipo de muro. Separarlos más le quita rigidez al muro.",
      },
      {
        title: "Refuerce donde va a colgar peso",
        body: "Muebles altos, pantallas, lavamanos y puertas necesitan refuerzo dentro del muro. Se decide antes de cerrar, porque después hay que abrir.",
      },
      {
        title: "Deje juntas de control",
        body: "En tramos largos se dejan juntas para que el movimiento no raje el acabado: a no más de 9 m en muros y 15 m en cielos, según el manual.",
      },
      {
        title: "Primero las instalaciones",
        body: "Electricidad, datos, agua y climatización se prueban antes de colocar la segunda cara o de cerrar el cielo. Abrir un muro terminado cuesta más que esperar un día.",
      },
      {
        title: "La junta es la mitad del trabajo",
        body: "Cinta, pasta en varias manos, lijado y pintura. Un muro bien armado con juntas mal tratadas se ve mal a los pocos meses.",
      },
    ],
    table: {
      eyebrow: "Material por metro cuadrado",
      title: "Cuánto lleva cada m²",
      compact: true,
      intro: "Los mismos rendimientos que usa la calculadora, por si prefiere hacer la cuenta a mano.",
      head: ["Material", "Muro, dos caras", "Cielo liso"],
      rows: [
        ["Plancha", "2.10 m²", "1.05 m²"],
        ["Postes metálicos", "2.0 m", "No lleva"],
        ["Canales metálicos", "0.90 m", "No lleva"],
        ["Canal listón", "No lleva", "2.0 m"],
        ["Canaleta de carga", "No lleva", "1.3 m"],
        ["Ángulo de amarre", "No lleva", "El perímetro"],
        ["Tornillos", "24", "12"],
        ["Pasta para juntas", "1.8 kg", "0.9 kg"],
        ["Cinta para juntas", "2.10 m", "1.10 m"],
      ],
      note: "Postes, canales, ángulo y cinta van en metros lineales. Muro: una capa por cara, postes a cada 61 cm. Cielo: plano, sin columnas ni desniveles. No incluye tornillos de armado, anclajes ni alambre de suspensión.",
    },
    closing: {
      title: "Si prefiere que lo instalemos nosotros",
      paragraphs: [
        "En Grupo Proinnova suministramos e instalamos tablayeso y cielos falsos como parte de su obra o remodelación: estructura, planchas, instalaciones coordinadas, pasta y pintura, con un solo responsable.",
        "Envíenos el resultado de la calculadora o las medidas de su espacio, y le preparamos un presupuesto desglosado.",
      ],
    },
    faqs: [
      {
        q: "¿Cuánto mide una plancha de tablayeso?",
        a: "La más común mide 4 × 8 pies, que son 1.22 × 2.44 metros, y cubre 2.98 m². También se fabrica de 1.22 × 3.05 metros para muros más altos.",
      },
      {
        q: "¿Cuántas planchas lleva un muro de 10 m²?",
        a: "Unas 8 planchas de 4 × 8 pies, contando las dos caras y un 5 % adicional para cortes. Si el muro solo se forra por un lado, la mitad.",
      },
      {
        q: "¿Cuántas planchas lleva un cielo falso de 20 m²?",
        a: "Alrededor de 8 planchas de 4 × 8 pies para un cielo liso, con un 5 % adicional para cortes. Los desniveles, cajillos y nichos para luz indirecta suman material.",
      },
      {
        q: "¿Qué tablayeso se usa en un baño?",
        a: "Plancha resistente a la humedad. La zona de la ducha, donde el agua pega directo, se resuelve aparte: consúltela con quien instala antes de comprar.",
      },
      {
        q: "¿Cuánto cuesta el tablayeso instalado en Guatemala?",
        a: "Depende del área, la altura, el tipo de plancha, el acabado y las instalaciones que van por dentro. Con sus medidas le preparamos un presupuesto desglosado por actividad.",
      },
    ],
    sources: [
      {
        label: "USG, manual técnico de sistemas de tablero de yeso (rendimientos en las páginas 29 y 35)",
        url: "https://www.usg.com/content/dam/USG_Marketing_Communications/mexico/product_promotional_materials/finished_assets/manual-tecnico-usg-tablaroca-es.pdf",
      },
    ],
    related: ["tablayeso-y-cielos-falsos", "remodelaciones", "acabados"],
  },
  {
    slug: "como-planificar-una-bodega-industrial",
    name: "Cómo planificar una bodega",
    summary: "Altura, andenes, patio de maniobras, piso y salidas de emergencia: lo que conviene definir antes de pedir planos.",
    seoTitle: "Cómo Planificar una Bodega Industrial en Guatemala | Proinnova",
    seoDescription:
      "Qué definir antes de construir una bodega en Guatemala: altura libre, andenes, patio para contenedores, piso, salidas de emergencia y permisos.",
    eyebrow: "Guía · Bodegas industriales en Guatemala",
    h1: "Cómo planificar una bodega industrial",
    lead: "Las medidas y decisiones que conviene tener claras antes de pedir planos: altura, andenes, patio de maniobras, piso, salidas de emergencia y permisos.",
    hero: { src: naveTragaluces, alt: "Nave industrial con estructura metálica y tragaluces en la cubierta" },
    heroJpg: naveTragalucesJpg,
    published: "2026-12-30",
    updated: "2026-12-30",
    introEyebrow: "Antes de los planos",
    introTitle: "Una bodega se mide desde el camión y la tarima.",
    stepsEyebrow: "Qué definir",
    stepsTitle: "Nueve decisiones antes de construir",
    jump: { href: "#puntos", label: "Ver las 9 decisiones ↓" },
    intro: [
      "Es fácil empezar por los metros cuadrados. Pero lo que hace que una bodega funcione es otra cosa: a qué altura se guarda, por dónde entra el contenedor, cuánto pesa lo almacenado y por dónde sale la gente en una emergencia.",
      "Cambiar cualquiera de esas respuestas con la obra empezada es caro, porque mueven la estructura, el piso o el terreno. Estas son las decisiones que conviene llevar resueltas, con medidas de referencia y de dónde salen.",
    ],
    steps: [
      {
        title: "Qué guarda y cómo",
        body: "Tipo de producto, peso por tarima y rotación. Una tarima común mide 1.00 × 1.20 m. De ahí salen las filas, los pasillos y el equipo que va a circular.",
      },
      {
        title: "Altura libre",
        body: "Se cuenta desde el piso hasta lo más bajo del techo, incluidas lámparas y tuberías. La guía del Logistics Cluster pide no acercar los racks a menos de 2 m del techo.",
      },
      {
        title: "Pasillos y montacargas",
        body: "El ancho del pasillo lo define el equipo. Elija primero el modelo de montacargas y use el dato de su ficha técnica, no una medida general.",
      },
      {
        title: "Andenes de carga",
        body: "La altura usual del andén es de 1.22 a 1.32 m. Si llegan camiones pequeños y contenedores, hacen falta niveladores o una rampa aparte.",
      },
      {
        title: "Patio de maniobras",
        body: "Es lo que más se subestima. Un camión de 19.8 m de largo total necesita al menos 41.2 m libres frente al andén, según una guía de la industria de Estados Unidos.",
      },
      {
        title: "Terreno y suelo",
        body: "Un estudio de suelos antes de comprar o diseñar dice cuánto relleno, corte y cimentación hará falta. También defina hacia dónde sale el agua de lluvia.",
      },
      {
        title: "Piso industrial",
        body: "Se diseña con el peso de los racks y del montacargas cargado, no solo con el espesor. Entregue esos datos al diseñador estructural desde el inicio.",
      },
      {
        title: "Salidas de emergencia",
        body: "La norma NRD-2 de CONRED calcula una persona por cada 45 m² de bodega y pide dos salidas a partir de 30 personas. Aplica a edificaciones con acceso de terceros.",
      },
      {
        title: "Permisos y servicios",
        body: "Uso de suelo, trámite ambiental, licencia, energía y agua. Confirme en la municipalidad que el terreno admite bodega antes de invertir en planos.",
      },
    ],
    table: {
      eyebrow: "Medidas de referencia",
      title: "Números para empezar",
      intro: "Sirven para dibujar la primera idea. El diseño final depende de su operación y de su terreno.",
      head: ["Elemento", "Medida", "Para qué sirve"],
      rows: [
        ["Contenedor de 40 pies high cube", "12.19 m de largo, 2.44 m de ancho y 2.90 m de alto", "Portones, patio y radio de giro. La altura sobre el camión es mayor"],
        ["Altura del andén", "1.22 a 1.32 m", "Que el piso de la bodega quede al nivel del furgón"],
        ["Puerta de andén", "2.44 a 3.05 m de ancho, hasta 3.05 m de alto", "La de 2.74 m de ancho es la recomendada para furgones; la de 3.05 m de alto, la más versátil"],
        ["Entre centros de puertas", "3.66 m mínimo, 4.27 m con sellos o cortinas", "Que dos camiones quepan lado a lado"],
        ["Pendiente de una rampa de acceso", "No más de 10 %", "Que el camión descargue sin problema"],
        ["Distancia a una salida de emergencia", "Hasta 45 m sin rociadores o 60 m con rociadores", "Norma NRD-2 de CONRED"],
        ["Ancho de salida de emergencia", "90 cm como mínimo con menos de 50 personas, 110 cm o más si pasan de 50", "Norma NRD-2 de CONRED"],
      ],
      note: "Ejemplo con la NRD-2: una bodega de 2,000 m² da 45 personas (2,000 ÷ 45, redondeado hacia arriba) y necesita dos salidas. Las medidas de andenes vienen de guías de la industria en pies y pulgadas, convertidas a metros.",
    },
    closing: {
      title: "De la primera idea a la entrega",
      paragraphs: [
        "En Grupo Proinnova construimos bodegas y naves industriales completas: movimiento de tierras, cimentación, estructura metálica, cubierta, piso industrial e instalaciones, bajo un solo contrato.",
        "Cuéntenos qué va a guardar, qué camiones llegan y dónde está el terreno. Con eso definimos el alcance y le entregamos un presupuesto desglosado.",
      ],
    },
    faqs: [
      {
        q: "¿Qué altura debe tener una bodega industrial?",
        a: "La que resulte de su almacenamiento: la altura de la última tarima más el espacio libre hasta el techo. La guía del Logistics Cluster recomienda no acercar los racks a menos de 2 m del techo.",
      },
      {
        q: "¿Cuánto espacio necesita un contenedor para maniobrar?",
        a: "Para un camión de 19.8 m de largo total, al menos 41.2 m libres frente al andén, según una guía de la industria de Estados Unidos. Si el patio es menor, se puede resolver con andenes en ángulo o con otra circulación, pero hay que diseñarlo desde el inicio.",
      },
      {
        q: "¿Cuántas salidas de emergencia necesita una bodega en Guatemala?",
        a: "Si la bodega recibe a terceros, la norma NRD-2 de CONRED pide una si la ocupación calculada es menor de 30 personas y dos de 30 a 500. La ocupación se calcula dividiendo el área de bodega entre 45 m² por persona. Confirme con CONRED si su bodega está obligada.",
      },
      {
        q: "¿Qué datos necesito para pedir una cotización?",
        a: "Ubicación y medidas del terreno, qué va a almacenar, a qué altura, qué camiones y montacargas usa, y si necesita oficinas o cuartos especiales. Si ya tiene planos o estudio de suelos, mejor.",
      },
    ],
    sources: [
      { label: "CONRED, manual de uso de la norma NRD-2", url: "https://conred.gob.gt/documentos/kitherramientas/DCS_20200520_1_NRD2_1010.pdf" },
      { label: "MHI, guía de planificación de andenes (en inglés)", url: "https://mhi.org/downloads/industrygroups/lodem/dock_planning_101.pdf" },
      { label: "Blue Giant, acceso y patio de maniobras (en inglés)", url: "https://www.bluegiant.com/architects/planning-and-design/dock-access/" },
      {
        label: "Hapag-Lloyd, especificaciones de contenedores (en inglés)",
        url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2018/78453/pdf/17038_Update_Container_Specification_engl_sRGB.pdf",
      },
      {
        label: "Logistics Cluster, equipos de manipulación y estructuras de almacenamiento",
        url: "https://log.logcluster.org/sites/default/files/pages/125/es/equipos-de-manipulacion-y-estructuras-de-almacenamiento.pdf",
      },
    ],
    related: ["construccion-de-bodegas", "naves-industriales", "obra-civil"],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);

export const guidePath = (slug: string) => `/guia/${slug}/`;

/** Guides that send readers to a service: that service page links back to them. */
export const guidesForService = (serviceSlug: string) => GUIDES.filter((g) => g.related.includes(serviceSlug));

/** The guides index (/guia/). */
export const GUIDE_HUB = {
  name: "Guías",
  seoTitle: "Guías de Construcción en Guatemala | Grupo Proinnova",
  seoDescription:
    "Guías prácticas para construir en Guatemala: licencia de construcción, cómo elegir constructora, calculadora de tablayeso y cómo planificar una bodega.",
  eyebrow: "Guías · Construir en Guatemala",
  h1: "Guías para construir en Guatemala",
  lead: "Respuestas claras a lo que se pregunta antes de empezar una obra, con medidas, requisitos y fuentes que puede consultar.",
  hero: { src: ingenierosPlanos, alt: "Ingenieros revisando los planos de una obra antes de construir" } as Photo,
  heroJpg: ingenierosPlanosJpg,
  updated: "2026-12-30",
};
