/**
 * Materiales "hiperrealistas" sin texturas descargadas: todo se calcula en el shader a partir de la
 * posición en el mundo (no se estira cuando las columnas crecen ni cuando una pieza escala).
 *
 * - Concreto: manchas de colado, juntas de formaleta, escurrimientos de agua, poros (relieve) y
 *   rugosidad que varía.
 * - Tierra / grava del terreno, y fachadas de la ciudad con ventanas y franjas de losa.
 *
 * Reglas del repo (CLAUDE.md): nada de pow() con base negativa (ANGLE-D3D11 da NaN y el bloom lo
 * vuelve un cuadro negro): todo pow lleva max(x, 0.0) o clamp.
 */
import * as THREE from "three";

let OCTAVES = 4;
/** En GPU integrada / celular se usan menos capas de ruido para no bajar los cuadros por segundo. */
export function setRealismQuality(low: boolean) {
  OCTAVES = low ? 2 : 4;
}

export type Surface = "concrete" | "slab" | "soil" | "gravel" | "city" | "metal";

const noiseGlsl = (oct: number) => /* glsl */ `
  float rHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float rNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(rHash(i + vec3(0, 0, 0)), rHash(i + vec3(1, 0, 0)), f.x),
                   mix(rHash(i + vec3(0, 1, 0)), rHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(rHash(i + vec3(0, 0, 1)), rHash(i + vec3(1, 0, 1)), f.x),
                   mix(rHash(i + vec3(0, 1, 1)), rHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float rFbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < ${oct}; i++) { v += a * rNoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
    return v;
  }
`;

interface SurfaceParams {
  /** Contraste de las manchas de color. */
  mottle: number;
  /** Profundidad del relieve. */
  bump: number;
  /** Escala del poro fino (más alto = poro más pequeño). */
  pore: number;
  roughMin: number;
  roughMax: number;
}

const PARAMS: Record<Surface, SurfaceParams> = {
  concrete: { mottle: 0.13, bump: 0.0022, pore: 3.5, roughMin: 0.78, roughMax: 0.98 },
  slab: { mottle: 0.12, bump: 0.002, pore: 3.5, roughMin: 0.8, roughMax: 0.98 },
  soil: { mottle: 0.38, bump: 0.0, pore: 1.6, roughMin: 0.9, roughMax: 1.0 },
  gravel: { mottle: 0.25, bump: 0.002, pore: 4, roughMin: 0.85, roughMax: 1.0 },
  city: { mottle: 0.25, bump: 0.0, pore: 2, roughMin: 0.6, roughMax: 0.95 },
  metal: { mottle: 0.18, bump: 0.004, pore: 60, roughMin: 0.35, roughMax: 0.7 },
};

/** Devuelve el mismo material con el detalle de superficie inyectado. */
export function realify<T extends THREE.MeshStandardMaterial>(material: T, surface: Surface): T {
  const p = PARAMS[surface];
  const oct = OCTAVES;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vRWorld;\nvarying vec3 vRNormalW;\nvoid main() {")
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
          #include <project_vertex>
          {
            vec4 rwp = vec4(transformed, 1.0);
            vec3 rn = objectNormal;
            #ifdef USE_INSTANCING
              rwp = instanceMatrix * rwp;
              rn = mat3(instanceMatrix) * rn;
            #endif
            rwp = modelMatrix * rwp;
            vRWorld = rwp.xyz;
            vRNormalW = normalize(mat3(modelMatrix) * rn);
          }
        `,
      );

    const surfaceFn = /* glsl */ `
      ${noiseGlsl(oct)}
      varying vec3 vRWorld;
      varying vec3 vRNormalW;
  // Atenúa el detalle cuando es más fino que un píxel (evita el "granito" brillante a distancia).
  float rAA(vec3 w, float f) {
    float fw = length(fwidth(w)) * f;
    return 1.0 - smoothstep(0.25, 0.8, fw);
  }

      // Altura del relieve (para el bump) y tono (para el color), en coordenadas del mundo.
      float rHeight(vec3 w) {
        float h = rFbm(w * ${p.pore.toFixed(1)}) * rAA(w, ${(p.pore * 2.0).toFixed(1)}) * 0.7
                + rNoise(w * ${(p.pore * 3.1).toFixed(1)}) * rAA(w, ${(p.pore * 3.1).toFixed(1)}) * 0.3;
        ${
          surface === "concrete"
            ? // juntas horizontales de la formaleta cada 0.6 m y bordes de tabla
              "float j = abs(fract(w.y / 0.6) - 0.5); h -= (1.0 - smoothstep(0.0, 0.012, 0.5 - j)) * 0.9 * rAA(w, 40.0);"
            : ""
        }
        ${
          surface === "gravel" || surface === "soil"
            ? "h = h * 0.7 + rNoise(w * vec3(2.2, 0.0, 2.2) + 3.0) * 0.3;"
            : ""
        }
        return h;
      }

      vec3 rTint(vec3 w, vec3 base) {
        float m = rFbm(w * vec3(0.9, 0.55, 0.9));
        float fine = mix(0.5, rNoise(w * 3.0), rAA(w, 3.0));
        vec3 c = base * (1.0 - ${p.mottle.toFixed(3)} * 0.5 + ${p.mottle.toFixed(3)} * (m * 0.8 + fine * 0.2));
        ${
          surface === "concrete" || surface === "slab"
            ? // escurrimientos: vetas verticales más oscuras bajo cada losa y polvo cálido abajo
              `float streak = mix(0.5, rNoise(vec3(w.x * 6.0 + w.z * 6.0, w.y * 0.35, 0.0)), rAA(w, 6.0));
               float under = 1.0 - smoothstep(0.0, 0.7, fract(w.y / 1.9));
               c *= 1.0 - 0.14 * smoothstep(0.55, 0.95, streak) * (0.4 + 0.6 * under);
               c = mix(c, c * vec3(1.06, 0.98, 0.9), smoothstep(1.2, 0.0, w.y) * 0.5);`
            : ""
        }
        ${
          surface === "soil"
            ? // huellas de maquinaria y charcos secos
              `float soilPatch = rFbm(w * 0.045);
               c = mix(c * vec3(0.82, 0.8, 0.78), c * vec3(1.1, 1.02, 0.92), smoothstep(0.35, 0.7, soilPatch));
               float speck = mix(0.5, rNoise(w * 2.5), rAA(w, 2.5));
               c *= 0.92 + 0.16 * speck;
               c = mix(c, c * vec3(0.78, 0.74, 0.7), smoothstep(0.62, 0.8, rFbm(w * 0.12)));`
            : ""
        }
        ${
          surface === "city"
            ? // fachada genérica: franjas de losa cada 3.2 m y ventanas oscuras de vidrio
              `float fy = fract(w.y / 3.2);
               float across = abs(vRNormalW.x) > 0.5 ? w.z : w.x;
               float fx = fract(across / 1.6 + rHash(floor(w * 0.05)) );
               float win = step(0.22, fy) * step(fy, 0.86) * step(0.14, fx) * step(fx, 0.86);
               float shade = 0.55 + 0.45 * rHash(floor(vec3(across / 1.6, w.y / 3.2, 0.0)));
               float sky = smoothstep(0.0, 40.0, w.y);
               vec3 glass = mix(vec3(0.09, 0.1, 0.12), vec3(0.24, 0.26, 0.3), sky) * shade;
               float mull = step(abs(vRNormalW.y), 0.5);
               c = mix(c * 1.08, glass, win * 0.92 * mull);
               c *= 1.0 - 0.25 * (1.0 - step(0.12, fy)) * mull;`
            : ""
        }
        return c;
      }
    `;

    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${surfaceFn}\nvoid main() {`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
          #include <color_fragment>
          diffuseColor.rgb = rTint(vRWorld, diffuseColor.rgb);
        `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(${p.roughMin.toFixed(2)}, ${p.roughMax.toFixed(2)}, clamp(rFbm(vRWorld * 1.7 + 5.0), 0.0, 1.0));
          ${surface === "city" ? "roughnessFactor = mix(roughnessFactor, 0.3, 0.0);" : ""}
        `,
      );

    if (p.bump > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
          #include <normal_fragment_maps>
          {
            // Relieve por derivadas (como perturbNormalArb de three), sin textura.
            float rh = rHeight(vRWorld);
            vec2 dH = vec2(dFdx(rh), dFdy(rh)) * ${p.bump.toFixed(4)} * 40.0;
            dH = clamp(dH, vec2(-0.08), vec2(0.08));
            vec3 sx = dFdx(-vViewPosition);
            vec3 sy = dFdy(-vViewPosition);
            vec3 r1 = cross(sy, normal);
            vec3 r2 = cross(normal, sx);
            float det = dot(sx, r1) * (gl_FrontFacing ? 1.0 : -1.0);
            vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2);
            vec3 nb = abs(det) * normal - grad;
            float nl = length(nb);
            if (nl > 1e-6) normal = nb / nl;
          }
        `,
      );
    }
  };
  const key = material.customProgramCacheKey?.() ?? "";
  material.customProgramCacheKey = () => `${key}|real-${surface}-${oct}`;
  material.needsUpdate = true;
  return material;
}

/**
 * Vidrio de la fachada: refleja el cielo con fresnel (más reflejo de canto), con una leve
 * ondulación por paño para que no se vea como un espejo perfecto.
 */
export function glassify(material: THREE.MeshStandardMaterial) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
          #include <roughnessmap_fragment>
          // Los marcos (zonas oscuras del mapa) son aluminio mate; el vidrio, casi espejo.
          float rGlass = smoothstep(0.08, 0.16, diffuseColor.b);
          roughnessFactor = mix(0.42, 0.045, rGlass);
        `,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        /* glsl */ `
          #include <metalnessmap_fragment>
          metalnessFactor = mix(0.85, 0.15, smoothstep(0.08, 0.16, diffuseColor.b));
        `,
      );
  };
  const key = material.customProgramCacheKey?.() ?? "";
  material.customProgramCacheKey = () => `${key}|glass`;
  material.needsUpdate = true;
  return material;
}

/**
 * Volcanes de fondo: el cono liso se vuelve una ladera con quebradas y crestas (desplazamiento de
 * vértices) y un sombreado de cárcavas, que de lejos se lee como montaña real entre la bruma.
 */
export function mountainShader(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("void main() {", `${noiseGlsl(3)}\nvarying float vRidge;\nvarying float vRY;\nvoid main() {`)
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `
        #include <begin_vertex>
        {
          float ang = atan(transformed.z, transformed.x);
          float up = clamp(transformed.y + 0.5, 0.0, 1.0);
          float n = rFbm(vec3(cos(ang) * 3.0, sin(ang) * 3.0, up * 2.5));
          float gully = rNoise(vec3(ang * 14.0, up * 1.5, 7.0));
          vRidge = n * 0.7 + gully * 0.3;
          vRY = up;
          float k = 1.0 + (n - 0.5) * 0.55 * (1.0 - up * 0.6) - gully * 0.12 * (1.0 - up);
          transformed.x *= k;
          transformed.z *= k;
          transformed.y += (n - 0.5) * 0.08 * up;
        }
      `,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", "varying float vRidge;\nvarying float vRY;\nvoid main() {")
    .replace(
      "#include <color_fragment>",
      /* glsl */ `
        #include <color_fragment>
        float shade = 0.72 + 0.5 * clamp(vRidge, 0.0, 1.0);
        diffuseColor.rgb *= shade * mix(0.78, 1.08, clamp(vRY, 0.0, 1.0));
      `,
    );
}
