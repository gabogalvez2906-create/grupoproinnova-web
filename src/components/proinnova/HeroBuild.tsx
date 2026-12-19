import { Component, lazy, memo, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import MagneticButton from "./MagneticButton";
import { BUILDING_FLOORS } from "./site";
import { TIMELINE, floorsBuiltAt, floorsLitAt, stageAt, type Stage } from "./buildTimeline";

// three.js is heavy and needs WebGL, so it is split out and only loaded in the browser.
// Memoised: the level meter re-renders this component as floors go up, and the whole 3D tree
// must not be reconciled again each time (that costs a frame mid-scroll).
const BuildingScene = memo(lazy(() => import("./BuildingScene")));

/**
 * Si el 3D no carga (red lenta que corta el archivo, WebGL apagado), la página sigue en pie
 * con el atardecer pintado del fondo en lugar de quedarse en blanco.
 */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

gsap.registerPlugin(ScrollTrigger);

const pad = (n: number) => String(n).padStart(2, "0");

interface HeroBuildProps {
  /** Lets the fixed nav flip to its light-on-dark variant while the hero fills the screen. */
  onOverHeroChange?: (over: boolean) => void;
}

export default function HeroBuild({ onOverHeroChange }: HeroBuildProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef({ value: 0 });
  const [floorsBuilt, setFloorsBuilt] = useState(() => floorsBuiltAt(0));
  const [floorsLit, setFloorsLit] = useState(() => floorsLitAt(0));
  const [stage, setStage] = useState<Stage>(() => stageAt(0));
  // The page is server-rendered; the WebGL canvas can only mount client-side.
  const [canRender3D, setCanRender3D] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  // Stop drawing the 3D scene once the hero has scrolled out of view.
  const [inView, setInView] = useState(true);
  const handleReady = useCallback(() => setSceneReady(true), []);

  useEffect(() => {
    setCanRender3D(true);
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true), {
      rootMargin: "120px 0px",
    });
    observer.observe(section);

    // While the hero is pinned it stays fixed at the top, so its own rect is the
    // honest answer to "is the nav sitting on the 3D scene right now?".
    const syncNav = () => onOverHeroChange?.(section.getBoundingClientRect().bottom > 90);
    syncNav();
    window.addEventListener("scroll", syncNav, { passive: true });
    window.addEventListener("resize", syncNav);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", syncNav);
      window.removeEventListener("resize", syncNav);
    };
  }, [onOverHeroChange]);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const sync = (p: number) => {
        progressRef.current.value = p;
        setFloorsBuilt(floorsBuiltAt(p));
        setFloorsLit(floorsLitAt(p));
        setStage(stageAt(p));
      };

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        sync(1);
        gsap.set(".hero-build__final", { opacity: 1 });
        gsap.set([".hero-build__intro", ".hero-build__meter"], { visibility: "visible" });
        // Without the pin there is no hero-sized band for the nav to sit over.
        onOverHeroChange?.(false);
        return;
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=380%",
          pin: true,
          // Adelanta el anclado un cuadro: en un deslizamiento rápido no se ve el hueco claro.
          anticipatePin: 1,
          scrub: 1,
          onUpdate: (self) => sync(self.progress),
        },
      });

      // Keeps the timeline exactly one unit long so positions below are scroll fractions.
      tl.to({}, { duration: 1 }, 0)
        .to(".hero-build__kicker", { opacity: 0, y: -16, duration: 0.06 }, 0.02)
        .to(".hero-build__intro", { y: -12, duration: 0.3 }, TIMELINE.reveal - 0.3)
        .fromTo(
          ".hero-build__final",
          { opacity: 0, y: 30 },
          { opacity: 1, y: 0, duration: 0.08 },
          TIMELINE.reveal,
        )
        .fromTo(
          ".hero-build__final-item",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.07, stagger: 0.025 },
          TIMELINE.reveal + 0.02,
        );

      gsap
        .timeline({ delay: 0.35 })
        .from(".hero-build__eyebrow", { opacity: 0, y: 16, duration: 0.7, ease: "power3.out" })
        .from(
          ".hero-build__line > span",
          { yPercent: 115, duration: 1.1, ease: "expo.out", stagger: 0.12 },
          "-=0.45",
        )
        .from(".hero-build__kicker", { opacity: 0, y: 12, duration: 0.6, ease: "power2.out" }, "-=0.5")
        .from(".hero-build__meter", { opacity: 0, x: 16, duration: 0.8, ease: "power3.out" }, "-=0.6");
      // The intro starts hidden (styles.css) so the pre-rendered text never flashes before this runs.
      gsap.set([".hero-build__intro", ".hero-build__meter"], { visibility: "visible" });
    },
    { scope: sectionRef },
  );

  // The meter switches to lit floors only once every floor is lit, so the count never steps
  // backwards (08 built, then 06 lit) in the middle of the scroll.
  const lighting = (stage === "Iluminación" || stage === "Entrega") && floorsLit >= BUILDING_FLOORS;
  const shown = lighting ? floorsLit : floorsBuilt;

  return (
    <section className="hero-build" ref={sectionRef} id="inicio">
      <div className={`hero-build__scene ${sceneReady ? "is-ready" : ""}`} aria-hidden="true">
        {canRender3D && (
          <SceneBoundary>
            <Suspense fallback={null}>
              <BuildingScene
                progressRef={progressRef}
                active={inView}
                onReady={handleReady}
              />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      <div className="hero-build__scrim" />

      <div className="hero-build__ui">
        <div className="hero-build__intro">
          <h1 className="hero-build__title">
            {/* Part of the H1 on purpose: it carries the search phrase the page ranks for. */}
            <span className="hero-build__eyebrow eyebrow eyebrow--light">
              Grupo Proinnova · Empresa constructora en Guatemala
            </span>{" "}
            <span className="hero-build__line">
              <span>La obra</span>
            </span>{" "}
            <span className="hero-build__line">
              <span>no se apaga.</span>
            </span>
          </h1>
          <p className="hero-build__kicker">
            <span className="hero-build__kicker-line" aria-hidden="true" />
            Desliza para construir
          </p>
        </div>

        <div className="hero-build__final">
          <p className="hero-build__final-item hero-build__sub">
            De la primera excavación a la última luz encendida: un solo equipo, un estándar y una
            fecha que se cumple.
          </p>
          <div className="hero-build__final-item hero-build__cta">
            <MagneticButton href="#contacto">Agenda una consultoría</MagneticButton>
            <a href="#quienes-somos" className="hero-build__scroll-hint" data-cursor="interactive">
              Conoce Proinnova ↓
            </a>
          </div>
        </div>
      </div>

      <div className="hero-build__meter" aria-hidden="true">
        {/* Once every floor is lit the meter switches to counting lit floors. */}
        <span className="hero-build__meter-label">{lighting ? "Encendidos" : "Niveles"}</span>
        <span className="hero-build__meter-count">
          {pad(shown)}
          <span className="hero-build__meter-total">/{pad(BUILDING_FLOORS)}</span>
        </span>
        <div className="hero-build__meter-track">
          <div
            className="hero-build__meter-fill"
            style={{ height: `${(shown / BUILDING_FLOORS) * 100}%` }}
          />
        </div>
        <span className="hero-build__meter-stage">{stage}</span>
      </div>
    </section>
  );
}
