/**
 * A steel warehouse (nave industrial) going up beside the tower, driven by the same
 * scroll as the building: footing → portal frames lifted in one by one by a mobile
 * crane → purlins and girts → roof and wall cladding → lit at dusk.
 * Standard materials only (no custom shaders), so nothing here can produce NaN pixels.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { clamp01, duskValue, easeInOutCubic, easeOutCubic, range } from "./buildTimeline";

type ProgressRef = { current: { value: number } };

/**
 * Where the warehouse stands: far behind and left of the tower. The camera orbit carries it from
 * behind the headline (start) to just beside the tower (end), when it is finished and lit.
 * Turned so its long side and door face the camera and the mobile crane works from behind it.
 */
export const WAREHOUSE_POS: [number, number, number] = [-4.5, 0, -15.5];
const WAREHOUSE_RY = -0.77;
/** Real naves are big: the model is drawn in metres and scaled up as a whole. */
const WAREHOUSE_SCALE = 1;

const LENGTH = 12; // along local x
const SPAN = 9; // along local z
const EAVE = 5.2;
const RIDGE = 6.5;
const FRAMES = 7;
const BAY = LENGTH / (FRAMES - 1);
const MEMBER = 0.28;
const DOOR_X = 2;
const MAN_DOOR_X = -3.6;
const HALF = SPAN / 2;
const RISE = RIDGE - EAVE;
const RAFTER_LEN = Math.hypot(HALF, RISE);
const PITCH = Math.atan2(RISE, HALF);

/** Scroll windows (fractions of the hero's pinned scroll). */
const PHASE = {
  footing: [0, 0.06],
  frames: [0.04, 0.5],
  purlins: [0.4, 0.6],
  roof: [0.52, 0.78],
  walls: [0.6, 0.86],
  crane: [0.52, 0.66], // boom lowers once the last frame is in
} as const;

const framePhase = (p: number, k: number) => {
  const [a, b] = PHASE.frames;
  const slot = (b - a) / FRAMES;
  return clamp01((p - (a + k * slot)) / (slot * 0.95));
};

const frameX = (k: number) => -LENGTH / 2 + k * BAY;

/* Mobile crane behind the warehouse (local coordinates). */
const CRANE_BASE = new THREE.Vector3(1.5, 0, -HALF - 5.2);
const BOOM_PIVOT = new THREE.Vector3(CRANE_BASE.x, 2.1, CRANE_BASE.z);
const BOOM_LEN = 16;
const LIFT = 4;
const UP = new THREE.Vector3(0, 1, 0);

export function Warehouse({ progressRef }: { progressRef: ProgressRef }) {
  const mats = useMemo(
    () => ({
      concrete: new THREE.MeshStandardMaterial({ color: "#a9a297", roughness: 0.95 }),
      steel: new THREE.MeshStandardMaterial({ color: "#5b5f63", roughness: 0.45, metalness: 0.75 }),
      primer: new THREE.MeshStandardMaterial({ color: "#8c3f2a", roughness: 0.6, metalness: 0.4 }),
      roof: new THREE.MeshStandardMaterial({
        color: "#9a9b95",
        roughness: 0.35,
        metalness: 0.8,
        side: THREE.DoubleSide,
      }),
      wall: new THREE.MeshStandardMaterial({ color: "#a8a59d", roughness: 0.5, metalness: 0.45, side: THREE.DoubleSide }),
      rib: new THREE.MeshStandardMaterial({ color: "#8e8b84", roughness: 0.45, metalness: 0.55 }),
      base: new THREE.MeshStandardMaterial({ color: "#3a3a38", roughness: 0.8 }),
      trim: new THREE.MeshStandardMaterial({ color: "#b5a180", roughness: 0.45, metalness: 0.5 }),
      door: new THREE.MeshStandardMaterial({ color: "#6f716c", roughness: 0.5, metalness: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      crane: new THREE.MeshStandardMaterial({ color: "#a98b62", roughness: 0.55, metalness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: "#2b2825", roughness: 0.7, metalness: 0.3 }),
      cable: new THREE.MeshBasicMaterial({ color: "#1a1714" }),
      // Night shift: lamps along the boom, an amber beacon, the cab and the yard lights.
      boomLamp: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      beacon: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      cab: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      pole: new THREE.MeshStandardMaterial({ color: "#3a332d", roughness: 0.7, metalness: 0.4 }),
      head: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      red: new THREE.MeshBasicMaterial({ color: new THREE.Color("#000000"), toneMapped: false }),
      // Soft light cones (same recipe as the tower's floodlights; every pow() base is clamped,
      // because a NaN pixel turns into a black frame once the bloom spreads it).
      cone: new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color("#ffd9a0") }, uOpacity: { value: 0 } },
        vertexShader: [
          "varying vec2 vUv;",
          "void main() {",
          "  vUv = uv;",
          "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
          "}",
        ].join("\n"),
        fragmentShader: [
          "uniform vec3 uColor;",
          "uniform float uOpacity;",
          "varying vec2 vUv;",
          "void main() {",
          "  float gradient = pow(clamp(vUv.y, 0.0, 1.0), 1.6);",
          "  float edge = pow(max(1.0 - abs(vUv.x * 2.0 - 1.0), 0.0), 1.5);",
          "  gl_FragColor = vec4(uColor, gradient * edge * uOpacity);",
          "}",
        ].join("\n"),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    }),
    [],
  );
  const geo = useMemo(() => {
    const unit = new THREE.BoxGeometry(1, 1, 1);
    // Gable infill: a triangle above the eave line, in local x = const plane.
    const tri = new THREE.Shape();
    tri.moveTo(-HALF, 0);
    tri.lineTo(HALF, 0);
    tri.lineTo(0, RISE);
    tri.closePath();
    const gable = new THREE.ShapeGeometry(tri);
    return { unit, gable };
  }, []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(geo).forEach((g) => g.dispose());
    },
    [mats, geo],
  );

  const frameRefs = useRef<(THREE.Group | null)[]>([]);
  const purlinRef = useRef<THREE.InstancedMesh>(null);
  const roofRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wallRefs = useRef<(THREE.Group | null)[]>([]);
  const footingRef = useRef<THREE.Group>(null);
  const boomRef = useRef<THREE.Group>(null);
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
          pos: new THREE.Vector3(0, EAVE + RISE * t + 0.22, s * HALF * (1 - t)),
          rotX: s * PITCH,
        });
      }
      for (const y of [2.2, 4.4]) list.push({ pos: new THREE.Vector3(0, y, s * (HALF + 0.12)), rotX: 0 });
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

    const footing = footingRef.current;
    if (footing) footing.scale.y = Math.max(easeOutCubic(range(p, PHASE.footing[0], PHASE.footing[1]) * 0.85 + 0.15), 0.0001);

    // Portal frames: each is lifted in from above, swings a little and settles.
    let active = -1;
    let activeLift = 0;
    for (let k = 0; k < FRAMES; k++) {
      const g = frameRefs.current[k];
      if (!g) continue;
      const t = framePhase(p, k);
      g.visible = t > 0.001;
      const lift = 1 - easeOutCubic(t);
      g.position.y = lift * LIFT;
      g.rotation.x = Math.sin(clock.elapsedTime * 1.3 + k) * 0.05 * lift;
      if (t > 0.001 && t < 0.999) {
        active = k;
        activeLift = lift;
      }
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
        dummy.scale.set(Math.max(LENGTH * stagger, 0.0001), 0.16, 0.12);
        dummy.updateMatrix();
        purlinMesh.setMatrixAt(i, dummy.matrix);
      });
      purlinMesh.instanceMatrix.needsUpdate = true;
    }

    // Roof sheets run along the ridge from one gable to the other.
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

    // Interior and wall-pack lights come up with dusk, once the shell is closed.
    const on = range(dusk, 0.15, 0.7) * range(wl, 0.6, 1);
    mats.glow.color.setRGB(1.25 * on, 0.82 * on, 0.45 * on);
    mats.lamp.color.setRGB(1.6 * on, 1.35 * on, 1.0 * on);
    if (lightRef.current) lightRef.current.intensity = 16 * on;

    // Night shift: crane, beacon and yard lights come on with dusk, whatever stage the shell is at.
    const night = range(dusk, 0.12, 0.6);
    const t = clock.elapsedTime;
    const shimmer = 0.94 + 0.06 * Math.sin(t * 3.1);
    mats.boomLamp.color.setRGB(2.4 * night * shimmer, 1.8 * night * shimmer, 1.0 * night * shimmer);
    mats.cab.color.setRGB(2.2 * night, 1.6 * night, 0.8 * night);
    mats.head.color.setRGB(4.2 * night, 3.6 * night, 2.6 * night);
    const spin = Math.max(Math.sin(t * 5.2), 0);
    const amber = (0.15 + 3.2 * spin * spin) * (0.3 + 0.7 * night);
    mats.beacon.color.setRGB(amber, amber * 0.55, amber * 0.05);
    const blink = Math.pow(Math.max(Math.sin(t * 1.7), 0), 12);
    const red = (0.1 + 3 * blink) * (0.3 + 0.7 * night);
    mats.red.color.setRGB(red, red * 0.08, red * 0.05);
    const coneU = mats.cone.uniforms["uOpacity"];
    if (coneU) coneU.value = 0.22 * night;
    if (hookLightRef.current) hookLightRef.current.intensity = 10 * night;

    // Mobile crane: the boom tracks the frame being lifted, then stows.
    const boom = boomRef.current;
    if (boom) {
      if (active >= 0) {
        target.set(frameX(active), RIDGE + activeLift * LIFT + 1.4, 0);
      } else {
        const k = framePhase(p, FRAMES - 1) >= 0.999 ? FRAMES - 1 : 0;
        target.set(frameX(k), RIDGE + 1.4, 0);
      }
      const stow = range(p, PHASE.crane[0], PHASE.crane[1]);
      const dx = target.x - BOOM_PIVOT.x;
      const dz = target.z - BOOM_PIVOT.z;
      const horiz = Math.min(Math.hypot(dx, dz), BOOM_LEN * 0.95);
      const yaw = Math.atan2(-dz, dx);
      const workPitch = Math.acos(horiz / BOOM_LEN);
      // Boom rests low on the carrier until the first lift, works, then stows upright.
      const raise = easeInOutCubic(range(p, 0, PHASE.frames[0] + 0.02));
      const working = 0.12 + (workPitch - 0.12) * raise;
      // Job done: the boom parks at a steady angle, so its night lamps still draw it against the sky.
      const pitch = working + (1.0 - working) * easeInOutCubic(stow);
      boom.rotation.set(0, yaw, pitch);

      // Hook line hangs straight down from the boom tip.
      tipWorld.set(Math.cos(pitch) * BOOM_LEN, Math.sin(pitch) * BOOM_LEN, 0);
      tipWorld.applyAxisAngle(UP, yaw).add(BOOM_PIVOT);
      const hookY = active >= 0 ? RIDGE + activeLift * LIFT + 0.4 : tipWorld.y - 2.2;
      const len = Math.max(tipWorld.y - hookY, 0.2);
      const cable = cableRef.current;
      if (cable) {
        cable.position.set(tipWorld.x, hookY + len / 2, tipWorld.z);
        cable.scale.set(1, len, 1);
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
    <group position={WAREHOUSE_POS} rotation={[0, WAREHOUSE_RY, 0]} scale={WAREHOUSE_SCALE}>
      {/* yard and slab on grade */}
      <mesh position={[0, 0.015, 1.5]} receiveShadow>
        <boxGeometry args={[LENGTH + 9, 0.03, SPAN + 12]} />
        <meshStandardMaterial color="#5e564e" roughness={0.98} />
      </mesh>
      <group ref={footingRef}>
        <mesh geometry={unit} material={mats.concrete} position={[0, 0.12, 0]} scale={[LENGTH + 1, 0.24, SPAN + 1]} receiveShadow />
      </group>

      {/* portal frames */}
      {Array.from({ length: FRAMES }, (_, k) => (
        <group key={k} position={[frameX(k), 0, 0]}>
          <group ref={(el) => void (frameRefs.current[k] = el)}>
            {/* obstruction light on the end frames' apex */}
            {(k === 0 || k === FRAMES - 1) && (
              <mesh geometry={unit} material={mats.red} position={[0, RIDGE + 0.62, 0]} scale={[0.16, 0.16, 0.16]} />
            )}
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh
                  geometry={unit}
                  material={k === 0 || k === FRAMES - 1 ? mats.steel : mats.primer}
                  position={[0, EAVE / 2 + 0.24, s * HALF]}
                  scale={[MEMBER, EAVE, MEMBER * 1.4]}
                  castShadow
                />
                <mesh
                  geometry={unit}
                  material={k === 0 || k === FRAMES - 1 ? mats.steel : mats.primer}
                  position={[0, EAVE + RISE / 2 + 0.24, (s * HALF) / 2]}
                  rotation={[s * PITCH, 0, 0]}
                  scale={[MEMBER, MEMBER * 1.5, RAFTER_LEN + 0.3]}
                  castShadow
                />
                {/* haunch */}
                <mesh
                  geometry={unit}
                  material={mats.steel}
                  position={[0, EAVE + 0.05, s * (HALF - 0.55)]}
                  rotation={[s * 0.75, 0, 0]}
                  scale={[MEMBER * 0.8, 0.22, 1.3]}
                />
              </group>
            ))}
          </group>
        </group>
      ))}

      {/* purlins and girts */}
      <instancedMesh
        ref={purlinRef}
        args={[unit, mats.steel, purlins.length]}
        frustumCulled={false}
        visible={false}
        castShadow
      />

      {/* roof sheets, one per slope; scaled along x as they go on */}
      {[-1, 1].map((s, i) => (
        <mesh
          key={s}
          ref={(el) => void (roofRefs.current[i] = el)}
          geometry={unit}
          material={mats.roof}
          position={[0, EAVE + RISE / 2 + 0.48, (s * (HALF + 0.35)) / 2]}
          rotation={[s * PITCH, 0, 0]}
          scale={[0.0001, 0.06, RAFTER_LEN + 0.8]}
          visible={false}
          castShadow
          receiveShadow
        />
      ))}

      {/* wall cladding: long walls and gable ends, plinth band, roll-up door */}
      <group ref={(el) => void (wallRefs.current[0] = el)} visible={false}>
        {/* ridge cap in brand sand */}
        <mesh geometry={unit} material={mats.trim} position={[0, RIDGE + 0.56, 0]} scale={[LENGTH + 0.8, 0.12, 0.7]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh geometry={unit} material={mats.base} position={[0, 0.7, s * (HALF + 0.2)]} scale={[LENGTH + 0.4, 1.2, 0.08]} />
            <mesh geometry={unit} material={mats.wall} position={[0, EAVE / 2 + 0.75, s * (HALF + 0.2)]} scale={[LENGTH + 0.4, EAVE - 1.3, 0.06]} castShadow receiveShadow />
            <mesh geometry={unit} material={mats.trim} position={[0, EAVE + 0.42, s * (HALF + 0.24)]} scale={[LENGTH + 0.6, 0.18, 0.08]} />
          </group>
        ))}
        {[-1, 1].map((s) => (
          <group key={`g${s}`} position={[s * (LENGTH / 2 + 0.2), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh geometry={unit} material={mats.base} position={[0, 0.7, 0]} scale={[SPAN + 0.4, 1.2, 0.08]} />
            <mesh geometry={unit} material={mats.wall} position={[0, EAVE / 2 + 0.75, 0]} scale={[SPAN + 0.4, EAVE - 1.3, 0.06]} castShadow />
            <mesh geometry={geo.gable} material={mats.wall} position={[0, EAVE + 0.24, 0]} />
          </group>
        ))}
        {/* roll-up door on the side facing the camera, half open, light spilling out */}
        <group position={[DOOR_X, 0, HALF + 0.26]}>
          <mesh geometry={unit} material={mats.glow} position={[0, 1.25, -0.02]} scale={[3.4, 2.2, 0.02]} />
          <mesh geometry={unit} material={mats.door} position={[0, 3.2, 0]} scale={[3.4, 1.8, 0.06]} />
          <mesh geometry={unit} material={mats.trim} position={[0, 4.2, 0.02]} scale={[3.8, 0.16, 0.1]} />
        </group>
        {/* standing-seam ribs on the long front wall */}
        {Array.from({ length: 27 }, (_, i) => -LENGTH / 2 + 0.25 + i * ((LENGTH - 0.5) / 26)).map((x) =>
          Math.abs(x - DOOR_X) < 1.9 || Math.abs(x - MAN_DOOR_X) < 0.6 ? null : (
            <mesh key={`r${x}`} geometry={unit} material={mats.rib} position={[x, EAVE / 2 + 0.75, HALF + 0.25]} scale={[0.06, EAVE - 1.3, 0.04]} />
          ),
        )}
        {/* personnel door and wall-pack lights */}
        <mesh geometry={unit} material={mats.dark} position={[MAN_DOOR_X, 1.1, HALF + 0.26]} scale={[1, 2.2, 0.05]} />
        {[-4.8, -0.6, 4.6].map((x) => (
          <mesh key={x} geometry={unit} material={mats.lamp} position={[x, EAVE - 0.8, HALF + 0.32]} scale={[0.36, 0.16, 0.12]} />
        ))}
        {/* clerestory strip under the eave */}
        <mesh geometry={unit} material={mats.glow} position={[0, EAVE - 0.15, HALF + 0.24]} scale={[LENGTH - 2, 0.32, 0.02]} />
      </group>
      <pointLight ref={lightRef} position={[DOOR_X, 2.2, HALF + 3]} color="#ffb877" intensity={0} distance={24} decay={2} />

      {/* yard light masts at the front corners, aimed back at the warehouse */}
      {[-1, 1].map((sx) => (
        <group key={`mast${sx}`} position={[sx * (LENGTH / 2 + 2.2), 0, HALF + 4.2]} rotation={[0, sx * 0.5 + Math.PI, 0]}>
          <mesh geometry={unit} material={mats.pole} position={[0, 3.4, 0]} scale={[0.12, 6.8, 0.12]} castShadow />
          <mesh geometry={unit} material={mats.head} position={[0, 6.9, 0.1]} scale={[0.8, 0.28, 0.18]} />
          <group position={[0, 6.8, 0]} rotation={[Math.PI - 0.6, 0, 0]}>
            <mesh material={mats.cone} position={[0, 4.6, 0]}>
              <cylinderGeometry args={[0.16, 2.8, 9.2, 18, 1, true]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* mobile crane */}
      <group position={CRANE_BASE.toArray()}>
        <mesh geometry={unit} material={mats.crane} position={[0, 0.9, 0]} scale={[6.5, 1.1, 2.4]} castShadow />
        <mesh geometry={unit} material={mats.dark} position={[2.6, 1.9, 0.6]} scale={[1.2, 1.1, 1]} castShadow />
        <mesh geometry={unit} material={mats.cab} position={[3.22, 2.0, 0.6]} scale={[0.02, 0.6, 0.8]} />
        <mesh position={[2.6, 2.58, 0.6]} material={mats.beacon}>
          <sphereGeometry args={[0.16, 10, 8]} />
        </mesh>
        <mesh position={[-2.9, 1.6, 0]} material={mats.beacon}>
          <sphereGeometry args={[0.12, 10, 8]} />
        </mesh>
        {[-2.3, -0.8, 0.8, 2.3].map((x) =>
          [-1.1, 1.1].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.42, z]} rotation={[Math.PI / 2, 0, 0]} material={mats.dark}>
              <cylinderGeometry args={[0.42, 0.42, 0.35, 12]} />
            </mesh>
          )),
        )}
        {/* outriggers */}
        {[-1, 1].map((s) =>
          [-2.6, 2.6].map((x) => (
            <mesh key={`o${s}${x}`} geometry={unit} material={mats.crane} position={[x, 0.35, s * 2.1]} scale={[0.3, 0.7, 1.8]} />
          )),
        )}
        <mesh geometry={unit} material={mats.crane} position={[0, 1.75, 0]} scale={[1.8, 0.6, 1.8]} castShadow />
      </group>
      <group ref={boomRef} position={BOOM_PIVOT.toArray()}>
        {/* telescopic boom: two stages, tapering */}
        <mesh geometry={unit} material={mats.crane} position={[BOOM_LEN * 0.28, 0, 0]} scale={[BOOM_LEN * 0.56, 0.42, 0.36]} castShadow />
        <mesh geometry={unit} material={mats.crane} position={[BOOM_LEN * 0.74, 0, 0]} scale={[BOOM_LEN * 0.52, 0.28, 0.24]} castShadow />
        <mesh geometry={unit} material={mats.dark} position={[BOOM_LEN, 0, 0]} scale={[0.5, 0.5, 0.5]} />
        {/* string of work lamps along the boom */}
        {Array.from({ length: 11 }, (_, i) => 1.2 + i * ((BOOM_LEN - 1.6) / 10)).map((x) => (
          <mesh key={`bl${x}`} geometry={unit} material={mats.boomLamp} position={[x, x < BOOM_LEN * 0.5 ? 0.26 : 0.19, 0]} scale={[0.14, 0.1, 0.14]} />
        ))}
        <mesh geometry={unit} material={mats.red} position={[BOOM_LEN + 0.1, 0.32, 0]} scale={[0.18, 0.18, 0.18]} />
      </group>
      <group ref={tipConeRef}>
        <mesh material={mats.cone} position={[0, -4.5, 0]}>
          <cylinderGeometry args={[0.12, 2.6, 9, 18, 1, true]} />
        </mesh>
      </group>
      <pointLight ref={hookLightRef} color="#ffd2a0" intensity={0} distance={14} decay={2} />
      <mesh ref={cableRef} material={mats.cable}>
        <cylinderGeometry args={[0.03, 0.03, 1, 4]} />
      </mesh>
      <mesh ref={hookRef} geometry={unit} material={mats.dark} scale={[0.35, 0.5, 0.35]} />
    </group>
  );
}
