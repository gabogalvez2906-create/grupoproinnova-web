import { useRef } from "react";

import PageShell from "./PageShell";
import PageHero from "./PageHero";
import ContactBand from "./ContactBand";
import ScrollReveal from "./ScrollReveal";
import { useOverHero } from "./useOverHero";
import { GUIDES, GUIDE_HUB, guidePath } from "./guides";

const pad = (n: number) => String(n).padStart(2, "0");

/** /guia/ — every guide, one card each. */
export default function GuidesHub() {
  const heroRef = useRef<HTMLElement>(null);
  const overHero = useOverHero(heroRef);

  return (
    <PageShell overHero={overHero}>
      <PageHero
        ref={heroRef}
        photo={GUIDE_HUB.hero}
        crumbs={[{ label: "Inicio", href: "/" }, { label: GUIDE_HUB.name }]}
        eyebrow={GUIDE_HUB.eyebrow}
        title={GUIDE_HUB.h1}
        lead={GUIDE_HUB.lead}
        secondary={{ href: "#guias", label: "Ver las guías ↓" }}
      />

      <section className="hub hub--first" id="guias" aria-labelledby="guias-title">
        <div className="hub__head">
          <span className="eyebrow">Antes de empezar</span>
          <h2 id="guias-title" data-split>
            Elija su tema
          </h2>
        </div>
        <ScrollReveal stagger className="hub__grid">
          {GUIDES.map((g, i) => (
            <a className="hub__card" href={guidePath(g.slug)} key={g.slug} data-cursor="interactive">
              <span className="hub__media">
                <img src={g.hero.src} alt={g.hero.alt} loading="lazy" decoding="async" />
              </span>
              <span className="hub__body">
                <span className="hub__num">{pad(i + 1)}</span>
                <span className="hub__title">{g.name}</span>
                <span className="hub__summary">{g.summary}</span>
                <span className="hub__go" aria-hidden="true">
                  Leer guía ↗
                </span>
              </span>
            </a>
          ))}
        </ScrollReveal>
      </section>

      <ContactBand
        title="¿Tiene otra duda sobre su obra?"
        lead="Escríbanos y se la resolvemos con su terreno, sus medidas o sus planos en la mano."
        subject="Consulta desde las guías"
        waText="Hola, tengo una duda sobre una obra."
      />
    </PageShell>
  );
}
