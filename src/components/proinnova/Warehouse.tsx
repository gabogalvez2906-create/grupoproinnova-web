/**
 * A steel warehouse (nave industrial) going up in front of and to the left of the tower,
 * driven by the same scroll as the building. It gets the first act of the hero: the camera
 * opens close on it while a mobile crane lifts the portal frames in, then bracing, purlins,
 * roof and wall cladding go on, and it is lit at dusk with its roll-up door half open.
 * Its gable end and door face the camera, the way people recognise a nave.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { clamp01, duskValue, easeInOutCubic, easeOutCubic, range } from "./buildTimeline";

type ProgressRef = { current: { value: number } };

/** Where the warehouse stands (world): in front of and left of the tower, gable to camera. */
export const WAREHOUSE_POS: [number, number, number] = [-12.8, 0, -4.05];
export const WAREHOUSE_RY = -1.8408;

const LENGTH = 18; // along local x; the +x gable with the door faces the camera
const SPAN = 11; // along local z
const EAVE = 6.2;
const RIDGE = 8;
const FRAMES = 7;
const BAY = LENGTH / (FRAMES - 1);
const MEMBER = 0.34;
const HALF = SPAN / 2;
const RISE = RIDGE - EAVE;
const RAFTER_LEN = Math.hypot(HALF, RISE);
const PITCH = Math.atan2(RISE, HALF);
const GABLE_X = LENGTH / 2;
const DOOR_W = 4.8;
const DOOR_H = 5;
const DOOR_OPEN = 1.5; // how much of the roll-up door is open, from the floor

/** Scroll windows (fractions of the hero's pinned scroll). The warehouse owns the first act. */
const PHASE = {
  footing: [0, 0.05],
  frames: [0.03, 0.32],
  bracing: [0.2, 0.36],
  purlins: [0.26, 0.42],
  roof: [0.36, 0.56],
  walls: [0.44, 0.74],
  door: [0.56, 0.68],
  crane: [0.42, 0.54], // boom swings clear and parks once the last purlins are in
} as const;

/**
 * Frames go up from the front gable to the back one. Seen from the camera, the crane behind the
 * back corner then leans its boom across the roof for the later lifts, so it reads as a crane
 * rather than a pole pointing at the viewer.
 */
const framePhase = (p: number, k: number) => {
  const [a, b] = PHASE.frames;
  const slot = (b - a) / FRAMES;
  const order = FRAMES - 1 - k;
  return clamp01((p - (a + order * slot)) / (slot * 0.95));
};

const frameX = (k: number) => -LENGTH / 2 + k * BAY;

/* Mobile crane behind the back gable, off the corner away from the camera (local coordinates).
 * Its telescopic boom runs in and out so the head always sits just above the lift, which keeps
 * the boom low over the roof instead of standing up like a mast. */
const CRANE_BASE = new THREE.Vector3(-GABLE_X - 3.2, 0, -HALF - 3.6);
const BOOM_PIVOT = new THREE.Vector3(CRANE_BASE.x + 1.2, 2.4, CRANE_BASE.z);
const BOOM_BASE_LEN = 12;
const FLY_LEN = 14;
const LIFT = 4;
const TIP_Y = RIDGE + LIFT + 2.2;
const UP = new THREE.Vector3(0, 1, 0);
/** Once the job is done the boom swings round to point back, away from the camera and the tower. */
const PARK_YAW = Math.PI;
const PARK_PITCH = 0.58;
const PARK_LEN = 17;
/** The yard mast's lamp looks back at the door from the front corner. */
const MAST_AIM = Math.atan2(-1.5, -(HALF + 1.6));

/** Ribbed sheet texture for the cladding and slats for the roll-up door. */
function stripes(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (g) draw(g);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function softConeMaterial(color: string) {
  // Soft shaft of light: fades along its length and towards its silhouette (view-facing
  // falloff), so it never reads as a solid wedge. Every pow() base is clamped, because a NaN
  // pixel turns into a black frame once the bloom spreads it.
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 } },
    vertexShader: [
      "varying vec2 vUv;",
      "varying vec3 vNormalV;",
      "varying vec3 vViewPos;",
      "void main() {",
      "  vUv = uv;",
      "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
      "  vViewPos = mv.xyz;",
      "  vNormalV = normalize(normalMatrix * normal);",
      "  gl_Position = projectionMatrix * mv;",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uColor;",
      "uniform float uOpacity;",
      "varying vec2 vUv;",
      "varying vec3 vNormalV;",
      "varying vec3 vViewPos;",
      "void main() {",
      "  float along = pow(clamp(vUv.y, 0.0, 1.0), 1.4);",
      "  vec3 v = normalize(-vViewPos);",
      "  float facing = abs(dot(normalize(vNormalV), v));",
      "  float soft = pow(clamp(facing, 0.0, 1.0), 2.2);",
      "  gl_FragColor = vec4(uColor, along * soft * uOpacity);",
      "}",
    ].join("\n"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function Warehouse({ progressRef }: { progressRef: ProgressRef }) {
  const tex = useMemo(() => {
    const ribs = stripes(64, 8, (g) => {
      g.fillStyle = "#b9b6ae";
      g.fillRect(0, 0, 64, 8);
      g.fillStyle = "#8f8c85";
      g.fillRect(0, 0, 6, 8);
      g.fillStyle = "#d6d3cb";
      g.fillRect(6, 0, 3, 8);
      g.fillStyle = "#a9a69e";
      g.fillRect(30, 0, 3, 8);
    });
    const slats = stripes(8, 64, (g) => {
      g.fillStyle = "#8a8c88";
      g.fillRect(0, 0, 8, 64);
      g.fillStyle = "#5e605c";
      g.fillRect(0, 0, 8, 5);
      g.fillStyle = "#a3a5a0";
      g.fillRect(0, 5, 8, 3);
    });
    return { ribs, slats };
  }, []);

  const mats = useMemo(() => {
    const wallRibs = tex.ribs.clone();
    wallRibs.repeat.set(LENGTH / 0.9, 1);
    wallRibs.needsUpdate = true;
    const gableRibs = tex.ribs.clone();
    gableRibs.repeat.set(SPAN / 0.9, 1);
    gableRibs.needsUpdate = true;
    const roofRibs = tex.ribs.clone();
    roofRibs.repeat.set(1, LENGTH / 0.9);
    roofRibs.rotation = Math.PI / 2;
    roofRibs.needsUpdate = true;
    const doorSlats = tex.slats.clone();
    doorSlats.repeat.set(1, 11);
    doorSlats.needsUpdate = true;
    return {
      concrete: new THREE.MeshStandardMaterial({ color: "#a9a297", roughness: 0.95 }),
      apron: new THREE.MeshStandardMaterial({ color: "#7d766c", roughness: 0.92 }),
      steel: new THREE.MeshStandardMaterial({ color: "#5b5f63", roughness: 0.45, metalness: 0.75 }),
      primer: new THREE.MeshStandardMaterial({ color: "#8c3f2a", roughness: 0.6, metalness: 0.4 }),
      brace: new THREE.MeshStandardMaterial({ color: "#b4472c", roughness: 0.5, metalness: 0.45 }),
      // Kept fairly matt: a mirror-like sheet catches the low sun and blooms to white.
      roof: new THREE.MeshStandardMaterial({ color: "#8f908a", map: roofRibs, roughness: 0.6, metalness: 0.4 }),
      wall: new THREE.MeshStandardMaterial({ color: "#ffffff", map: wallRibs, roughness: 0.5, metalness: 0.35 }),
      gable: new THREE.MeshStandardMaterial({
        color: "#ffffff",
        map: gableRibs,
        roughness: 0.5,
        metalness: 0.35,
        side: THREE.DoubleSide,
      }),
      base: new THREE.MeshStandardMaterial({ color: "#3a3a38", roughness: 0.8 }),
      trim: new THREE.MeshStandardMaterial({ color: "#b5a180", roughness: 0.45, metalness: 0.5 }),
      door: new THREE.MeshStandardMaterial({ color: "#ffffff", map: doorSlats, roughness: 0.45, metalness: 0.55 }),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      crane: new THREE.MeshStandardMaterial({ color: "#c99a3a", roughness: 0.5, metalness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: "#2b2825", roughness: 0.7, metalness: 0.3 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#1d1b19", roughness: 0.9 }),
      cable: new THREE.MeshBasicMaterial({ color: "#1a1714" }),
      truck: new THREE.MeshStandardMaterial({ color: "#b9ab92", roughness: 0.5, metalness: 0.3 }),
      bed: new THREE.MeshStandardMaterial({ color: "#4a4540", roughness: 0.7, metalness: 0.4 }),
      // Night shift: lamps along the boom, an amber beacon, the cab and the yard lights.
      boomLamp: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      beacon: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      cab: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      pole: new THREE.MeshStandardMaterial({ color: "#3a332d", roughness: 0.7, metalness: 0.4 }),
      head: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      red: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      cone: softConeMaterial("#ffd9a0"),
    };
  }, [tex]);

  const geo = useMemo(() => {
    const unit = new THREE.BoxGeometry(1, 1, 1);
    // Gable infill: a triangle above the eave line, with UVs spread across the span so the
    // ribs line up with the wall below.
    const tri = new THREE.Shape();
    tri.moveTo(-HALF, 0);
    tri.lineTo(HALF, 0);
    tri.lineTo(0, RISE);
    tri.closePath();
    const gable = new THREE.ShapeGeometry(tri);
    const uv = gable.getAttribute("uv");
    const pos = gable.getAttribute("position");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + HALF) / SPAN, pos.getY(i) / RISE);
    uv.needsUpdate = true;
    return { unit, gable };
  }, []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => {
        if ("map" in m && m.map) m.map.dispose();
        m.dispose();
      });
      Object.values(tex).forEach((t) => t.dispose());
      Object.values(geo).forEach((g) => g.dispose());
    },
    [mats, geo, tex],
  );

  const frameRefs = useRef<(THREE.Group | null)[]>([]);
  const braceRef = useRef<THREE.Group>(null);
  const purlinRef = useRef<THREE.InstancedMesh>(null);
  const roofRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wallRefs = useRef<(THREE.Group | null)[]>([]);
  const doorRef = useRef<THREE.Mesh>(null);
  const footingRef = useRef<THREE.Group>(null);
  const boomRef = useRef<THREE.Group>(null);
  const flyRef = useRef<THREE.Group>(null);
  const cableRef = useRef<THREE.Mesh>(null);
  const hookRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const tipConeRef = useRef<THREE.Group>(null);
  const hookLightRef = useRef<THREE.PointLight>(null);

  // Purlins (roof, along x) and girts (walls, along x): fixed layout, revealed by scale.
  const purlins = useMemo(() => {
    const list: { pos: THREE.Vector3; rotX: number }[] = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5) / 5;
        list.push({
          pos: new THREE.Vector3(0, EAVE + RISE * t + 0.3, s * HALF * (1 - t)),
          rotX: s * PITCH,
        });
      }
      for (const y of [2.4, 4.6]) list.push({ pos: new THREE.Vector3(0, y, s * (HALF + 0.14)), rotX: 0 });
    }
    return list;
  }, []);

  // X-bracing in the two end bays: both long walls and both roof slopes.
  const braces = useMemo(() => {
    const list: { pos: THREE.Vector3; quat: THREE.Quaternion; len: number }[] = [];
    const add = (a: THREE.Vector3, b: THREE.Vector3) => {
      const dir = b.clone().sub(a);
      const len = dir.length();
      list.push({
        pos: a.clone().add(b).multiplyScalar(0.5),
        quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize()),
        len,
      });
    };
    for (const [x0, x1] of [
      [frameX(0), frameX(1)],
      [frameX(FRAMES - 2), frameX(FRAMES - 1)],
    ] as const) {
      for (const s of [-1, 1]) {
        const z = s * (HALF + 0.05);
        add(new THREE.Vector3(x0, 0.5, z), new THREE.Vector3(x1, EAVE, z));
        add(new THREE.Vector3(x1, 0.5, z), new THREE.Vector3(x0, EAVE, z));
        const eave = s * (HALF - 0.2);
        add(new THREE.Vector3(x0, EAVE + 0.45, eave), new THREE.Vector3(x1, RIDGE + 0.4, 0));
        add(new THREE.Vector3(x1, EAVE + 0.45, eave), new THREE.Vector3(x0, RIDGE + 0.4, 0));
      }
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastPurlin = useRef(-1);
  const tipWorld = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const p = progressRef.current.value;
    const dusk = duskValue(p);
    const t = clock.elapsedTime;

    const footing = footingRef.current;
    if (footing) footing.scale.y = Math.max(easeOutCubic(range(p, PHASE.footing[0], PHASE.footing[1]) * 0.85 + 0.15), 0.0001);

    // Portal frames: each is lifted in from above, swings a little and settles.
    let active = -1;
    let activeLift = 0;
    for (let k = 0; k < FRAMES; k++) {
      const g = frameRefs.current[k];
      if (!g) continue;
      const ft = framePhase(p, k);
      g.visible = ft > 0.001;
      const lift = 1 - easeOutCubic(ft);
      g.position.y = lift * LIFT;
      g.rotation.x = Math.sin(t * 1.3 + k) * 0.05 * lift;
      if (ft > 0.001 && ft < 0.999) {
        active = k;
        activeLift = lift;
      }
    }

    const br = easeOutCubic(range(p, PHASE.bracing[0], PHASE.bracing[1]));
    const brace = braceRef.current;
    if (brace) {
      brace.visible = br > 0.001;
      brace.scale.setScalar(Math.max(br, 0.0001));
    }

    const pr = easeInOutCubic(range(p, PHASE.purlins[0], PHASE.purlins[1]));
    const purlinMesh = purlinRef.current;
    if (purlinMesh && Math.abs(pr - lastPurlin.current) > 1e-4) {
      lastPurlin.current = pr;
      purlinMesh.visible = pr > 0.001;
      purlins.forEach((pl, i) => {
        const stagger = clamp01(pr * 1.6 - (i % 7) * 0.08);
        dummy.position.set(-LENGTH / 2 + (LENGTH * stagger) / 2, pl.pos.y, pl.pos.z);
        dummy.rotation.set(pl.rotX, 0, 0);
        dummy.scale.set(Math.max(LENGTH * stagger, 0.0001), 0.18, 0.14);
        dummy.updateMatrix();
        purlinMesh.setMatrixAt(i, dummy.matrix);
      });
      purlinMesh.instanceMatrix.needsUpdate = true;
    }

    // Roof sheets run along the ridge from the back gable to the front one.
    const rf = easeInOutCubic(range(p, PHASE.roof[0], PHASE.roof[1]));
    roofRefs.current.forEach((m) => {
      if (!m) return;
      m.visible = rf > 0.001;
      m.scale.x = Math.max(rf * (LENGTH + 0.8), 0.0001);
      m.position.x = -(LENGTH + 0.8) / 2 + (rf * (LENGTH + 0.8)) / 2;
    });

    // Wall cladding rises panel row by panel row.
    const wl = easeInOutCubic(range(p, PHASE.walls[0], PHASE.walls[1]));
    wallRefs.current.forEach((g) => {
      if (!g) return;
      g.visible = wl > 0.001;
      g.scale.y = Math.max(wl, 0.0001);
    });

    // The roll-up door comes down to its half-open working height once the walls are closed.
    const door = doorRef.current;
    if (door) {
      const d = easeInOutCubic(range(p, PHASE.door[0], PHASE.door[1]));
      door.visible = d > 0.001;
      const h = Math.max((DOOR_H - DOOR_OPEN) * d, 0.0001);
      door.scale.y = h;
      door.position.y = DOOR_H - h / 2;
    }

    // Interior and wall-pack lights come up with dusk, once the shell is closed.
    const on = range(dusk, 0.15, 0.7) * range(wl, 0.6, 1);
    mats.glow.color.setRGB(0.72 * on, 0.4 * on, 0.16 * on);
    mats.lamp.color.setRGB(1.5 * on, 1.25 * on, 0.9 * on);
    if (lightRef.current) lightRef.current.intensity = 22 * on;

    // Night shift: crane, beacon and yard lights come on with dusk, whatever stage the shell is at.
    const night = range(dusk, 0.12, 0.6);
    const shimmer = 0.94 + 0.06 * Math.sin(t * 3.1);
    mats.boomLamp.color.setRGB(2.4 * night * shimmer, 1.8 * night * shimmer, 1.0 * night * shimmer);
    mats.cab.color.setRGB(2.2 * night, 1.6 * night, 0.8 * night);
    mats.head.color.setRGB(3.4 * night, 2.9 * night, 2.1 * night);
    const spin = Math.max(Math.sin(t * 5.2), 0);
    const amber = (0.15 + 3.2 * spin * spin) * (0.3 + 0.7 * night);
    mats.beacon.color.setRGB(amber, amber * 0.55, amber * 0.05);
    const blink = Math.pow(Math.max(Math.sin(t * 1.7), 0), 12);
    const red = (0.1 + 3 * blink) * (0.3 + 0.7 * night);
    mats.red.color.setRGB(red, red * 0.08, red * 0.05);
    const coneU = mats.cone.uniforms["uOpacity"];
    if (coneU) coneU.value = 0.3 * night;
    if (hookLightRef.current) hookLightRef.current.intensity = 10 * night;

    // Mobile crane: the boom tracks the frame being lifted, then swings clear and parks.
    const boom = boomRef.current;
    if (boom) {
      if (active >= 0) {
        target.set(frameX(active), 0, 0);
      } else {
        // Before the first lift and after the last one the boom faces the back frame.
        target.set(frameX(0), 0, 0);
      }
      const dx = target.x - BOOM_PIVOT.x;
      const dz = target.z - BOOM_PIVOT.z;
      const horiz = Math.hypot(dx, dz);
      const rise = TIP_Y - BOOM_PIVOT.y;
      const workYaw = Math.atan2(-dz, dx);
      const workLen = Math.hypot(horiz, rise);
      const workPitch = Math.atan2(rise, horiz);
      // Boom rests low and retracted until the first lift, works, then swings back and parks.
      const raise = easeInOutCubic(range(p, 0, PHASE.frames[0] + 0.02));
      const stow = easeInOutCubic(range(p, PHASE.crane[0], PHASE.crane[1]));
      let dYaw = PARK_YAW - workYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const yaw = workYaw + dYaw * stow;
      const working = 0.16 + (workPitch - 0.16) * raise;
      const pitch = working + (PARK_PITCH - working) * stow;
      const workingLen = FLY_LEN - 1 + (workLen - FLY_LEN + 1) * raise;
      const len = workingLen + (PARK_LEN - workingLen) * stow;
      boom.rotation.set(0, yaw, pitch);
      if (flyRef.current) flyRef.current.position.x = len - FLY_LEN;

      // Hook line hangs straight down from the boom head.
      tipWorld.set(Math.cos(pitch) * len, Math.sin(pitch) * len, 0);
      tipWorld.applyAxisAngle(UP, yaw).add(BOOM_PIVOT);
      const hookY = active >= 0 ? RIDGE + activeLift * LIFT + 0.4 : tipWorld.y - 2.4;
      const cableLen = Math.max(tipWorld.y - hookY, 0.2);
      const cable = cableRef.current;
      if (cable) {
        cable.position.set(tipWorld.x, hookY + cableLen / 2, tipWorld.z);
        cable.scale.set(1, cableLen, 1);
      }
      const hook = hookRef.current;
      if (hook) hook.position.set(tipWorld.x, hookY, tipWorld.z);
      // Work light under the boom head, aimed down at the lift.
      const cone = tipConeRef.current;
      if (cone) cone.position.set(tipWorld.x, tipWorld.y - 0.3, tipWorld.z);
      if (hookLightRef.current) hookLightRef.current.position.set(tipWorld.x, Math.max(hookY - 1, 1.5), tipWorld.z);
    }
  });

  const { unit } = geo;

  return (
    <group position={WAREHOUSE_POS} rotation={[0, WAREHOUSE_RY, 0]}>
      {/* yard: hard-standing all round, concrete apron in front of the door */}
      <mesh position={[0.5, 0.012, -1]} receiveShadow>
        <boxGeometry args={[LENGTH + 17, 0.024, SPAN + 6]} />
        <meshStandardMaterial color="#5e564e" roughness={0.98} />
      </mesh>
      <mesh geometry={unit} material={mats.apron} position={[GABLE_X + 4.6, 0.05, 0]} scale={[8.4, 0.1, SPAN - 1]} receiveShadow />
      <group ref={footingRef}>
        <mesh geometry={unit} material={mats.concrete} position={[0, 0.12, 0]} scale={[LENGTH + 1, 0.24, SPAN + 1]} receiveShadow />
      </group>

      {/* portal frames */}
      {Array.from({ length: FRAMES }, (_, k) => {
        const end = k === 0 || k === FRAMES - 1;
        const m = end ? mats.steel : mats.primer;
        return (
          <group key={k} position={[frameX(k), 0, 0]}>
            <group ref={(el) => void (frameRefs.current[k] = el)}>
              {/* obstruction light on the end frames' apex */}
              {end && <mesh geometry={unit} material={mats.red} position={[0, RIDGE + 0.72, 0]} scale={[0.18, 0.18, 0.18]} />}
              {[-1, 1].map((s) => (
                <group key={s}>
                  {/* column: web and two flanges, so it reads as an I-section */}
                  <mesh geometry={unit} material={m} position={[0, EAVE / 2 + 0.24, s * HALF]} scale={[MEMBER * 0.35, EAVE, MEMBER * 1.5]} castShadow />
                  <mesh geometry={unit} material={m} position={[0, EAVE / 2 + 0.24, s * (HALF - MEMBER * 0.7)]} scale={[MEMBER * 1.4, EAVE, 0.08]} />
                  <mesh geometry={unit} material={m} position={[0, EAVE / 2 + 0.24, s * (HALF + MEMBER * 0.7)]} scale={[MEMBER * 1.4, EAVE, 0.08]} />
                  {/* rafter */}
                  <mesh
                    geometry={unit}
                    material={m}
                    position={[0, EAVE + RISE / 2 + 0.24, (s * HALF) / 2]}
                    rotation={[s * PITCH, 0, 0]}
                    scale={[MEMBER * 1.1, MEMBER * 1.6, RAFTER_LEN + 0.3]}
                    castShadow
                  />
                  {/* haunch */}
                  <mesh geometry={unit} material={mats.steel} position={[0, EAVE + 0.05, s * (HALF - 0.6)]} rotation={[s * 0.75, 0, 0]} scale={[MEMBER * 0.8, 0.26, 1.4]} />
                </group>
              ))}
            </group>
          </group>
        );
      })}

      {/* X-bracing in the end bays */}
      <group ref={braceRef} visible={false}>
        {braces.map((b, i) => (
          <mesh key={i} geometry={unit} material={mats.brace} position={b.pos} quaternion={b.quat} scale={[b.len, 0.07, 0.07]} />
        ))}
      </group>

      {/* purlins and girts */}
      <instancedMesh ref={purlinRef} args={[unit, mats.steel, purlins.length]} frustumCulled={false} visible={false} castShadow />

      {/* roof sheets, one per slope; scaled along x as they go on */}
      {[-1, 1].map((s, i) => (
        <mesh
          key={s}
          ref={(el) => void (roofRefs.current[i] = el)}
          geometry={unit}
          material={mats.roof}
          position={[0, EAVE + RISE / 2 + 0.56, (s * (HALF + 0.4)) / 2]}
          rotation={[s * PITCH, 0, 0]}
          scale={[0.0001, 0.07, RAFTER_LEN + 0.9]}
          visible={false}
          castShadow
          receiveShadow
        />
      ))}

      {/* wall cladding: long walls and gable ends, plinth band, door opening */}
      <group ref={(el) => void (wallRefs.current[0] = el)} visible={false}>
        {/* ridge cap in brand sand */}
        <mesh geometry={unit} material={mats.trim} position={[0, RIDGE + 0.66, 0]} scale={[LENGTH + 0.9, 0.14, 0.8]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh geometry={unit} material={mats.base} position={[0, 0.7, s * (HALF + 0.22)]} scale={[LENGTH + 0.4, 1.2, 0.08]} />
            <mesh geometry={unit} material={mats.wall} position={[0, EAVE / 2 + 0.75, s * (HALF + 0.22)]} scale={[LENGTH + 0.4, EAVE - 1.3, 0.06]} castShadow receiveShadow />
            <mesh geometry={unit} material={mats.trim} position={[0, EAVE + 0.46, s * (HALF + 0.26)]} scale={[LENGTH + 0.6, 0.2, 0.08]} />
            {/* clerestory strip under the eave */}
            <mesh geometry={unit} material={mats.glow} position={[0, EAVE - 0.2, s * (HALF + 0.27)]} scale={[LENGTH - 2, 0.34, 0.02]} />
          </group>
        ))}
        {/* back gable: solid */}
        <group position={[-(GABLE_X + 0.22), 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh geometry={unit} material={mats.base} position={[0, 0.7, 0]} scale={[SPAN + 0.4, 1.2, 0.08]} />
          <mesh geometry={unit} material={mats.wall} position={[0, EAVE / 2 + 0.75, 0]} scale={[SPAN + 0.4, EAVE - 1.3, 0.06]} castShadow />
          <mesh geometry={geo.gable} material={mats.gable} position={[0, EAVE + 0.24, 0]} />
        </group>
        {/* front gable, facing the camera: cladding framed round the big door opening */}
        <group position={[GABLE_X + 0.22, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          {[-1, 1].map((s) => {
            const w = (SPAN + 0.4 - DOOR_W) / 2;
            const x = s * (DOOR_W / 2 + w / 2);
            return (
              <group key={s}>
                <mesh geometry={unit} material={mats.base} position={[x, 0.7, 0]} scale={[w, 1.2, 0.08]} />
                <mesh geometry={unit} material={mats.wall} position={[x, EAVE / 2 + 0.75, 0]} scale={[w, EAVE - 1.3, 0.06]} castShadow />
              </group>
            );
          })}
          {/* header above the door */}
          <mesh geometry={unit} material={mats.wall} position={[0, (DOOR_H + EAVE + 0.1) / 2 + 0.1, 0]} scale={[DOOR_W, EAVE + 0.1 - DOOR_H - 0.2, 0.06]} />
          <mesh geometry={geo.gable} material={mats.gable} position={[0, EAVE + 0.24, 0]} />
          {/* door frame in brand sand */}
          <mesh geometry={unit} material={mats.trim} position={[0, DOOR_H + 0.12, 0.06]} scale={[DOOR_W + 0.5, 0.24, 0.12]} />
          {[-1, 1].map((s) => (
            <mesh key={`j${s}`} geometry={unit} material={mats.trim} position={[s * (DOOR_W / 2 + 0.13), DOOR_H / 2, 0.06]} scale={[0.24, DOOR_H, 0.12]} />
          ))}
          {/* warm interior seen under the half-open door */}
          <mesh geometry={unit} material={mats.glow} position={[0, DOOR_H / 2, -0.6]} scale={[DOOR_W, DOOR_H, 0.02]} />
          {/* personnel door and wall packs */}
          <mesh geometry={unit} material={mats.dark} position={[-(DOOR_W / 2 + 1.6), 1.1, 0.05]} scale={[1, 2.2, 0.05]} />
          {[-1, 1].map((s) => (
            <mesh key={`w${s}`} geometry={unit} material={mats.lamp} position={[s * (DOOR_W / 2 + 0.9), DOOR_H + 0.3, 0.12]} scale={[0.42, 0.18, 0.14]} />
          ))}
        </group>
      </group>
      {/* roll-up door: comes down to half open once the cladding is on */}
      <group position={[GABLE_X + 0.3, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh ref={doorRef} geometry={unit} material={mats.door} position={[0, DOOR_H, 0]} scale={[DOOR_W, 0.0001, 0.06]} visible={false} />
      </group>
      <pointLight ref={lightRef} position={[GABLE_X + 2.5, 2, 0]} color="#ffb877" intensity={0} distance={18} decay={2} />

      {/* flatbed with the next load of steel, backed up on the apron beside the door */}
      <group position={[GABLE_X + 4.9, 0, HALF - 0.5]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={unit} material={mats.bed} position={[-0.6, 1.05, 0]} scale={[6.4, 0.24, 2.3]} castShadow />
        <mesh geometry={unit} material={mats.truck} position={[3.4, 1.55, 0]} scale={[1.9, 2.1, 2.3]} castShadow />
        <mesh geometry={unit} material={mats.dark} position={[4.36, 1.95, 0]} scale={[0.04, 0.8, 1.9]} />
        {[-3, -1.8, 3.2].map((x) =>
          [-1, 1].map((s) => (
            <mesh key={`t${x}${s}`} position={[x, 0.48, s * 1.05]} rotation={[Math.PI / 2, 0, 0]} material={mats.tyre}>
              <cylinderGeometry args={[0.48, 0.48, 0.32, 14]} />
            </mesh>
          )),
        )}
        {/* I-beams strapped on the bed */}
        {[-0.7, 0, 0.7].map((z) => (
          <mesh key={`b${z}`} geometry={unit} material={mats.primer} position={[-0.7, 1.38, z]} scale={[6, 0.42, 0.3]} castShadow />
        ))}
        {[-0.35, 0.35].map((z) => (
          <mesh key={`c${z}`} geometry={unit} material={mats.primer} position={[-0.7, 1.8, z]} scale={[6, 0.42, 0.3]} castShadow />
        ))}
      </group>

      {/* yard light mast at the front corner, away from the door, aimed back at it */}
      <group position={[GABLE_X + 1.5, 0, HALF + 1.6]} rotation={[0, MAST_AIM, 0]}>
        <mesh geometry={unit} material={mats.pole} position={[0, 3.6, 0]} scale={[0.14, 7.2, 0.14]} castShadow />
        <mesh geometry={unit} material={mats.head} position={[0, 7.3, 0.12]} scale={[0.9, 0.3, 0.2]} />
        <group position={[0, 7.2, 0]} rotation={[Math.PI - 0.62, 0, 0]}>
          <mesh material={mats.cone} position={[0, 4.8, 0]}>
            <cylinderGeometry args={[0.18, 3.2, 9.6, 24, 1, true]} />
          </mesh>
        </group>
      </group>

      {/* mobile crane */}
      <group position={CRANE_BASE.toArray()}>
        <mesh geometry={unit} material={mats.crane} position={[0, 0.95, 0]} scale={[7, 1.15, 2.5]} castShadow />
        <mesh geometry={unit} material={mats.dark} position={[2.8, 2.0, 0.65]} scale={[1.3, 1.15, 1]} castShadow />
        <mesh geometry={unit} material={mats.cab} position={[3.47, 2.1, 0.65]} scale={[0.02, 0.62, 0.82]} />
        <mesh position={[2.8, 2.72, 0.65]} material={mats.beacon}>
          <sphereGeometry args={[0.17, 10, 8]} />
        </mesh>
        <mesh position={[-3.1, 1.7, 0]} material={mats.beacon}>
          <sphereGeometry args={[0.13, 10, 8]} />
        </mesh>
        {[-2.5, -0.9, 0.9, 2.5].map((x) =>
          [-1.15, 1.15].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.45, z]} rotation={[Math.PI / 2, 0, 0]} material={mats.tyre}>
              <cylinderGeometry args={[0.45, 0.45, 0.36, 14]} />
            </mesh>
          )),
        )}
        {/* outriggers */}
        {[-1, 1].map((s) =>
          [-2.8, 2.8].map((x) => (
            <mesh key={`o${s}${x}`} geometry={unit} material={mats.crane} position={[x, 0.35, s * 2.2]} scale={[0.32, 0.7, 1.9]} />
          )),
        )}
        <mesh geometry={unit} material={mats.crane} position={[0, 1.85, 0]} scale={[1.9, 0.6, 1.9]} castShadow />
      </group>
      <group ref={boomRef} position={BOOM_PIVOT.toArray()}>
        {/* telescopic boom: the base section, and the fly section that runs out of it */}
        <mesh geometry={unit} material={mats.crane} position={[BOOM_BASE_LEN / 2, 0, 0]} scale={[BOOM_BASE_LEN, 0.5, 0.44]} castShadow />
        {Array.from({ length: 5 }, (_, i) => 1.2 + i * 2.4).map((x) => (
          <mesh key={`bl${x}`} geometry={unit} material={mats.boomLamp} position={[x, 0.3, 0]} scale={[0.15, 0.1, 0.15]} />
        ))}
        <group ref={flyRef}>
          <mesh geometry={unit} material={mats.crane} position={[FLY_LEN / 2, 0, 0]} scale={[FLY_LEN, 0.32, 0.28]} castShadow />
          <mesh geometry={unit} material={mats.dark} position={[FLY_LEN, 0, 0]} scale={[0.6, 0.6, 0.6]} />
          {Array.from({ length: 6 }, (_, i) => FLY_LEN - 0.6 - i * 2.2).map((x) => (
            <mesh key={`fl${x}`} geometry={unit} material={mats.boomLamp} position={[x, 0.21, 0]} scale={[0.15, 0.1, 0.15]} />
          ))}
          <mesh geometry={unit} material={mats.red} position={[FLY_LEN + 0.1, 0.38, 0]} scale={[0.2, 0.2, 0.2]} />
        </group>
      </group>
      <group ref={tipConeRef}>
        <mesh material={mats.cone} position={[0, -4.5, 0]}>
          <cylinderGeometry args={[0.12, 2.6, 9, 24, 1, true]} />
        </mesh>
      </group>
      <pointLight ref={hookLightRef} color="#ffd2a0" intensity={0} distance={14} decay={2} />
      <mesh ref={cableRef} material={mats.cable}>
        <cylinderGeometry args={[0.035, 0.035, 1, 4]} />
      </mesh>
      <mesh ref={hookRef} geometry={unit} material={mats.dark} scale={[0.38, 0.55, 0.38]} />
    </group>
  );
}
