import { useRef } from "react";

import PageShell from "./PageShell";
import PageHero from "./PageHero";
import ReachStats from "./ReachStats";
import ContactBand from "./ContactBand";
import ScrollReveal from "./ScrollReveal";
import Tilt from "./Tilt";
import { useOverHero } from "./useOverHero";
import { guideBySlug, type Guide } from "./guides";
import { serviceBySlug, servicePath, type Service } from "./services";

const pad = (n: number) => String(n).padStart(2, "0");

export default function GuidePage({ slug }: { slug: string }) {
  const guide = guideBySlug(slug);
  if (!guide) throw new Error(`Unknown guide: ${slug}`);
  return <GuideView guide={guide} />;
}

function GuideView({ guide: g }: { guide: Guide }) {
  const heroRef = useRef<HTMLElement>(null);
  const overHero = useOverHero(heroRef);
  const related = g.related.map((r) => serviceBySlug(r)).filter((r): r is Service => !!r);

  return (
    <PageShell overHero={overHero}>
      <PageHero
        ref={heroRef}
        photo={g.hero}
        crumbs={[{ label: "Inicio", href: "/" }, { label: g.name }]}
        eyebrow={g.eyebrow}
        title={g.h1}
        lead={g.lead}
        secondary={{ href: "#puntos", label: "Ver los 8 puntos ↓" }}
      />

      <section className="svc-intro">
        <div className="svc-intro__head">
          <span className="eyebrow">Antes de firmar</span>
          <h2 data-split>La constructora define el resultado de su obra.</h2>
        </div>
        <ScrollReveal className="svc-intro__body">
          {g.intro.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </ScrollReveal>
      </section>

      <section className="values svc-scope" id="puntos">
        <div className="values__inner">
          <span className="eyebrow eyebrow--light">Qué revisar</span>
          <h2 data-split>Ocho puntos para elegir bien</h2>
          <ScrollReveal stagger className="pillars">
            {g.steps.map((step, i) => (
              <div className="pillar" key={step.title} data-spot>
                <span className="pillar__num">{pad(i + 1)}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            ))}
          </ScrollReveal>
        </div>
      </section>

      <section className="svc-intro">
        <div className="svc-intro__head">
          <span className="eyebrow">Grupo Proinnova</span>
          <h2 data-split>{g.closing.title}</h2>
        </div>
        <ScrollReveal className="svc-intro__body">
          {g.closing.paragraphs.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
          <p>
            <a href="/">Conozca Grupo Proinnova, empresa constructora en Guatemala →</a>
          </p>
        </ScrollReveal>
      </section>

      <ReachStats eyebrow="Por qué Proinnova" title="Un solo responsable. Capacidad para cumplir." />

      <section className="faq" aria-labelledby="faq-title">
        <div className="faq__head">
          <span className="eyebrow">Preguntas frecuentes</span>
          <h2 id="faq-title" data-split>
            Lo que nos preguntan
          </h2>
        </div>
        <div className="faq__list">
          {g.faqs.map((f) => (
            <details className="faq__item" key={f.q}>
              <summary data-cursor="interactive">
                <h3>{f.q}</h3>
                <span className="faq__icon" aria-hidden="true" />
              </summary>
              <div className="faq__a">
                <p>{f.a}</p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="related" aria-labelledby="related-title">
        <div className="related__head">
          <span className="eyebrow">Servicios</span>
          <h2 id="related-title" data-split>
            Lo que construimos
          </h2>
        </div>
        <ScrollReveal stagger className="related__grid">
          {related.map((r) => (
            <Tilt className="especialidad-card" key={r.slug}>
              <a href={servicePath(r.slug)} className="card-link" data-cursor="interactive">
                <img src={r.hero.src} alt={r.hero.alt} loading="lazy" decoding="async" />
                <div className="especialidad-card__overlay" />
                <div className="especialidad-card__content">
                  <h3 className="on-dark">{r.name}</h3>
                  <p className="on-dark-soft">{r.summary}</p>
                  <span className="card-link__go" aria-hidden="true">
                    Ver servicio ↗
                  </span>
                </div>
              </a>
            </Tilt>
          ))}
        </ScrollReveal>
        <a className="related__all" href="/servicios/">
          Ver todos los servicios →
        </a>
      </section>

      <ContactBand
        title="Cuéntenos qué quiere construir."
        lead="Le respondemos con un alcance claro, un cronograma y un presupuesto desglosado, sin costos ocultos."
        subject="Cotización de proyecto"
      />
    </PageShell>
  );
}
