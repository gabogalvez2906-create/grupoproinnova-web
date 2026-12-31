import { useId, useState } from "react";

import { waHref } from "./site";

/**
 * Drywall take-off for a wall or a flat ceiling. Yields per m² come from the USG technical
 * manual (Mexico), pages 29 and 35, the same figures shown in the table further down:
 * wall = one layer per side, studs every 61 cm; ceiling = flat, furring channel on carriers.
 * Everything runs in the browser and nothing typed here is sent anywhere unless the visitor
 * taps the WhatsApp link.
 */
const SHEET_M2 = 1.22 * 2.44;

type Kind = "muro" | "cielo";

interface Line {
  name: string;
  qty: string;
}

/** "3,5" and "3.5" both work; empty is 0 and anything that is not a plain number is NaN. */
const num = (v: string) => {
  const t = v.trim();
  if (!t) return 0;
  return /^\d{1,5}([.,]\d{0,2})?$/.test(t) ? Number(t.replace(",", ".")) : NaN;
};
/** Longest side the calculator takes. Beyond it the visitor most likely typed centimetres. */
const MAX_SIDE = 100;
const fmt = (n: number, digits = 1) =>
  (Math.round(n * 10 ** digits) / 10 ** digits).toLocaleString("en-US", { maximumFractionDigits: digits });
/** Guards against 8.000000001 becoming 9 pieces. */
const up = (n: number) => Math.ceil(n - 1e-9);

export function drywallTakeoff(kind: Kind, a: number, b: number, openings: number, extra: number) {
  const gross = a * b;
  const area = Math.max(gross - (kind === "muro" ? openings : 0), 0);
  if (!area) return null;
  const f = 1 + extra / 100;
  const board = area * (kind === "muro" ? 2.1 : 1.05) * f;
  const sheets = up(board / SHEET_M2);
  const lines: Line[] =
    kind === "muro"
      ? [
          { name: "Postes metálicos", qty: `${fmt(up(area * 2 * f))} m lineales` },
          { name: "Canales metálicos", qty: `${fmt(up(area * 0.9 * f))} m lineales` },
          { name: "Tornillos para plancha", qty: fmt(up(area * 24 * f)) },
          { name: "Pasta para juntas", qty: `${fmt(up(area * 1.8 * f))} kg` },
          { name: "Cinta para juntas", qty: `${fmt(up(area * 2.1 * f))} m lineales` },
        ]
      : [
          { name: "Canal listón", qty: `${fmt(up(area * 2 * f))} m lineales` },
          { name: "Canaleta de carga", qty: `${fmt(up(area * 1.3 * f))} m lineales` },
          { name: "Ángulo de amarre", qty: `${fmt(up(2 * (a + b) * f))} m lineales` },
          { name: "Tornillos para plancha", qty: fmt(up(area * 12 * f)) },
          { name: "Pasta para juntas", qty: `${fmt(up(area * 0.9 * f))} kg` },
          { name: "Cinta para juntas", qty: `${fmt(up(area * 1.1 * f))} m lineales` },
        ];
  return { area, sheets, lines };
}

export default function DrywallCalculator() {
  const id = useId();
  const [kind, setKind] = useState<Kind>("muro");
  const [a, setA] = useState("4");
  const [b, setB] = useState("2.5");
  const [openings, setOpenings] = useState("");
  const [extra, setExtra] = useState("5");

  const wall = kind === "muro";
  const holes = wall ? num(openings) : 0;
  const problem = [num(a), num(b), holes].some(Number.isNaN)
    ? "Use solo números, por ejemplo 3.5"
    : !num(a) || !num(b)
      ? "Escriba las dos medidas en metros para ver el resultado."
      : Math.max(num(a), num(b)) > MAX_SIDE
        ? `Escriba las medidas en metros, hasta ${MAX_SIDE} por lado. Para algo más grande, escríbanos.`
        : holes >= num(a) * num(b)
          ? "Las puertas y ventanas no pueden ocupar todo el muro. Revise ese dato."
          : "";
  const result = problem ? null : drywallTakeoff(kind, num(a), num(b), holes, Number(extra));
  const message = result
    ? `Hola, quiero cotizar tablayeso: ${wall ? "muro" : "cielo falso"} de ${fmt(num(a), 2)} × ${fmt(num(b), 2)} m (${fmt(result.area)} m²), ${result.sheets === 1 ? "1 plancha" : `unas ${result.sheets} planchas`}.`
    : "Hola, quiero cotizar tablayeso.";

  return (
    <section className="calc" id="calculadora" aria-labelledby={`${id}-t`}>
      <div className="calc__head">
        <span className="eyebrow">Calculadora</span>
        <h2 id={`${id}-t`} data-split>
          Sus medidas, su material
        </h2>
      </div>

      <div className="calc__box">
        <form className="calc__form" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="calc__kind">
            <legend>¿Qué va a construir?</legend>
            {(["muro", "cielo"] as const).map((k) => (
              <label key={k} className={kind === k ? "is-on" : ""}>
                <input type="radio" name={`${id}-kind`} checked={kind === k} onChange={() => setKind(k)} />
                {k === "muro" ? "Muro o división" : "Cielo falso"}
              </label>
            ))}
          </fieldset>

          <label className="calc__field">
            <span>Largo (metros)</span>
            <input inputMode="decimal" autoComplete="off" maxLength={7} value={a} onChange={(e) => setA(e.target.value)} />
          </label>
          <label className="calc__field">
            <span>{wall ? "Alto (metros)" : "Ancho (metros)"}</span>
            <input inputMode="decimal" autoComplete="off" maxLength={7} value={b} onChange={(e) => setB(e.target.value)} />
          </label>
          {wall && (
            <label className="calc__field">
              <span>Puertas y ventanas (m²)</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={7}
                placeholder="0"
                value={openings}
                onChange={(e) => setOpenings(e.target.value)}
              />
            </label>
          )}
          <label className="calc__field">
            <span>Margen extra para cortes</span>
            <select value={extra} onChange={(e) => setExtra(e.target.value)}>
              {["0", "5", "10", "15"].map((v) => (
                <option key={v} value={v}>
                  {v} %
                </option>
              ))}
            </select>
          </label>
        </form>

        <div className="calc__out" aria-live="polite">
          {result ? (
            <>
              <p className="calc__big">
                <strong>{fmt(result.sheets)}</strong>
                <span>
                  {result.sheets === 1 ? "plancha" : "planchas"} de 1.22 × 2.44 m para {fmt(result.area)} m² de{" "}
                  {wall ? "muro, por las dos caras" : "cielo"}
                </span>
              </p>
              <dl>
                {result.lines.map((l) => (
                  <div key={l.name}>
                    <dt>{l.name}</dt>
                    <dd>{l.qty}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="calc__empty">{problem}</p>
          )}
          <a className="calc__wa" href={waHref(message)} target="_blank" rel="noopener noreferrer">
            Cotizar esta medida por WhatsApp →
          </a>
        </div>
      </div>
      <p className="calc__note">
        Referencia para planificar. La plancha ya lleva un 5 % sobre el área de las caras; el margen extra se suma a eso.
        Las cantidades se redondean hacia arriba.
      </p>
    </section>
  );
}
