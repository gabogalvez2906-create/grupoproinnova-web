import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Inertial smooth scrolling, driven by GSAP's ticker so ScrollTrigger and
 * Lenis stay on the exact same frame (otherwise pinned sections judder).
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.6,
    });

    lenis.on("scroll", ScrollTrigger.update);

    if (import.meta.env.DEV) {
      // Handles used by scripts/shoot.mjs to drive scroll for screenshots.
      const w = window as unknown as Record<string, unknown>;
      w["__lenis"] = lenis;
      w["__ScrollTrigger"] = ScrollTrigger;
    }

    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // Anchor links have to go through Lenis or they fight the smooth scroll.
    const onAnchorClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const link = e.target.closest('a[href^="#"]');
      const id = link?.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector<HTMLElement>(id);
      if (!target) return;
      e.preventDefault();
      // El hero está anclado (fijo) mientras se recorre: medirlo daría 0 y no subiría.
      if (id === "#inicio") lenis.scrollTo(0);
      else lenis.scrollTo(target, { offset: -70 });
    };
    document.addEventListener("click", onAnchorClick);

    // Al llegar desde otra página con /#seccion, el navegador salta antes de que exista el
    // espacio del hero anclado y la sección queda más abajo. Se vuelve a ubicar al terminar.
    const t0 = performance.now();
    let userScrolled = false;
    const markUser = () => {
      userScrolled = true;
    };
    window.addEventListener("wheel", markUser, { passive: true, once: true });
    window.addEventListener("touchstart", markUser, { passive: true, once: true });
    const goToHash = () => {
      // Solo en los primeros segundos y mientras la persona no haya movido la página.
      if (userScrolled || performance.now() - t0 > 6000) return;
      if (!location.hash || location.hash === "#inicio") return;
      let target: HTMLElement | null = null;
      try {
        target = document.querySelector<HTMLElement>(decodeURIComponent(location.hash));
      } catch {
        return;
      }
      if (target) lenis.scrollTo(target, { offset: -70, immediate: true, force: true });
    };
    const onRefresh = () => requestAnimationFrame(goToHash);
    ScrollTrigger.addEventListener("refresh", onRefresh);
    const hashTimer = window.setTimeout(goToHash, 1500);

    return () => {
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      window.removeEventListener("wheel", markUser);
      window.removeEventListener("touchstart", markUser);
      window.clearTimeout(hashTimer);
      document.removeEventListener("click", onAnchorClick);
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  return null;
}
