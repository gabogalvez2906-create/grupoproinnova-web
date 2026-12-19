import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, DepthOfField, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode, type BloomEffect } from "postprocessing";
import * as THREE from "three";

import { BUILDING_FLOORS } from "./site";
// Cielo real (HDRI CC0 de Poly Haven) guardado como PNG RGBE: mitad izquierda color, mitad derecha exponente.
import sunsetRgbe from "../../assets/hdri/venice_sunset_1k-rgbe.png";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { glassify, mountainShader, realify, setRealismQuality } from "./realism";
import {
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  duskValue,
  facadeValue,
  floorFacadeAt,
  floorLightAt,
  floorPhase,
  glowGain,
  range,
  structureValue,
} from "./buildTimeline";

type ProgressRef = { current: { value: number } };


/* ---------------------------------------------------------------- geometry */

const FLOORS = BUILDING_FLOORS;
const FLOOR_H = 1.9;
const BAY = 2.6;
const COLS_X = 4;
const COLS_Z = 3;
const COL_W = 0.42;
const SLAB_T = 0.26;
const OVERHANG = 0.45;
const PLAN_X = (COLS_X - 1) * BAY;
const PLAN_Z = (COLS_Z - 1) * BAY;
const SLAB_X = PLAN_X + COL_W + OVERHANG * 2;
const SLAB_Z = PLAN_Z + COL_W + OVERHANG * 2;
const FACADE_X = PLAN_X + COL_W + 0.06;
const FACADE_Z = PLAN_Z + COL_W + 0.06;

const TOP = FLOORS * FLOOR_H;

/** Low sun behind the structure, a few degrees above the horizon. */
const SUN_DIR = new THREE.Vector3(0.309, 0.1, -0.951).normalize();
const SUN_AZIMUTH = Math.atan2(SUN_DIR.z, SUN_DIR.x);
const HAZE = "#b49d8a";
const RIDGE_DAY = new THREE.Color("#8f6a5c");
const RIDGE_NIGHT = new THREE.Color("#241d24");

const COLUMNS: { x: number; z: number; delay: number }[] = [];
for (let i = 0; i < COLS_X; i++) {
  for (let j = 0; j < COLS_Z; j++) {
    const x = i * BAY - PLAN_X / 2;
    const z = j * BAY - PLAN_Z / 2;
    // Columns are poured in a sweep across the plan rather than all at once.
    COLUMNS.push({ x, z, delay: (i / (COLS_X - 1)) * 0.65 + (j / (COLS_Z - 1)) * 0.35 });
  }
}

const REBAR: [number, number][] = [
  [-0.12, -0.12],
  [0, -0.13],
  [0.12, -0.12],
  [-0.13, 0],
  [0.13, 0],
  [-0.12, 0.12],
  [0, 0.13],
  [0.12, 0.12],
];

/** Temporary shores under each slab, between the columns. */
const SHORES: [number, number][] = [];
for (const x of [-BAY, 0, BAY]) for (const z of [-BAY / 2, BAY / 2]) SHORES.push([x, z]);

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pour of floor `i`'s slab: 0 = not started, 1 = poured. */
function slabDrop(p: number, i: number) {
  return range(floorPhase(structureValue(p), i), 0.42, 0.82);
}

/* ---------------------------------------------------------------- sky */

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uDusk;
  uniform float uTime;
  varying vec3 vDir;

  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    float sd = max(dot(d, normalize(uSunDir)), 0.0);

    vec3 zenith  = lin(mix(vec3(0.27, 0.30, 0.48), vec3(0.12, 0.13, 0.27), uDusk));
    vec3 upper   = lin(mix(vec3(0.86, 0.55, 0.46), vec3(0.58, 0.33, 0.36), uDusk));
    vec3 low     = lin(mix(vec3(1.00, 0.66, 0.38), vec3(0.95, 0.47, 0.27), uDusk));
    vec3 horizon = lin(mix(vec3(1.00, 0.80, 0.52), vec3(1.00, 0.62, 0.38), uDusk));

    vec3 col = mix(horizon, low, smoothstep(0.0, 0.06, h));
    col = mix(col, upper, smoothstep(0.05, 0.24, h));
    col = mix(col, zenith, smoothstep(0.2, 0.75, h));
    col = mix(col, lin(vec3(0.24, 0.17, 0.15)), smoothstep(0.0, -0.1, h));

    // Glow around the sun, strongest along the horizon.
    float band = 1.0 - smoothstep(0.0, 0.35, abs(h - uSunDir.y));
    col += lin(vec3(1.0, 0.66, 0.36)) * pow(sd, 6.0) * 0.55 * band;
    col += lin(vec3(1.0, 0.78, 0.5)) * pow(sd, 48.0) * 0.9;

    // Stretched sunset clouds, lit from underneath near the sun.
    if (h > 0.0) {
      vec2 uv = d.xz / (h + 0.09);
      float c = fbm(uv * vec2(0.55, 1.9) + vec2(uTime * 0.004, 0.0));
      c = smoothstep(0.5, 0.78, c) * smoothstep(0.015, 0.09, h) * (1.0 - smoothstep(0.3, 0.62, h));
      vec3 cloud = mix(lin(vec3(0.42, 0.26, 0.30)), lin(vec3(1.0, 0.64, 0.4)), 0.25 + 0.75 * pow(sd, 3.0));
      col = mix(col, cloud, c * 0.8);
    }

    // Stars come out as the sky deepens, away from the sun.
    if (h > 0.04) {
      vec2 sp = floor(d.xz / (h + 0.22) * 150.0);
      float st = hash(sp);
      float twinkle = 0.55 + 0.45 * sin(uTime * 1.6 + st * 91.0);
      float mask = smoothstep(0.06, 0.55, h) * (1.0 - pow(sd, 2.0));
      col += lin(vec3(0.82, 0.86, 1.0)) * smoothstep(0.994, 0.9985, st) * uDusk * mask * twinkle * 2.2;
    }

    // Sun disc — well above 1.0 so the bloom pass picks it up.
    col += lin(vec3(1.0, 0.7, 0.38)) * pow(sd, 900.0) * 2.2;
    col += lin(vec3(1.0, 0.86, 0.62)) * smoothstep(0.99955, 0.9998, sd) * 6.0;

    // Past golden hour everything falls off toward night.
    col *= mix(1.0, 0.34, smoothstep(0.45, 1.0, uDusk));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function makeSkyMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      uDusk: { value: 0 },
      uTime: { value: 0 },
    },
  });
}

function Sky({ progressRef }: { progressRef: ProgressRef }) {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(makeSkyMaterial, []);

  useFrame(({ camera, clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.position.copy(camera.position);
    const p = progressRef.current.value;
    const dusk = duskValue(p);
    material.uniforms["uDusk"]!.value = dusk;
    material.uniforms["uTime"]!.value = clock.elapsedTime;
    // The sun keeps sinking through the scroll, which is what makes the windows read.
    (material.uniforms["uSunDir"]!.value as THREE.Vector3)
      .copy(SUN_DIR)
      .setY(SUN_DIR.y - 0.108 * dusk)
      .normalize();
  });

  return (
    <mesh ref={ref} material={material} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[900, 48, 24]} />
    </mesh>
  );
}

/** El cielo real se aplica antes de que la escena aparezca, para que no haya un cambio de luz
 *  visible al cargar. Si tarda más de 4 s, la escena aparece con el cielo generado y ya no se cambia. */
const envState = { settled: false, started: typeof performance !== "undefined" ? performance.now() : 0 };
/** Decodifica el PNG RGBE (color | exponente lado a lado) a una textura HDR flotante. */
async function loadRgbePng(url: string): Promise<THREE.DataTexture> {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const w = bmp.width / 2;
  const h = bmp.height;
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d");
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const px = ctx.getImageData(0, 0, canvas.width, h).data;
  const data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = (y * w * 2 + x) * 4;
      const e = px[(y * w * 2 + x + w) * 4]!;
      const f = e > 0 ? Math.pow(2, e - 136) : 0;
      const o = ((h - 1 - y) * w + x) * 4;
      data[o] = px[a]! * f;
      data[o + 1] = px[a + 1]! * f;
      data[o + 2] = px[a + 2]! * f;
      data[o + 3] = 1;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// La descarga del cielo empieza en cuanto llega este archivo, antes de montar la escena.
let earlySky: Promise<THREE.DataTexture> | null =
  typeof window !== "undefined" ? loadRgbePng(sunsetRgbe) : null;
earlySky?.catch(() => undefined);

/** Captures the sunset sky once as an environment map, so glass and steel reflect it. */
function SkyEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    const material = makeSkyMaterial();
    material.uniforms["uDusk"]!.value = 0.35;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), material);
    envScene.add(sphere);
    const target = pmrem.fromScene(envScene, 0.02, 0.1, 100);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;

    // Luz y reflejos de un cielo real fotografiado (HDRI de Poly Haven, CC0): el vidrio y el
    // aluminio reflejan nubes y edificios de verdad, y el concreto recibe luz de cielo real.
    let real: THREE.Texture | null = null;
    let cancelled = false;
    envState.settled = false;
    envState.started = performance.now();
    const skyPromise = earlySky ?? loadRgbePng(sunsetRgbe);
    earlySky = null; // solo se usa una vez; si la escena se vuelve a montar, se descarga de nuevo
    skyPromise
      .then((hdr) => {
        // Si la escena ya apareció con el cielo generado, no se cambia: evita un salto de luz.
        if (cancelled || performance.now() - envState.started > 4000) {
          hdr.dispose();
          envState.settled = true;
          return;
        }
        real = pmrem.fromEquirectangular(hdr).texture;
        hdr.dispose();
        scene.environment = real;
        scene.environmentRotation.set(0, -SUN_AZIMUTH + Math.PI * 0.5, 0);
        envState.settled = true;
      })
      .catch(() => {
        /* sin cielo real se queda el cielo generado */
        envState.settled = true;
      });

    return () => {
      cancelled = true;
      real?.dispose();
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      sphere.geometry.dispose();
      material.dispose();
    };
  }, [gl, scene]);

  return null;
}

/* ---------------------------------------------------------------- city */

function City({ progressRef }: { progressRef: ProgressRef }) {
  const towersRef = useRef<THREE.InstancedMesh>(null);
  const bankRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const mountainsRef = useRef<THREE.InstancedMesh>(null);
  const ridgeRef = useRef<THREE.MeshBasicMaterial>(null);

  const layout = useMemo(() => {
    const rand = mulberry32(1987);
    const towers: THREE.Matrix4[] = [];
    const tints: THREE.Color[] = [];
    // Four banks so the city switches on in waves instead of one flat cut.
    const banks: THREE.Matrix4[][] = [[], [], [], []];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();

    for (let n = 0; n < 420 && towers.length < 230; n++) {
      const a = rand() * Math.PI * 2;
      const dist = 58 + Math.pow(rand(), 0.8) * 165;
      const x = Math.sin(a) * dist;
      const z = -Math.cos(a) * dist;
      // Keep the foreground between the camera and the site clear.
      if (z > -8 && dist < 120) continue;
      const w = 3 + rand() * 6;
      const dp = 3 + rand() * 6;
      let h = dist < 95 ? 3 + rand() * 7 : 6 + Math.pow(rand(), 2) * 30;
      // Towers in front of the setting sun stay below it.
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(z, x) - SUN_AZIMUTH), Math.cos(Math.atan2(z, x) - SUN_AZIMUTH)));
      if (off < 0.26) h = Math.min(h, dist * 0.04);
      towers.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h / 2, z), q, new THREE.Vector3(w, h, dp)));
      tints.push(new THREE.Color().setHSL(0.05 + rand() * 0.05, 0.08 + rand() * 0.05, 0.19 + rand() * 0.08));

      // Lit windows on the face that looks back toward the site.
      if (dist > 160) continue;
      const faceZ = z < 0 ? z + dp / 2 + 0.05 : z - dp / 2 - 0.05;
      const cols = Math.max(1, Math.floor(w / 1.3));
      const rows = Math.max(1, Math.floor(h / 1.9));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() > 0.22) continue;
          const lx = x - w / 2 + (c + 0.5) * (w / cols);
          const ly = 1 + r * 1.9;
          if (ly > h - 0.6) continue;
          m.compose(new THREE.Vector3(lx, ly, faceZ), q, new THREE.Vector3(0.42, 0.58, 0.08));
          banks[Math.floor(rand() * banks.length)]!.push(m.clone());
          if (banks.reduce((n, b) => n + b.length, 0) > 1400) break;
        }
      }
    }

    // Distant volcano silhouettes (Agua, Fuego, Acatenango) in the haze.
    const mountains: THREE.Matrix4[] = [];
    for (const [offset, dist, h, r] of [
      [-0.62, 420, 58, 330],
      [-0.3, 470, 50, 300],
      [0.42, 440, 44, 280],
    ] as const) {
      const a = SUN_AZIMUTH + offset;
      mountains.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * dist, h / 2 - 3, Math.sin(a) * dist),
          new THREE.Quaternion(),
          new THREE.Vector3(r, h, r),
        ),
      );
    }
    return { towers, tints, banks, mountains };
  }, []);

  const bankMaterials = useMemo(
    () =>
      layout.banks.map(
        () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      ),
    [layout],
  );

  useEffect(() => () => bankMaterials.forEach((m) => m.dispose()), [bankMaterials]);

  const cityMaterial = useMemo(
    () => realify(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, metalness: 0.05 }), "city"),
    [],
  );
  useEffect(() => () => cityMaterial.dispose(), [cityMaterial]);

  useLayoutEffect(() => {
    const towers = towersRef.current;
    const mountains = mountainsRef.current;
    if (!towers || !mountains) return;
    layout.towers.forEach((mat, i) => {
      towers.setMatrixAt(i, mat);
      const tint = layout.tints[i];
      if (tint) towers.setColorAt(i, tint);
    });
    towers.instanceMatrix.needsUpdate = true;
    if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
    bankRefs.current.forEach((mesh, b) => {
      const bank = layout.banks[b];
      if (!mesh || !bank) return;
      bank.forEach((mat, i) => mesh.setMatrixAt(i, mat));
      mesh.instanceMatrix.needsUpdate = true;
    });
    layout.mountains.forEach((mat, i) => mountains.setMatrixAt(i, mat));
    mountains.instanceMatrix.needsUpdate = true;
  }, [layout]);

  useFrame(({ clock }) => {
    const dusk = duskValue(progressRef.current.value);
    const t = clock.elapsedTime;
    const ridge = ridgeRef.current;
    if (ridge) ridge.color.copy(RIDGE_DAY).lerp(RIDGE_NIGHT, dusk);
    bankMaterials.forEach((m, b) => {
      const start = b * 0.17;
      const on = range(dusk, start, start + 0.45);
      const glow = (0.05 + 2.7 * on) * (0.94 + 0.06 * Math.sin(t * (0.7 + b * 0.31) + b));
      m.color.setRGB(glow, 0.62 * glow, 0.3 * glow);
    });
  });

  return (
    <group>
      <instancedMesh
        ref={towersRef}
        args={[undefined, undefined, layout.towers.length]}
        frustumCulled={false}
      >
        <boxGeometry />
        <primitive object={cityMaterial} attach="material" />
      </instancedMesh>
      {layout.banks.map((bank, b) => (
        <instancedMesh
          key={b}
          ref={(mesh) => {
            bankRefs.current[b] = mesh;
          }}
          args={[undefined, bankMaterials[b], Math.max(bank.length, 1)]}
          frustumCulled={false}
        >
          <boxGeometry />
        </instancedMesh>
      ))}
      <instancedMesh
        ref={mountainsRef}
        args={[undefined, undefined, layout.mountains.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.035, 0.5, 1, 220, 18, true]} />
        <meshBasicMaterial ref={ridgeRef} color="#b0705a" fog={false} onBeforeCompile={mountainShader} />
      </instancedMesh>
    </group>
  );
}

/* ---------------------------------------------------------------- building */

/** Window panes per structural bay. Every face uses the same pane, aligned to the columns. */
const PANES_PER_BAY = 3;
const MULLIONS: THREE.Matrix4[] = (() => {
  const out: THREE.Matrix4[] = [];
  const hgt = FLOOR_H - SLAB_T;
  const q = new THREE.Quaternion();
  const fin = 0.034;
  const depth = 0.06;
  const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    out.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
  for (const [width, along, other] of [
    [FACADE_X, "x", FACADE_Z],
    [FACADE_Z, "z", FACADE_X],
  ] as const) {
    const bays = along === "x" ? COLS_X - 1 : COLS_Z - 1;
    const paneW = BAY / PANES_PER_BAY;
    const corner = (width - bays * BAY) / 2;
    for (const side of [-1, 1]) {
      const n = other / 2 + depth / 2 - 0.005;
      for (let c = 0; c <= bays * PANES_PER_BAY; c++) {
        const t = -width / 2 + corner + c * paneW;
        if (along === "x") add(t, hgt / 2, side * n, fin, hgt, depth);
        else add(side * n, hgt / 2, t, depth, hgt, fin);
      }
      // travesaños arriba y abajo
      for (const y of [0.02, hgt - 0.02]) {
        if (along === "x") add(0, y, side * n, width, 0.04, depth);
        else add(side * n, y, 0, depth, 0.04, width);
      }
    }
  }
  return out;
})();

/**
 * Curtain wall for one face of one floor. Panes are drawn in world units (BAY / 3 wide), so the
 * windows on the long and the short faces are exactly the same size and every mullion lines up
 * with the floor above and below. The strip outside the outer columns is a solid corner panel.
 */
function makeFacadeTextures(bays: number, faceWidth: number, seed: number) {
  const rand = mulberry32(seed);
  const ppu = 64;
  const w = Math.round(faceWidth * ppu);
  const h = 144;
  const sx = w / faceWidth;
  const paneW = BAY / PANES_PER_BAY;
  const corner = (faceWidth - bays * BAY) / 2;
  const cols = bays * PANES_PER_BAY;
  const glass = document.createElement("canvas");
  const glow = document.createElement("canvas");
  // Grey per window = the moment it switches on, so they light one by one.
  const order = document.createElement("canvas");
  glass.width = glow.width = order.width = w;
  glass.height = glow.height = order.height = h;
  const g = glass.getContext("2d");
  const e = glow.getContext("2d");
  const o = order.getContext("2d");
  if (!g || !e || !o) return null;

  // Vidrio templado gris-azulado: más claro arriba (refleja cielo), cada paño con su leve tono.
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#56677a");
  grad.addColorStop(0.55, "#3b4a5a");
  grad.addColorStop(1, "#2a3542");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  e.fillStyle = "#000";
  e.fillRect(0, 0, w, h);
  // Every window gets a switch-on moment (< 1), so the whole tower ends up lit.
  o.fillStyle = "#fff";
  o.fillRect(0, 0, w, h);

  for (let c = 0; c < cols; c++) {
    const x0 = (corner + c * paneW) * sx;
    const x1 = (corner + (c + 1) * paneW) * sx;
    // Same pane, same height everywhere; only the warmth of the room light varies a little.
    // Luz de oficina cálida (3000 K) con poca saturación; cada cuarto con su intensidad.
    const warm = 32 + rand() * 8;
    const light = 34 + rand() * 22;
    const pw = x1 - x0 - 6;
    const px = x0 + 3;
    // Interior de la oficina visto a través del vidrio: muro con degradado, franja de luz en el
    // cielo falso, piso más oscuro, escritorios y sillas a contraluz, persianas a medio bajar.
    const room = e.createLinearGradient(0, 6, 0, h - 6);
    room.addColorStop(0, `hsl(${warm}, 38%, ${light + 22}%)`);
    room.addColorStop(0.2, `hsl(${warm}, 42%, ${light + 6}%)`);
    room.addColorStop(0.68, `hsl(${warm + 4}, 40%, ${light - 10}%)`);
    room.addColorStop(1, `hsl(${warm + 6}, 34%, ${Math.max(light - 24, 6)}%)`);
    e.fillStyle = room;
    e.fillRect(px, 6, pw, h - 12);
    e.fillStyle = `hsl(${warm + 10}, 70%, 88%)`;
    e.fillRect(px + pw * 0.12, 10, pw * 0.76, 3);
    e.fillStyle = "rgba(20,12,6,0.55)";
    const desks = 1 + Math.floor(rand() * 2);
    for (let d = 0; d < desks; d++) {
      const dx = px + rand() * pw * 0.6;
      const dw = pw * (0.3 + rand() * 0.25);
      e.fillRect(dx, h * 0.66, dw, h * 0.05);
      e.fillRect(dx + 3, h * 0.71, 3, h * 0.2);
      e.fillRect(dx + dw - 6, h * 0.71, 3, h * 0.2);
      if (rand() > 0.4) e.fillRect(dx + dw * 0.4, h * 0.52, dw * 0.18, h * 0.14);
    }
    if (rand() > 0.55) {
      const drop = h * (0.18 + rand() * 0.4);
      e.fillStyle = "rgba(30,20,10,0.35)";
      for (let y = 8; y < drop; y += 4) e.fillRect(px, y, pw, 2);
    }
    // Variación por paño del tinte del vidrio.
    g.fillStyle = `rgba(${120 + rand() * 40},${140 + rand() * 30},${160 + rand() * 30},${0.04 + rand() * 0.06})`;
    g.fillRect(px, 0, pw, h);
    const at = Math.round((0.04 + rand() * 0.82) * 255);
    o.fillStyle = `rgb(${at},${at},${at})`;
    o.fillRect(Math.floor(x0), 0, Math.ceil(x1 - x0), h);
  }
  // Mullions on every pane line (heavier on the column lines), transom, head and sill,
  // and solid corner panels outside the outer columns.
  for (const ctx of [g, e]) {
    ctx.fillStyle = ctx === g ? "#0e0f12" : "#000";
    for (let c = 0; c <= cols; c++) {
      const x = (corner + c * paneW) * sx;
      const t = c % PANES_PER_BAY === 0 ? 10 : 6;
      ctx.fillRect(x - t / 2, 0, t, h);
    }
    ctx.fillRect(0, 0, corner * sx, h);
    ctx.fillRect(w - corner * sx, 0, corner * sx, h);
    ctx.fillRect(0, h * 0.72, w, 5);
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
  }

  const map = new THREE.CanvasTexture(glass);
  const emissiveMap = new THREE.CanvasTexture(glow);
  const orderMap = new THREE.CanvasTexture(order);
  map.colorSpace = emissiveMap.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = emissiveMap.anisotropy = 8;
  // Raw threshold values: no colour conversion, no blending between windows.
  orderMap.magFilter = orderMap.minFilter = THREE.NearestFilter;
  orderMap.generateMipmaps = false;
  return { map, emissiveMap, orderMap };
}

function useSharedAssets() {
  const assets = useMemo(() => {
    const column = new RoundedBoxGeometry(COL_W, 1, COL_W, 2, 0.018).translate(0, 0.5, 0);
    const rebar = new THREE.CylinderGeometry(0.018, 0.018, 1, 5).translate(0, 0.5, 0);
    const shore = new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, 0.5, 0);
    const slab = new RoundedBoxGeometry(SLAB_X, SLAB_T, SLAB_Z, 2, 0.035);
    const facade = new THREE.BoxGeometry(FACADE_X, FLOOR_H - SLAB_T, FACADE_Z).translate(
      0,
      (FLOOR_H - SLAB_T) / 2,
      0,
    );
    const unit = new THREE.BoxGeometry(1, 1, 1);

    return {
      geo: { column, rebar, shore, slab, facade, unit },
      mat: {
        concrete: realify(new THREE.MeshStandardMaterial({ color: "#b3aea4", roughness: 0.92 }), "concrete"),
        slab: realify(new THREE.MeshStandardMaterial({ color: "#b8b2a7", roughness: 0.9 }), "slab"),
        steel: realify(new THREE.MeshStandardMaterial({ color: "#4a3d33", roughness: 0.5, metalness: 0.7 }), "metal"),
        rail: new THREE.MeshStandardMaterial({ color: "#c9a373", roughness: 0.5, metalness: 0.3 }),
      },
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(assets.geo).forEach((g) => g.dispose());
      Object.values(assets.mat).forEach((m) => m.dispose());
    },
    [assets],
  );

  return assets;
}

type Assets = ReturnType<typeof useSharedAssets>;

/** Uniforms injected into the curtain-wall material so windows light one by one. */
interface LitUniforms {
  uLit: { value: number };
  uTime: { value: number };
  uOrder: { value: THREE.Texture | null };
}

function Level({ index, progressRef, assets }: { index: number; progressRef: ProgressRef; assets: Assets }) {
  const baseY = index * FLOOR_H;
  const columnsRef = useRef<THREE.InstancedMesh>(null);
  const rebarGroupRef = useRef<THREE.Group>(null);
  const rebarRef = useRef<THREE.InstancedMesh>(null);
  const shoresRef = useRef<THREE.InstancedMesh>(null);
  const slabRef = useRef<THREE.Mesh>(null);
  const railRef = useRef<THREE.Group>(null);
  const facadeRef = useRef<THREE.Mesh>(null);
  const lastColumnPhase = useRef(-1);

  const slabMaterial = useMemo(() => realify(assets.mat.slab.clone(), "slab"), [assets]);

  const mullionMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#2f3032", metalness: 0.85, roughness: 0.32, envMapIntensity: 1.4 }),
    [],
  );
  useEffect(() => () => mullionMaterial.dispose(), [mullionMaterial]);
  const facadeMaterials = useMemo(() => {
    const front = makeFacadeTextures(COLS_X - 1, FACADE_X, 101 + index * 17);
    const side = makeFacadeTextures(COLS_Z - 1, FACADE_Z, 303 + index * 23);
    const make = (tex: ReturnType<typeof makeFacadeTextures>) => {
      const m = new THREE.MeshStandardMaterial({
        color: "#ffffff",
        map: tex?.map ?? null,
        emissive: new THREE.Color("#ffffff"),
        emissiveMap: tex?.emissiveMap ?? null,
        emissiveIntensity: 0,
        metalness: 0.5,
        roughness: 0.06,
        envMapIntensity: 2.4,
      });
      // Every window carries its own switch-on threshold in `uOrder`, so a floor
      // lights room by room (with a little mains flicker) instead of all at once.
      const lit = {
        uLit: { value: 0 },
        uTime: { value: 0 },
        uOrder: { value: tex?.orderMap ?? null },
      };
      m.userData["lit"] = lit;
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, lit);
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "void main() {",
            /* glsl */ `
              uniform float uLit;
              uniform float uTime;
              uniform sampler2D uOrder;
              void main() {
            `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            /* glsl */ `
              #include <emissivemap_fragment>
              float wAt = texture2D( uOrder, vEmissiveMapUv ).r;
              float wOn = smoothstep( wAt, wAt + 0.05, uLit );
              float wFlick = 0.88 + 0.12 * sin( uTime * ( 2.4 + wAt * 7.0 ) + wAt * 57.0 );
              totalEmissiveRadiance *= wOn * wFlick;
            `,
          );
      };
      m.customProgramCacheKey = () => "proinnova-facade-lit";
      return glassify(m);
    };
    const cap = new THREE.MeshStandardMaterial({ color: "#2a2724", roughness: 0.9 });
    const sideMat = make(side);
    const frontMat = make(front);
    return [sideMat, sideMat, cap, cap, frontMat, frontMat];
  }, [index]);

  useEffect(
    () => () => {
      slabMaterial.dispose();
      new Set(facadeMaterials).forEach((m) => {
        m.map?.dispose();
        m.emissiveMap?.dispose();
        (m.userData["lit"] as LitUniforms | undefined)?.uOrder.value?.dispose();
        m.dispose();
      });
    },
    [slabMaterial, facadeMaterials],
  );

  useLayoutEffect(() => {
    const rebar = rebarRef.current;
    const shores = shoresRef.current;
    if (!rebar || !shores) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let k = 0;
    for (const col of COLUMNS) {
      for (const [ox, oz] of REBAR) {
        m.compose(new THREE.Vector3(col.x + ox, 0, col.z + oz), q, new THREE.Vector3(1, FLOOR_H + 0.7, 1));
        rebar.setMatrixAt(k++, m);
      }
    }
    rebar.instanceMatrix.needsUpdate = true;
    SHORES.forEach(([x, z], i) => {
      m.compose(new THREE.Vector3(x, SLAB_T, z), q, new THREE.Vector3(1, FLOOR_H - SLAB_T - 0.14, 1));
      shores.setMatrixAt(i, m);
    });
    shores.instanceMatrix.needsUpdate = true;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const p = progressRef.current.value;
    const sv = structureValue(p);
    const lt = floorPhase(sv, index);
    const nextLt = index + 1 < FLOORS ? floorPhase(sv, index + 1) : 0;
    const ft = easeInOutCubic(floorFacadeAt(p, index));
    const gt = floorLightAt(p, index);

    // Rebar cages rise first; the top floor's stubs go once the curtain wall starts.
    const rebarGroup = rebarGroupRef.current;
    if (rebarGroup) {
      const r = easeOutCubic(range(lt, 0, 0.22)) * (index === FLOORS - 1 ? 1 - range(ft, 0, 0.4) : 1);
      rebarGroup.visible = r > 0.001;
      rebarGroup.scale.y = Math.max(r, 0.0001);
    }

    // Columns poured in a sweep across the plan.
    const columns = columnsRef.current;
    if (columns && Math.abs(lt - lastColumnPhase.current) > 1e-4) {
      lastColumnPhase.current = lt;
      COLUMNS.forEach((col, k) => {
        const start = 0.12 + col.delay * 0.22;
        const t = easeOutCubic(range(lt, start, start + 0.18));
        dummy.position.set(col.x, 0, col.z);
        dummy.scale.set(t > 0 ? 1 : 0.0001, Math.max(t * FLOOR_H, 0.0001), t > 0 ? 1 : 0.0001);
        dummy.updateMatrix();
        columns.setMatrixAt(k, dummy.matrix);
      });
      columns.instanceMatrix.needsUpdate = true;
    }

    // Shores and formwork go up before the pour and come out once the next floor is rising.
    const formT = easeOutCubic(range(lt, 0.36, 0.5)) * (1 - range(nextLt, 0.2, 0.45)) * (1 - range(ft, 0, 0.3));
    const shores = shoresRef.current;
    if (shores) {
      shores.visible = formT > 0.001;
      shores.scale.y = Math.max(formT, 0.0001);
    }

    // The slab is poured in place on its formwork: it spreads across the floor from one edge,
    // so nothing hangs in the air above the frame.
    const slab = slabRef.current;
    if (slab) {
      const pour = easeOutCubic(slabDrop(p, index));
      slab.visible = pour > 0.001;
      slab.position.y = baseY + FLOOR_H + SLAB_T / 2;
      slab.scale.x = Math.max(pour, 0.0001);
      slab.position.x = -(SLAB_X / 2) * (1 - pour);
    }

    // Edge protection goes on after the pour and comes off when the glass arrives.
    const rail = railRef.current;
    if (rail) {
      const r = range(lt, 0.84, 1) * (1 - range(ft, 0.15, 0.45));
      rail.visible = r > 0.001;
      rail.scale.y = Math.max(r, 0.0001);
    }

    const facade = facadeRef.current;
    if (facade) {
      facade.visible = ft > 0.001;
      facade.scale.y = Math.max(ft, 0.0001);
      const glow = glowGain(p);
      const t = clock.elapsedTime;
      for (const m of [facadeMaterials[0], facadeMaterials[4]]) {
        if (!m) continue;
        m.emissiveIntensity = glow;
        const u = m.userData["lit"] as LitUniforms | undefined;
        if (u) {
          u.uLit.value = gt;
          u.uTime.value = t;
        }
      }
    }
  });

  const { geo, mat } = assets;
  const railY = 0.95;

  return (
    <group>
      <group ref={rebarGroupRef} position={[0, baseY, 0]}>
        <instancedMesh
          ref={rebarRef}
          args={[geo.rebar, mat.steel, COLUMNS.length * REBAR.length]}
          frustumCulled={false}
          castShadow
        />
      </group>

      <instancedMesh
        ref={columnsRef}
        args={[geo.column, mat.concrete, COLUMNS.length]}
        position={[0, baseY, 0]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />

      <instancedMesh
        ref={shoresRef}
        args={[geo.shore, mat.steel, SHORES.length]}
        position={[0, baseY, 0]}
        frustumCulled={false}
        castShadow
      />

      <mesh ref={slabRef} geometry={geo.slab} material={slabMaterial} castShadow receiveShadow />

      <group ref={railRef} position={[0, baseY + FLOOR_H + SLAB_T, 0]}>
        {[-1, 1].map((s) => (
          <mesh
            key={`x${s}`}
            geometry={geo.unit}
            material={mat.rail}
            position={[0, railY, (s * SLAB_Z) / 2]}
            scale={[SLAB_X, 0.05, 0.05]}
          />
        ))}
        {[-1, 1].map((s) => (
          <mesh
            key={`z${s}`}
            geometry={geo.unit}
            material={mat.rail}
            position={[(s * SLAB_X) / 2, railY, 0]}
            scale={[0.05, 0.05, SLAB_Z]}
          />
        ))}
        {[-SLAB_X / 2, -SLAB_X / 6, SLAB_X / 6, SLAB_X / 2].map((x) => (
          <mesh
            key={`p${x}`}
            geometry={geo.unit}
            material={mat.rail}
            position={[x, railY / 2, SLAB_Z / 2]}
            scale={[0.05, railY, 0.05]}
          />
        ))}
      </group>

      <mesh
        ref={facadeRef}
        geometry={geo.facade}
        material={facadeMaterials}
        position={[0, baseY + SLAB_T, 0]}
        castShadow
      >
        {/* Perfiles de aluminio reales sobre el vidrio: dan relieve, sombra y brillo en los bordes. */}
        <instancedMesh
          args={[geo.unit, mullionMaterial, MULLIONS.length]}
          ref={(m) => {
            if (!m || m.userData["placed"]) return;
            MULLIONS.forEach((mx, i) => m.setMatrixAt(i, mx));
            m.instanceMatrix.needsUpdate = true;
            m.userData["placed"] = true;
          }}
          frustumCulled={false}
          castShadow
          receiveShadow
        />
      </mesh>
    </group>
  );
}

function RoofCrown({ progressRef }: { progressRef: ProgressRef }) {
  const groupRef = useRef<THREE.Group>(null);
  const glowMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#cfc0a4"), toneMapped: false }),
    [],
  );
  const parapet = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#2b2825", roughness: 0.8, metalness: 0.2 }),
    [],
  );

  useFrame(() => {
    const p = progressRef.current.value;
    const up = range(floorPhase(facadeValue(p), FLOORS - 1, 1.4), 0.4, 1);
    const group = groupRef.current;
    if (group) {
      group.visible = up > 0.001;
      group.scale.y = Math.max(easeOutCubic(up), 0.0001);
    }
    const g = 0.3 + 3.3 * duskValue(p) * range(up, 0.25, 1);
    glowMaterial.color.setRGB(0.79 * g, 0.66 * g, 0.38 * g);
  });

  const y = TOP + SLAB_T;
  const h = 0.55;
  return (
    <group ref={groupRef} position={[0, y, 0]}>
      {[
        { pos: [0, h / 2, SLAB_Z / 2] as const, scale: [SLAB_X, h, 0.12] as const },
        { pos: [0, h / 2, -SLAB_Z / 2] as const, scale: [SLAB_X, h, 0.12] as const },
        { pos: [SLAB_X / 2, h / 2, 0] as const, scale: [0.12, h, SLAB_Z] as const },
        { pos: [-SLAB_X / 2, h / 2, 0] as const, scale: [0.12, h, SLAB_Z] as const },
      ].map(({ pos, scale }, i) => (
        <group key={i}>
          <mesh position={[...pos]} scale={[...scale]} material={parapet} castShadow>
            <boxGeometry />
          </mesh>
          <mesh
            position={[pos[0], h + 0.03, pos[2]]}
            scale={[scale[0] + 0.02, 0.06, scale[2] + 0.02]}
            material={glowMaterial}
          >
            <boxGeometry />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- crane */

const MAST_POS = new THREE.Vector3(PLAN_X / 2 + 3.4, 0, -PLAN_Z / 2 - 2.6);
const MAST_H = TOP + 5.5;
const JIB_ANGLE = Math.atan2(MAST_POS.z, -MAST_POS.x); // local +x toward the building centre
const TROLLEY_X = Math.hypot(MAST_POS.x, MAST_POS.z);

function latticeMatrices() {
  const members: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const add = (a: THREE.Vector3, b: THREE.Vector3, thick: number, frame?: THREE.Matrix4) => {
    const from = frame ? a.clone().applyMatrix4(frame) : a;
    const to = frame ? b.clone().applyMatrix4(frame) : b;
    const dir = to.clone().sub(from);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    members.push(
      new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new THREE.Vector3(thick, len, thick)),
    );
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // Mast: square lattice tower.
  const s = 0.3;
  const seg = 1;
  const segs = Math.ceil(MAST_H / seg);
  const corners = [V(-s, 0, -s), V(s, 0, -s), V(s, 0, s), V(-s, 0, s)];
  corners.forEach((c) => add(c, V(c.x, MAST_H, c.z), 0.07));
  for (let k = 0; k < segs; k++) {
    const y0 = k * seg;
    const y1 = Math.min(MAST_H, y0 + seg);
    for (let f = 0; f < 4; f++) {
      const a = corners[f]!;
      const b = corners[(f + 1) % 4]!;
      add(V(a.x, y1, a.z), V(b.x, y1, b.z), 0.04);
      if (k % 2 === 0) add(V(a.x, y0, a.z), V(b.x, y1, b.z), 0.03);
      else add(V(b.x, y0, b.z), V(a.x, y1, a.z), 0.03);
    }
  }

  // Jib, counter-jib and cat head, built in the jib's rotating frame.
  const frame = new THREE.Matrix4().compose(
    V(0, MAST_H, 0),
    new THREE.Quaternion().setFromAxisAngle(up, JIB_ANGLE),
    V(1, 1, 1),
  );
  const front = TROLLEY_X + 3;
  const back = -5;
  const w = 0.28;
  const top = 0.6;
  add(V(back, 0, -w), V(front, 0, -w), 0.06, frame);
  add(V(back, 0, w), V(front, 0, w), 0.06, frame);
  add(V(back, top, 0), V(front - 1, top * 0.35, 0), 0.05, frame);
  for (let x = back; x < front - 0.9; x += 0.9) {
    add(V(x, 0, -w), V(x + 0.9, top * 0.8, 0), 0.025, frame);
    add(V(x, 0, w), V(x + 0.9, top * 0.8, 0), 0.025, frame);
    add(V(x, 0, -w), V(x, 0, w), 0.025, frame);
  }
  add(V(-s, 0, 0), V(0, 3, 0), 0.06, frame);
  add(V(s, 0, 0), V(0, 3, 0), 0.06, frame);
  add(V(0, 3, 0), V(front * 0.62, top, 0), 0.025, frame);
  add(V(0, 3, 0), V(back, top, 0), 0.025, frame);

  return members;
}

function Crane({ progressRef }: { progressRef: ProgressRef }) {
  const latticeRef = useRef<THREE.InstancedMesh>(null);
  const beacon = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#3a0805"), toneMapped: false }),
    [],
  );
  useEffect(() => () => beacon.dispose(), [beacon]);
  const hookRef = useRef<THREE.Group>(null);
  const cableRef = useRef<THREE.Mesh>(null);
  const members = useMemo(latticeMatrices, []);
  const hookY = useRef(MAST_H - 4);
  const rigRef = useRef<THREE.Group>(null);

  // Night-shift lighting: a string of work lamps up the mast and along the jib,
  // a floodlight at the trolley and a lit cab, so the crane still reads at dusk.
  const lampsRef = useRef<THREE.InstancedMesh>(null);
  const lampMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#000", toneMapped: false }), []);
  const floodMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#000", toneMapped: false }), []);
  const cabMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#000", toneMapped: false }), []);
  const coneMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#ffd9a0",
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(
    () => () => {
      lampMat.dispose();
      floodMat.dispose();
      cabMat.dispose();
      coneMat.dispose();
    },
    [lampMat, floodMat, cabMat, coneMat],
  );
  // Lamp positions in the crane's local frame (mast) and in the jib frame.
  const lamps = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    const jib = new THREE.Matrix4().compose(
      new THREE.Vector3(0, MAST_H, 0),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), JIB_ANGLE),
      new THREE.Vector3(1, 1, 1),
    );
    const put = (v: THREE.Vector3, k: number, m?: THREE.Matrix4) => {
      const at = m ? v.clone().applyMatrix4(m) : v;
      list.push(new THREE.Matrix4().compose(at, new THREE.Quaternion(), new THREE.Vector3(k, k, k)));
    };
    for (let y = 2.5; y < MAST_H; y += 3.2) {
      for (const [x, z] of [[0.34, 0.34], [-0.34, -0.34]] as const) put(new THREE.Vector3(x, y, z), 1);
    }
    for (let x = -4.6; x <= TROLLEY_X + 2.8; x += 1.6) {
      put(new THREE.Vector3(x, -0.06, 0.3), 1, jib);
      put(new THREE.Vector3(x, -0.06, -0.3), 1, jib);
    }
    put(new THREE.Vector3(TROLLEY_X + 3, 0.05, 0), 1.7, jib);
    put(new THREE.Vector3(-5, 0.05, 0), 1.7, jib);
    return list;
  }, []);

  useLayoutEffect(() => {
    const lattice = latticeRef.current;
    if (!lattice) return;
    members.forEach((m, i) => lattice.setMatrixAt(i, m));
    lattice.instanceMatrix.needsUpdate = true;
    const lampMesh = lampsRef.current;
    if (lampMesh) {
      lamps.forEach((m, i) => lampMesh.setMatrixAt(i, m));
      lampMesh.instanceMatrix.needsUpdate = true;
    }
  }, [members, lamps]);

  useFrame(({ clock }, dt) => {
    const p = progressRef.current.value;
    // Aviation beacon on the mast head: a slow double blink, brighter at dusk.
    const beat = clock.elapsedTime % 2.6;
    const blink = Math.max(Math.exp(-beat * 6), Math.exp(-Math.abs(beat - 0.42) * 8));
    // A gentle blink: a strong one blooms into a flash across the sky.
    const b = (0.15 + 1.5 * blink) * (0.35 + 0.65 * duskValue(p));
    beacon.color.setRGB(b, b * 0.09, b * 0.06);
    // Work lights strike up as the sun sets, with a faint shimmer.
    const on = range(duskValue(p), 0.12, 0.65);
    const shimmer = 0.94 + 0.06 * Math.sin(clock.elapsedTime * 5.1);
    // Off, the lamps take the crane's own colour so they read as fittings, not black dots.
    const off = 1 - on;
    lampMat.color.setRGB(
      0.4 * off + 2.6 * on * shimmer,
      0.27 * off + 1.9 * on * shimmer,
      0.14 * off + 1.0 * on * shimmer,
    );
    floodMat.color.setRGB(0.4 * off + 5 * on, 0.27 * off + 4.2 * on, 0.14 * off + 3 * on);
    cabMat.color.setRGB(2.4 * on, 1.7 * on, 0.8 * on);
    coneMat.opacity = 0.16 * on;
    // A climbing crane: the mast is extended as the floors go up, so its jib always works
    // just above the top floor instead of towering over a two-storey frame (the part of the
    // mast below grade is hidden by the ground).
    const climb = Math.min(TOP, structureValue(p) * TOP) - TOP;
    if (rigRef.current) rigRef.current.position.y = climb;
    // Follow whichever slab is currently being lowered.
    let target = MAST_H + climb - 4;
    for (let i = FLOORS - 1; i >= 0; i--) {
      const drop = slabDrop(p, i);
      if (drop > 0 && drop < 1) {
        // The concrete skip hangs just above the pour front.
        target = i * FLOOR_H + FLOOR_H + SLAB_T / 2 + 1.1 + (1 - easeOutCubic(drop)) * 0.6;
        break;
      }
    }
    hookY.current += (target - hookY.current) * (1 - Math.exp(-dt * 6));
    const drop = MAST_H + climb - hookY.current;
    const hook = hookRef.current;
    if (hook) hook.position.y = -drop;
    const cable = cableRef.current;
    if (cable) {
      cable.scale.y = Math.max(drop - 0.2, 0.01);
      cable.position.y = -(drop - 0.2) / 2;
    }
  });

  return (
    <group position={MAST_POS}>
      <group ref={rigRef}>
      <instancedMesh ref={latticeRef} args={[undefined, undefined, members.length]} frustumCulled={false} castShadow>
        <boxGeometry />
        <meshStandardMaterial color="#a98b62" roughness={0.55} metalness={0.35} />
      </instancedMesh>

      <instancedMesh ref={lampsRef} args={[undefined, undefined, lamps.length]} material={lampMat} frustumCulled={false}>
        <sphereGeometry args={[0.08, 8, 6]} />
      </instancedMesh>

      <mesh position={[0, MAST_H + 1.15, 0]} material={beacon}>
        <sphereGeometry args={[0.17, 10, 8]} />
      </mesh>

      <group position={[0, MAST_H, 0]} rotation={[0, JIB_ANGLE, 0]}>
        {/* counterweight and operator cab */}
        <mesh position={[-4.2, -0.35, 0]} castShadow>
          <boxGeometry args={[1.3, 0.9, 0.9]} />
          <meshStandardMaterial color="#3a332d" roughness={0.8} />
        </mesh>
        <mesh position={[0.75, -0.55, 0.45]} castShadow>
          <boxGeometry args={[0.8, 0.75, 0.7]} />
          <meshStandardMaterial color="#d9d2c4" roughness={0.4} metalness={0.2} />
        </mesh>
        {/* lit cab window */}
        <mesh position={[0.75, -0.45, 0.81]} material={cabMat}>
          <planeGeometry args={[0.55, 0.32]} />
        </mesh>
        {/* floodlight head on the trolley, throwing a cone of light on the work */}
        <mesh position={[TROLLEY_X, -0.22, 0.3]} material={floodMat}>
          <sphereGeometry args={[0.16, 10, 8]} />
        </mesh>
        <group position={[TROLLEY_X, 0, 0]}>
          <mesh ref={cableRef}>
            <cylinderGeometry args={[0.012, 0.012, 1, 5]} />
            <meshStandardMaterial color="#1c1a18" roughness={0.5} metalness={0.6} />
          </mesh>
          <group ref={hookRef}>
            <mesh castShadow>
              <boxGeometry args={[0.28, 0.4, 0.2]} />
              <meshStandardMaterial color="#e0a431" roughness={0.5} metalness={0.3} />
            </mesh>
            <mesh position={[0, -1.4, 0]} material={coneMat}>
              <coneGeometry args={[1.5, 2.8, 24, 1, true]} />
            </mesh>
            <mesh position={[0, 0.3, 0]} material={floodMat}>
              <sphereGeometry args={[0.1, 8, 6]} />
            </mesh>
          </group>
        </group>
      </group>
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- site */

function Site() {
  const mats = useMemo(
    () => ({
      soil: realify(new THREE.MeshStandardMaterial({ color: "#5b4a3d", roughness: 1 }), "soil"),
      gravel: realify(new THREE.MeshStandardMaterial({ color: "#7d766d", roughness: 0.95 }), "gravel"),
      footing: realify(new THREE.MeshStandardMaterial({ color: "#b8b2a7", roughness: 0.9 }), "slab"),
      container: realify(new THREE.MeshStandardMaterial({ color: "#8a6a34", roughness: 0.6, metalness: 0.3 }), "metal"),
      office: realify(new THREE.MeshStandardMaterial({ color: "#d9d2c4", roughness: 0.6, metalness: 0.2 }), "metal"),
      stack: realify(new THREE.MeshStandardMaterial({ color: "#9a938a", roughness: 0.9 }), "concrete"),
    }),
    [],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mats.soil}>
        <circleGeometry args={[1200, 48]} />
      </mesh>
      <mesh position={[0, 0.01, 0]} receiveShadow material={mats.gravel}>
        <boxGeometry args={[SLAB_X + 5, 0.04, SLAB_Z + 5]} />
      </mesh>
      {/* Foundation slab: the ground floor's glass sits on it, so every floor has the same band. */}
      <mesh position={[0, SLAB_T / 2, 0]} castShadow receiveShadow material={mats.footing}>
        <boxGeometry args={[SLAB_X, SLAB_T, SLAB_Z]} />
      </mesh>
      {/* site office containers */}
      <mesh position={[PLAN_X / 2 + 7, 0.65, -PLAN_Z / 2 - 5.5]} rotation={[0, 0.35, 0]} castShadow receiveShadow material={mats.container}>
        <boxGeometry args={[3, 1.3, 1.3]} />
      </mesh>
      <mesh position={[PLAN_X / 2 + 7.3, 1.95, -PLAN_Z / 2 - 5.7]} rotation={[0, 0.2, 0]} castShadow material={mats.office}>
        <boxGeometry args={[3, 1.3, 1.3]} />
      </mesh>
      {/* material stacks */}
      {[
        [PLAN_X / 2 + 2.6, 2.2],
        [PLAN_X / 2 + 3.4, 3.4],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x!, 0.25, z!]} rotation={[0, i * 0.6, 0]} castShadow receiveShadow material={mats.stack}>
          <boxGeometry args={[1.6, 0.5, 1]} />
        </mesh>
      ))}
    </group>
  );
}

/** A work-light mast that strikes up as the sun goes. */
function Floodlights({ progressRef }: { progressRef: ProgressRef }) {
  const masts = useMemo(
    () =>
      [
        // One mast behind the tower's right side. A second one in front of it sat at the right
        // edge of the screen, under the level meter, with its light shaft cut by the frame.
        { x: SLAB_X / 2 + 5, z: -SLAB_Z / 2 - 5.5, ry: Math.PI + 0.5 },
      ] as const,
    [],
  );
  const head = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#120c06"), toneMapped: false }),
    [],
  );
  const coneMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color("#ffd9a0") },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: [
          "varying vec2 vUv;",
          "varying vec3 vPos;",
          "varying vec3 vNormalV;",
          "varying vec3 vViewPos;",
          "void main() {",
          "  vUv = uv; vPos = position;",
          "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
          "  vViewPos = mv.xyz;",
          "  vNormalV = normalize(normalMatrix * normal);",
          "  gl_Position = projectionMatrix * mv;",
          "}",
        ].join("\n"),
        fragmentShader: [
          "uniform vec3 uColor;",
          "uniform float uOpacity;",
          "uniform float uTime;",
          "varying vec2 vUv;",
          "varying vec3 vPos;",
          "varying vec3 vNormalV;",
          "varying vec3 vViewPos;",
          "void main() {",
          // Bases are clamped: at the cone's seam rounding can push them a hair below 0,
          // pow() of a negative is NaN on ANGLE-D3D11, and the bloom then smears that
          // single NaN pixel over the whole frame -> a fully black flash.
          "  float gradient = pow(clamp(vUv.y, 0.0, 1.0), 1.6);",
          // Fade towards the cone's silhouette (view-facing), so the shaft has soft edges
          // instead of reading as a solid wedge.
          "  float facing = abs(dot(normalize(vNormalV), normalize(-vViewPos)));",
          "  float edge = pow(clamp(facing, 0.0, 1.0), 2.2);",
          "  float flicker = 0.92 + 0.08 * sin(uTime * 2.6 + vPos.y * 1.7);",
          "  gl_FragColor = vec4(uColor, gradient * edge * uOpacity * flicker);",
          "}",
        ].join("\n"),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(
    () => () => {
      head.dispose();
      coneMaterial.dispose();
    },
    [head, coneMaterial],
  );

  useFrame(({ clock }) => {
    const on = range(duskValue(progressRef.current.value), 0.12, 0.6);
    const h = 0.04 + 1.05 * on;
    head.color.setRGB(h, h * 0.82, h * 0.58);
    coneMaterial.uniforms["uOpacity"]!.value = 0.3 * on;
    coneMaterial.uniforms["uTime"]!.value = clock.elapsedTime;
  });

  const H = 7.5;
  return (
    <group>
      {masts.map((m, i) => (
        <group key={i} position={[m.x, 0, m.z]} rotation={[0, m.ry, 0]}>
          <mesh position={[0, H / 2, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.11, H, 6]} />
            <meshStandardMaterial color="#3a332d" roughness={0.7} metalness={0.4} />
          </mesh>
          <mesh position={[0, H + 0.18, 0.12]} material={head}>
            <boxGeometry args={[0.9, 0.34, 0.2]} />
          </mesh>
          {/* volumetric shaft pointing back at the tower */}
          <group position={[0, H, 0]} rotation={[Math.PI - 0.55, 0, 0]}>
            <mesh position={[0, 5.5, 0]} material={coneMaterial}>
              <cylinderGeometry args={[0.18, 3.4, 11, 20, 1, true]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function Dust() {
  const ref = useRef<THREE.Points>(null);
  const { geometry, base } = useMemo(() => {
    const rand = mulberry32(7);
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 34;
      positions[i * 3 + 1] = rand() * 20;
      positions[i * 3 + 2] = (rand() - 0.5) * 34;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return { geometry: g, base: positions.slice() };
  }, []);

  const material = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
    }
    return new THREE.PointsMaterial({
      size: 0.09,
      map: new THREE.CanvasTexture(c),
      color: new THREE.Color("#ffd29a"),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = base[i]! + Math.sin(t * 0.13 + i) * 0.6;
      arr[i + 1] = (base[i + 1]! + t * 0.12) % 20;
      arr[i + 2] = base[i + 2]! + Math.cos(t * 0.11 + i * 0.7) * 0.6;
    }
    attr.needsUpdate = true;
  });

  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} />;
}

/* ---------------------------------------------------------------- lights & camera */

function Lighting({
  progressRef,
  shadows,
  shadowSize,
}: {
  progressRef: ProgressRef;
  shadows: boolean;
  shadowSize: number;
}) {
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const sun = sunRef.current;
    if (!sun) return;
    target.position.set(0, 5, 0);
    sun.target = target;
    const cam = sun.shadow.camera;
    cam.left = -26;
    cam.right = 26;
    cam.top = 26;
    cam.bottom = -26;
    cam.near = 1;
    cam.far = 220;
    cam.updateProjectionMatrix();
  }, [target]);

  const { scene } = useThree();
  const fogDay = useMemo(() => new THREE.Color(HAZE), []);
  const fogNight = useMemo(() => new THREE.Color("#1a1620"), []);

  useFrame(() => {
    const dusk = duskValue(progressRef.current.value);
    const sun = sunRef.current;
    if (sun) {
      sun.intensity = 3.4 - 3.05 * dusk;
      sun.color.setRGB(1, 0.67 - 0.16 * dusk, 0.4 - 0.16 * dusk);
    }
    const fill = fillRef.current;
    if (fill) fill.intensity = 0.45 + 0.25 * dusk;
    const hemi = hemiRef.current;
    if (hemi) hemi.intensity = 0.55 - 0.33 * dusk;
    // The warm haze has to cool down too, or the night reads orange.
    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog) fog.color.copy(fogDay).lerp(fogNight, dusk);
    // De noche el cielo deja de iluminar: el reflejo del HDRI baja con el atardecer.
    scene.environmentIntensity = 0.42 * (1 - 0.6 * dusk);
  });

  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={sunRef}
        position={SUN_DIR.clone().multiplyScalar(90).add(new THREE.Vector3(0, 5, 0))}
        color="#ffab66"
        intensity={3.4}
        castShadow={shadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={3}
      />
      <hemisphereLight ref={hemiRef} args={["#b9bfcc", "#4a3e34", 0.55]} />
      <directionalLight ref={fillRef} position={[-40, 25, 45]} color="#8ea6d4" intensity={0.45} />
    </>
  );
}

/** Pushes the bloom as the scene darkens, so the lit windows really glow. */
function BloomDriver({
  progressRef,
  bloomRef,
}: {
  progressRef: ProgressRef;
  bloomRef: RefObject<BloomEffect | null>;
}) {
  useFrame(() => {
    const bloom = bloomRef.current;
    if (!bloom) return;
    const dusk = duskValue(progressRef.current.value);
    bloom.intensity = 0.72 + 0.55 * dusk;
    bloom.luminanceMaterial.threshold = 0.95 - 0.22 * dusk;
  });
  return null;
}

/** How much taller than the screen the landscape frame is (bigger = tower sits lower). */
const LAND_DROP = 1.24;
function CameraRig({ progressRef, onReady }: { progressRef: ProgressRef; onReady?: (() => void) | undefined }) {
  const { camera, size } = useThree();
  const look = useMemo(() => new THREE.Vector3(0, 3, 0), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const posTarget = useMemo(() => new THREE.Vector3(), []);
  const pointer = useRef({ x: 0, y: 0 });
  const startedAt = useRef<number | null>(null);
  const readyFired = useRef(false);
  const lastSize = useRef("");

  useFrame((state, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const portrait = size.width / size.height < 0.9;

    // Frame the tower off-centre: right of the headline on wide screens, above it on tall ones.
    const key = `${size.width}x${size.height}`;
    if (key !== lastSize.current) {
      lastSize.current = key;
      const fullW = portrait ? size.width : size.width * 1.4;
      // Landscape: render the top part of a taller frame, which drops the tower lower on
      // screen and leaves headroom for the crane's jib and its work lights.
      const fullH = portrait ? size.height * 1.62 : size.height * LAND_DROP;
      // Widen the full frame by the same factor so the visible slice keeps a 36° view.
      cam.fov = portrait ? 50 : (2 * Math.atan(LAND_DROP * Math.tan((18 * Math.PI) / 180)) * 180) / Math.PI;
      cam.aspect = fullW / fullH;
      cam.setViewOffset(fullW, fullH, 0, portrait ? size.height * 0.525 : 0, size.width, size.height);
      cam.updateProjectionMatrix();
    }

    if (startedAt.current === null) startedAt.current = state.clock.elapsedTime;
    const intro = easeOutCubic(clamp01((state.clock.elapsedTime - startedAt.current) / 3.2));
    const p = progressRef.current.value;
    const cp = easeInOutCubic(p);

    pointer.current.x += (state.pointer.x - pointer.current.x) * (1 - Math.exp(-dt * 2));
    pointer.current.y += (state.pointer.y - pointer.current.y) * (1 - Math.exp(-dt * 2));

    const built = Math.min(TOP, structureValue(p) * TOP);
    const settle = range(p, 0.78, 1);
    const idle = Math.sin(state.clock.elapsedTime * 0.11) * 0.018;
    const orbit = -0.78 + 0.42 * cp + idle + (1 - intro) * -0.12 + pointer.current.x * 0.04;
    const radius = (17.5 + built * 1.15 + 3.4 * settle + (1 - intro) * 9) * (portrait ? 3.4 : 1.08);
    const height =
      0.9 +
      built * 0.55 +
      2.4 * settle +
      pointer.current.y * 0.45 +
      Math.cos(state.clock.elapsedTime * 0.09) * 0.22;

    posTarget.set(Math.sin(orbit) * radius, height, Math.cos(orbit) * radius);
    lookTarget.set(0, 1.5 + built * 0.5, 0);

    // Phones see the scene from further away, so the same haze would wash it out.
    const fog = state.scene.fog;
    if (fog instanceof THREE.FogExp2) fog.density = portrait ? 0.0026 : 0.0046;

    const k = 1 - Math.exp(-dt * 3.5);
    camera.position.lerp(posTarget, readyFired.current ? k : 1);
    look.lerp(lookTarget, readyFired.current ? k : 1);
    camera.lookAt(look);

    if (!readyFired.current && (envState.settled || performance.now() - envState.started > 4000)) {
      readyFired.current = true;
      onReady?.();
    }
  });

  return null;
}

/**
 * Compiles every shader the scroll story will ever need before the scene fades in.
 * Three.js only compiles a material the first time an object using it is drawn, and most of
 * this scene starts hidden (facade, roof, walls, door, lights...). Without this, each of those
 * first appearances stalls a frame mid-scroll while the GPU builds its program, which reads as
 * a cut or a flash, worst on phones. Everything is drawn once, off screen, while the canvas is
 * still transparent, shadows included, then put back as it was.
 */
function Prewarm() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    try {
      gl.compile(scene, camera);
      const target = new THREE.WebGLRenderTarget(64, 64);
      gl.setRenderTarget(target);
      gl.render(scene, camera);
      gl.setRenderTarget(null);
      target.dispose();
    } finally {
      hidden.forEach((o) => {
        o.visible = false;
      });
    }
  }, [gl, scene, camera]);
  return null;
}

/* ---------------------------------------------------------------- canvas */

/**
 * Integrated GPUs render this scene at roughly a third of the speed of a
 * discrete one, so they get fewer pixels and a smaller shadow map rather than a
 * slideshow. Read once, before the canvas exists.
 */
function detectGpuTier(): "high" | "low" {
  if (typeof document === "undefined") return "high";
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) return "low";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    return /Intel|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Microsoft Basic/i.test(name)
      ? "low"
      : "high";
  } catch {
    return "low";
  }
}

export default function BuildingScene({
  progressRef,
  active = true,
  onReady,
}: {
  progressRef: ProgressRef;
  active?: boolean | undefined;
  onReady?: (() => void) | undefined;
}) {
  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const bloomRef = useRef<BloomEffect>(null);
  const tier = useMemo(detectGpuTier, []);
  // ?calidad=alta fuerza el modo completo (para revisar capturas en navegadores sin GPU).
  const calidad = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("calidad") : null;
  // ?calidad=celular: como un iPhone (GPU buena, pantalla táctil), para revisar sin GPU.
  const forceHigh = calidad === "alta" || calidad === "celular";
  // light: GPU integrada o desconocida (menos detalle). Los teléfonos con GPU buena
  // (iPhone) ya no se tratan como "light": ven sombras, oclusión y textura completa.
  const light = !forceHigh && tier === "low";
  const phone = coarse && calidad !== "alta";
  const ao = !light;
  const shadowsOn = true;
  setRealismQuality(light);

  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, light ? 1.1 : phone ? 1.5 : 1.75]}
      shadows={shadowsOn}
      camera={{ fov: 36, near: 0.5, far: 2000, position: [-18, 2, 26] }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#2a1d1b"]} />
      <fogExp2 attach="fog" args={[HAZE, 0.0046]} />

      <SkyEnvironment />
      <Sky progressRef={progressRef} />
      <Lighting progressRef={progressRef} shadows={shadowsOn} shadowSize={light || phone ? 1024 : 2048} />
      <CameraRig progressRef={progressRef} onReady={onReady} />

      <City progressRef={progressRef} />
      <Site />
      <Floodlights progressRef={progressRef} />
      <Building progressRef={progressRef} />
      <Crane progressRef={progressRef} />
      <Dust />
      <Prewarm />

      <BloomDriver progressRef={progressRef} bloomRef={bloomRef} />

      {/* multisampling stays 0: MSAA + the bloom mipmap blur render black on
          Intel/ANGLE-D3D11. SMAA below does the anti-aliasing instead. */}
      <EffectComposer multisampling={0}>
        {/* Oclusión ambiental: sombra de contacto en juntas, bajo losas y entre columnas.
            Solo con GPU dedicada (o ?calidad=alta). */}
        {ao && <N8AO aoRadius={1.6} distanceFalloff={0.8} intensity={2.4} quality={phone ? "performance" : "medium"} halfRes color="#1a1210" />}
        <Bloom
          ref={bloomRef}
          mipmapBlur
          intensity={0.9}
          luminanceThreshold={0.92}
          luminanceSmoothing={0.25}
          radius={0.78}
        />
        {!light && !phone && <DepthOfField target={[0, TOP * 0.45, 0]} worldFocusRange={16} bokehScale={1.6} />}
        <Vignette offset={0.28} darkness={0.55} />
        <Noise opacity={0.028} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
      </EffectComposer>
    </Canvas>
  );
}

/** Warm light escaping the finished floors, so the tower lifts off the dark site. */
function InteriorGlow({ progressRef }: { progressRef: ProgressRef }) {
  const lowRef = useRef<THREE.PointLight>(null);
  const highRef = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const p = progressRef.current.value;
    const gain = 0.25 + 0.75 * duskValue(p);
    const low = lowRef.current;
    const high = highRef.current;
    if (low) low.intensity = 26 * floorLightAt(p, 1) * gain;
    if (high) high.intensity = 30 * floorLightAt(p, FLOORS - 2) * gain;
  });

  return (
    <>
      <pointLight
        ref={lowRef}
        position={[0, FLOOR_H * 1.6, 0]}
        color="#ffb877"
        intensity={0}
        distance={26}
        decay={2}
      />
      <pointLight
        ref={highRef}
        position={[0, TOP - FLOOR_H * 1.4, 0]}
        color="#ffc48c"
        intensity={0}
        distance={30}
        decay={2}
      />
    </>
  );
}

function Building({ progressRef }: { progressRef: ProgressRef }) {
  const assets = useSharedAssets();
  return (
    <group>
      {Array.from({ length: FLOORS }, (_, i) => (
        <Level key={i} index={i} progressRef={progressRef} assets={assets} />
      ))}
      <RoofCrown progressRef={progressRef} />
      <InteriorGlow progressRef={progressRef} />
    </group>
  );
}
