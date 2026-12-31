// Which component each pre-rendered page hydrates. The id comes from
// <body data-page="…">, written by scripts/prerender.mjs from seo.ts.
import ProinnovaHome from "../src/components/proinnova/ProinnovaHome";
import ServicesHub from "../src/components/proinnova/ServicesHub";
import ServicePage from "../src/components/proinnova/ServicePage";
import GuidePage from "../src/components/proinnova/GuidePage";
import GuidesHub from "../src/components/proinnova/GuidesHub";
import NotFound from "../src/components/proinnova/NotFound";

export function PageById({ id }: { id: string }) {
  if (id === "servicios") return <ServicesHub />;
  if (id.startsWith("servicio:")) return <ServicePage slug={id.slice("servicio:".length)} />;
  if (id === "guias") return <GuidesHub />;
  if (id.startsWith("guia:")) return <GuidePage slug={id.slice("guia:".length)} />;
  if (id === "404") return <NotFound />;
  return <ProinnovaHome />;
}
