"use client";

import { createContext, memo, useContext, useEffect, useMemo, useRef, type ComponentProps, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, Html, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { Factory, ShieldCheck, Warehouse } from "lucide-react";
import { LAST_STEP } from "@/lib/flow";
import {
  LANE_COLOR,
  LANE_DEPTH,
  LANE_LABEL,
  LANE_STEPS,
  LANE_Z,
  PHASES,
  SPACING,
  colorOfStep,
  phaseOf,
  stepX,
  stepZ,
  type Lane,
  type Model,
} from "@/lib/lanes";

export type View = "follow" | "overview";

type V3 = [number, number, number];

/* All 3D labels render into one fixed container next to the canvas. Without a fixed portal, drei's <Html>
   first targets one element and then another while the canvas starts, rebuilds its React root, and in that
   race some labels came out empty (the STORE chip never showed). */
const PortalCtx = createContext<RefObject<HTMLElement> | undefined>(undefined);

function Label(props: ComponentProps<typeof Html>) {
  const portal = useContext(PortalCtx);
  return <Html portal={portal} {...props} />;
}

const TILE = 3;
const TILE_H = 0.4;
const LANE_H = 0.14;
const TOP = LANE_H + TILE_H; // top surface of a tile
const FLOAT = TOP + 1.25; // where the instrument hovers
const X0 = -6.5;
const X1 = stepX(LAST_STEP) + 3.2;
const LANES: Lane[] = ["store", "production", "quality"];

/* ------------------------------------------------------------------ */
/* materials (shared, created once)                                     */
/* ------------------------------------------------------------------ */

function useMats() {
  return useMemo(() => {
    const std = (color: string, roughness = 0.45, metalness = 0) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });
    return {
      white: std("#f4f7fb", 0.32),
      satin: std("#e3e9f2", 0.5),
      dark: std("#262b36", 0.5),
      graphite: std("#1b1f27", 0.32, 0.55),
      steel: std("#b9c2cf", 0.28, 0.8),
      blue: std("#3f63d8", 0.4),
      red: std("#e5484d", 0.45),
      green: std("#2fbf71", 0.4),
      screen: new THREE.MeshStandardMaterial({ color: "#0f1c3a", emissive: "#2b5cff", emissiveIntensity: 0.55, roughness: 0.2 }),
      paper: std("#ffffff", 0.8),
    };
  }, []);
}
type Mats = ReturnType<typeof useMats>;

/* ------------------------------------------------------------------ */
/* mini station models (sit on top of each tile)                        */
/* ------------------------------------------------------------------ */

function RB({ a, p, m, r = 0.03, rot }: { a: V3; p: V3; m: THREE.Material; r?: number; rot?: V3 }) {
  return (
    <RoundedBox args={a} radius={Math.min(r, Math.min(...a) / 2 - 0.001)} smoothness={3} position={p} rotation={rot} material={m} castShadow receiveShadow />
  );
}

function Rod({ len, r, p, m, axis = "x" }: { len: number; r: number; p: V3; m: THREE.Material; axis?: "x" | "y" | "z" }) {
  const rot: V3 = axis === "x" ? [0, 0, Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  return (
    <mesh position={p} rotation={rot} material={m} castShadow>
      <cylinderGeometry args={[r, r, len, 24]} />
    </mesh>
  );
}

function Monitor({ p, mt, rotY = 0 }: { p: V3; mt: Mats; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <RB a={[0.9, 0.56, 0.05]} p={[0, 0.5, 0]} m={mt.dark} r={0.02} />
      <mesh position={[0, 0.5, 0.027]} material={mt.screen}>
        <planeGeometry args={[0.82, 0.48]} />
      </mesh>
      <RB a={[0.07, 0.24, 0.07]} p={[0, 0.12, -0.03]} m={mt.dark} />
      <RB a={[0.34, 0.03, 0.24]} p={[0, 0.015, -0.03]} m={mt.dark} />
    </group>
  );
}

function Microscope({ p, mt }: { p: V3; mt: Mats }) {
  return (
    <group position={p}>
      <RB a={[0.5, 0.05, 0.42]} p={[0, 0.025, 0]} m={mt.white} />
      <Rod len={0.75} r={0.03} p={[0, 0.4, -0.15]} m={mt.graphite} axis="y" />
      <RB a={[0.14, 0.16, 0.34]} p={[0, 0.66, -0.02]} m={mt.dark} />
      <Rod len={0.2} r={0.055} p={[0, 0.5, 0.08]} m={mt.blue} axis="y" />
    </group>
  );
}

function Shaft({ mt, len = 1.7 }: { mt: Mats; len?: number }) {
  return (
    <group>
      <Rod len={len} r={0.035} p={[0, 0, 0]} m={mt.graphite} />
      <Rod len={0.12} r={0.045} p={[len / 2 + 0.05, 0, 0]} m={mt.steel} />
    </group>
  );
}

function MiniModel({ model, mt, towardZ }: { model: Model; mt: Mats; towardZ: number }) {
  switch (model) {
    case "kit":
      return (
        <group>
          <RB a={[2.2, 0.08, 1.4]} p={[0, 0.04, 0]} m={mt.satin} />
          <group position={[0, 0.16, -0.35]}>
            <Shaft mt={mt} len={1.4} />
          </group>
          <Rod len={0.22} r={0.17} p={[-0.6, 0.25, 0.3]} m={mt.dark} axis="z" />
          <RB a={[0.55, 0.22, 0.38]} p={[0.5, 0.19, 0.3]} m={mt.red} />
        </group>
      );
    case "assembly":
      return (
        <group>
          <RB a={[2.4, 0.08, 1.3]} p={[0, 0.5, 0]} m={mt.blue} />
          {[-1.05, 1.05].map((x) => (
            <RB key={x} a={[0.07, 0.5, 1.1]} p={[x, 0.25, 0]} m={mt.steel} />
          ))}
          <RB a={[2.4, 0.7, 0.05]} p={[0, 0.9, -0.62]} m={mt.satin} />
          {[-0.75, -0.25, 0.25, 0.75].map((x) => (
            <RB key={x} a={[0.34, 0.14, 0.24]} p={[x, 0.61, -0.35]} m={mt.red} />
          ))}
          <group position={[0, 0.6, 0.25]}>
            <Shaft mt={mt} len={1.2} />
          </group>
        </group>
      );
    case "rfid":
      return (
        <group>
          <Monitor p={[0.35, 0, -0.35]} mt={mt} />
          <RB a={[0.6, 0.1, 0.6]} p={[-0.6, 0.05, 0.25]} m={mt.white} />
          {[0.22, 0.36, 0.5].map((r, i) => (
            <mesh key={r} position={[-0.6, 0.2 + i * 0.12, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
              <torusGeometry args={[r, 0.018, 12, 48]} />
              <meshBasicMaterial color="#38d9a9" transparent opacity={0.9 - i * 0.25} toneMapped={false} />
            </mesh>
          ))}
        </group>
      );
    case "handover": {
      const dir = Math.sign(towardZ) || 1;
      return (
        <group>
          <RB a={[1.5, 0.08, 1.0]} p={[0, 0.04, 0]} m={mt.satin} />
          <group position={[0, 0.12, 0]}>
            <Shaft mt={mt} len={1.1} />
          </group>
          <group position={[0, 0.45, 0]} rotation={[0, 0, 0]}>
            <RB a={[0.16, 0.06, 0.7]} p={[0, 0, -0.1 * dir]} m={mt.white} />
            <mesh position={[0, 0, 0.35 * dir]} rotation={[(dir * Math.PI) / 2, 0, 0]} material={mt.white}>
              <coneGeometry args={[0.2, 0.35, 24]} />
            </mesh>
          </group>
        </group>
      );
    }
    case "ipqc":
      return (
        <group>
          <Microscope p={[0, 0, -0.1]} mt={mt} />
          <Monitor p={[-0.75, 0, -0.45]} mt={mt} rotY={0.3} />
          <Monitor p={[0.75, 0, -0.45]} mt={mt} rotY={-0.3} />
        </group>
      );
    case "ipqcDone":
    case "storeIn":
      return (
        <group>
          {model === "storeIn" ? (
            <group position={[0, 0, -0.35]}>
              {[0.05, 0.55, 1.05].map((y) => (
                <RB key={y} a={[2.2, 0.06, 0.7]} p={[0, y, 0]} m={mt.white} />
              ))}
              {[-1.05, 1.05].map((x) => (
                <RB key={x} a={[0.06, 1.2, 0.7]} p={[x, 0.6, 0]} m={mt.steel} />
              ))}
              {[-0.6, 0, 0.6].map((x) => (
                <RB key={x} a={[0.45, 0.25, 0.5]} p={[x, 0.71, 0]} m={mt.blue} />
              ))}
            </group>
          ) : (
            <group rotation={[-0.25, 0, 0]} position={[0, 0.3, -0.1]}>
              <RB a={[1.0, 1.3, 0.06]} p={[0, 0.3, 0]} m={mt.paper} />
              <RB a={[0.5, 0.14, 0.08]} p={[0, 0.95, 0]} m={mt.steel} />
            </group>
          )}
          {/* green check */}
          <group position={[0.15, model === "storeIn" ? 1.65 : 0.75, 0.25]}>
            <RB a={[0.14, 0.42, 0.12]} p={[-0.16, -0.05, 0]} rot={[0, 0, 0.75]} m={mt.green} />
            <RB a={[0.14, 0.8, 0.12]} p={[0.12, 0.1, 0]} rot={[0, 0, -0.6]} m={mt.green} />
          </group>
        </group>
      );
    case "pretension":
    case "force":
      return (
        <group>
          <RB a={[2.3, 0.07, 0.5]} p={[0, 0.035, 0.15]} m={mt.steel} />
          <RB a={[0.3, 0.3, 0.42]} p={[-0.9, 0.2, 0.15]} m={mt.satin} />
          <RB a={[0.42, 0.36, 0.42]} p={[0.75, 0.22, 0.15]} m={mt.dark} />
          <group position={[-0.1, 0.22, 0.15]}>
            <Shaft mt={mt} len={1.3} />
          </group>
          {/* force gauge */}
          <group position={[model === "force" ? 0 : 0.95, 0, -0.55]} scale={model === "force" ? 1.5 : 1}>
            <RB a={[0.34, 0.04, 0.34]} p={[0, 0.02, 0]} m={mt.dark} />
            <Rod len={0.7} r={0.02} p={[0, 0.37, 0]} m={mt.steel} axis="y" />
            <RB a={[0.18, 0.34, 0.1]} p={[0, 0.72, 0.04]} m={mt.dark} />
            <mesh position={[0, 0.78, 0.095]}>
              <planeGeometry args={[0.12, 0.08]} />
              <meshBasicMaterial color="#8ce99a" toneMapped={false} />
            </mesh>
          </group>
          {model === "force" && <RB a={[0.7, 0.03, 0.9]} p={[-0.75, 0.05, -0.55]} rot={[0, 0.25, 0]} m={mt.paper} />}
        </group>
      );
    case "functest":
      return (
        <group>
          <RB a={[2.4, 0.07, 0.6]} p={[0, 0.035, 0.25]} m={mt.steel} />
          <RB a={[0.5, 0.42, 0.5]} p={[0.85, 0.25, 0.25]} m={mt.red} />
          <group position={[-0.15, 0.24, 0.25]}>
            <Shaft mt={mt} len={1.4} />
          </group>
          <RB a={[0.55, 0.3, 0.45]} p={[-0.65, 0.15, -0.6]} m={mt.white} />
          <mesh position={[-0.75, 0.2, -0.37]}>
            <planeGeometry args={[0.2, 0.08]} />
            <meshBasicMaterial color="#ff6b6b" toneMapped={false} />
          </mesh>
          <RB a={[0.6, 0.22, 0.45]} p={[0.25, 0.11, -0.6]} m={mt.dark} />
          <Monitor p={[1.0, 0, -0.6]} mt={mt} rotY={-0.35} />
        </group>
      );
    case "fqc":
      return (
        <group>
          <Rod len={1.0} r={0.03} p={[-0.7, 0.5, -0.4]} m={mt.steel} axis="y" />
          <RB a={[0.9, 0.05, 0.06]} p={[-0.3, 1.0, -0.4]} m={mt.steel} />
          <mesh position={[0.15, 0.85, -0.2]} rotation={[-Math.PI / 2.4, 0, 0]}>
            <torusGeometry args={[0.3, 0.05, 16, 48]} />
            <meshStandardMaterial color="#f4f7fb" roughness={0.3} />
          </mesh>
          <mesh position={[0.15, 0.85, -0.2]} rotation={[-Math.PI / 2.4, 0, 0]}>
            <circleGeometry args={[0.27, 48]} />
            <meshStandardMaterial color="#a5d8ff" transparent opacity={0.55} roughness={0.05} />
          </mesh>
          <RB a={[0.5, 0.06, 0.5]} p={[-0.7, 0.03, -0.4]} m={mt.dark} />
          <group position={[0.1, 0.1, 0.35]}>
            <Shaft mt={mt} len={1.6} />
          </group>
        </group>
      );
    case "packing":
      return (
        <group>
          <RB a={[2.2, 0.36, 0.75]} p={[0, 0.18, 0.1]} m={mt.white} r={0.04} />
          <RB a={[2.22, 0.08, 0.77]} p={[0, 0.3, 0.1]} m={mt.blue} r={0.02} />
          <RB a={[0.6, 0.03, 0.8]} p={[0.6, 0.38, 0.1]} m={mt.paper} />
          <RB a={[0.75, 0.03, 0.95]} p={[-0.6, 0.02, -0.75]} rot={[0, -0.2, 0]} m={mt.paper} />
        </group>
      );
    case "erp":
      return (
        <group>
          <Monitor p={[0, 0, -0.35]} mt={mt} />
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[-0.28 + i * 0.18, 0.4 + i * 0.05, -0.32]}>
              <planeGeometry args={[0.1, 0.12 + i * 0.1]} />
              <meshBasicMaterial color="#63e6be" toneMapped={false} />
            </mesh>
          ))}
          <RB a={[1.4, 0.24, 0.55]} p={[0, 0.12, 0.55]} m={mt.white} />
          <RB a={[1.42, 0.06, 0.57]} p={[0, 0.2, 0.55]} m={mt.blue} />
        </group>
      );
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* tiles                                                                */
/* ------------------------------------------------------------------ */

const Tile = memo(function Tile({
  n,
  state,
  mt,
  showTitle,
  onPick,
}: {
  n: number;
  state: "done" | "current" | "todo";
  mt: Mats;
  showTitle: boolean;
  onPick: (n: number) => void;
}) {
  const ls = LANE_STEPS[n];
  const color = colorOfStep(n);
  const isHand = ls.model === "handover";
  const glow = useRef<THREE.Mesh>(null);
  const x = stepX(n);
  const z = stepZ(n);
  const towardZ = ls.to ? LANE_Z[ls.to] - z : 0;

  const plate = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: state === "todo" ? "#dfe6f1" : color,
        roughness: 0.35,
        emissive: state === "current" ? color : "#000000",
        emissiveIntensity: state === "current" ? 0.35 : 0,
      }),
    [state, color],
  );

  useFrame(({ clock }) => {
    if (glow.current) {
      const m = glow.current.material as THREE.MeshBasicMaterial;
      m.opacity = 0.55 + 0.35 * Math.sin(clock.elapsedTime * 3.2);
    }
  });

  const size = isHand ? 2.3 : TILE;
  return (
    <group
      position={[x, LANE_H, z]}
      onClick={(e) => {
        e.stopPropagation();
        onPick(n);
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <group rotation={[0, isHand ? Math.PI / 4 : 0, 0]}>
        {state === "current" && (
          <mesh ref={glow} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[size + 0.55, size + 0.55]} />
            <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
          </mesh>
        )}
        <RoundedBox args={[size, TILE_H, size]} radius={0.12} smoothness={4} position={[0, TILE_H / 2, 0]} material={mt.white} castShadow receiveShadow />
        <RoundedBox args={[size - 0.3, 0.06, size - 0.3]} radius={0.03} smoothness={3} position={[0, TILE_H + 0.01, 0]} material={plate} receiveShadow />
      </group>
      <group position={[0, TILE_H + 0.04, 0]} scale={isHand ? 0.72 : 0.92}>
        <MiniModel model={ls.model} mt={mt} towardZ={towardZ} />
      </group>
      <Label position={[0, 2.55, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
        <div className={`tlabel ${state}`} style={{ ["--c" as string]: color }}>
          <span className="tnum">{n}</span>
          {showTitle && <span className="ttitle">{ls.short}</span>}
        </div>
      </Label>
    </group>
  );
});

/* ------------------------------------------------------------------ */
/* connectors between steps                                             */
/* ------------------------------------------------------------------ */

function connectorCurve(a: number, b: number, y = TOP + 0.08, lift = 0.9) {
  const p0 = new THREE.Vector3(stepX(a), y, stepZ(a));
  const p2 = new THREE.Vector3(stepX(b), y, stepZ(b));
  const p1 = p0.clone().add(p2).multiplyScalar(0.5);
  p1.y += lift;
  return new THREE.QuadraticBezierCurve3(p0, p1, p2);
}

const Connector = memo(function Connector({ n, done }: { n: number; done: boolean }) {
  const curve = useMemo(() => connectorCurve(n - 1, n), [n]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 48, done ? 0.06 : 0.04, 10, false), [curve, done]);
  const color = done ? colorOfStep(n) : "#c3cde0";
  const arrow = useMemo(() => {
    const t = 0.78;
    const pos = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    return { pos, q };
  }, [curve]);
  return (
    <group>
      <mesh geometry={geo}>
        <meshBasicMaterial color={color} toneMapped={false} transparent opacity={done ? 1 : 0.75} />
      </mesh>
      <mesh position={arrow.pos} quaternion={arrow.q}>
        <coneGeometry args={[done ? 0.17 : 0.13, 0.38, 20]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
});

/** glowing dots running along the connector the instrument will take next */
function FlowDots({ to }: { to: number }) {
  const curve = useMemo(() => connectorCurve(to - 1, to, TOP + 0.08), [to]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const color = colorOfStep(to);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const t = (clock.elapsedTime * 0.45 + i / 4) % 1;
      m.position.copy(curve.getPointAt(t));
    });
  });
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(el) => void (refs.current[i] = el)}>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* static stage: lights, floor, lanes, phases (renders once)            */
/* ------------------------------------------------------------------ */

const LANE_ICON = { store: Warehouse, production: Factory, quality: ShieldCheck };

const Stage = memo(function Stage() {
  const len = X1 - X0;
  const cx = (X0 + X1) / 2;
  return (
    <>
      <hemisphereLight args={["#ffffff", "#6d84b8", 0.9]} />
      <directionalLight
        position={[cx - 10, 26, 16]}
        intensity={2.1}
        color="#fff6ec"
        castShadow
        shadow-mapSize={[4096, 2048]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0003}
        shadow-radius={4}
      >
        <object3D attach="target" position={[cx, 0, 0]} />
      </directionalLight>
      <directionalLight position={[cx + 20, 8, -14]} intensity={0.8} color="#63e6be" />
      <directionalLight position={[cx - 30, 6, -10]} intensity={0.6} color="#748ffc" />
      <Environment resolution={256} frames={1} environmentIntensity={0.7}>
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 8, 2]} rotation-x={Math.PI / 2} scale={[14, 8, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#e7f5ff" position={[-9, 3, 3]} rotation-y={Math.PI / 2} scale={[9, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#63e6be" position={[9, 3, -3]} rotation-y={-Math.PI / 2} scale={[9, 2, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#5c7cfa" position={[0, 2, -10]} scale={[16, 3, 1]} />
      </Environment>

      {/* floor: shadow catcher + soft grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, 0]} receiveShadow>
        <planeGeometry args={[len + 40, 60]} />
        <shadowMaterial transparent opacity={0.22} color="#0b1a3c" />
      </mesh>
      <Grid
        position={[cx, 0.002, 0]}
        args={[len + 40, 60]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#8fa8d8"
        sectionSize={SPACING}
        sectionThickness={1}
        sectionColor="#b7c8ec"
        fadeDistance={70}
        fadeStrength={1.4}
        infiniteGrid={false}
      />

      {/* lanes */}
      {LANES.map((l) => {
        return (
          <group key={l} position={[cx, 0, LANE_Z[l]]}>
            <RoundedBox args={[len, LANE_H, LANE_DEPTH]} radius={0.06} smoothness={3} position={[0, LANE_H / 2, 0]} receiveShadow>
              <meshStandardMaterial color={LANE_COLOR[l]} transparent opacity={0.26} roughness={0.25} />
            </RoundedBox>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0, LANE_H + 0.005, (s * LANE_DEPTH) / 2 - s * 0.06]}>
                <boxGeometry args={[len - 0.1, 0.02, 0.07]} />
                <meshBasicMaterial color={LANE_COLOR[l]} toneMapped={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
});

/** lane name chips at the left end of each lane */
function LaneLabels() {
  return (
    <>
      {LANES.map((l) => {
        const Icon = LANE_ICON[l];
        return (
          <Label key={l} position={[-3.4, 0.9, LANE_Z[l]]} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
            <div className="lane-chip" style={{ ["--c" as string]: LANE_COLOR[l] }}>
              <Icon size={15} strokeWidth={2.2} />
              {LANE_LABEL[l]}
            </div>
          </Label>
        );
      })}
    </>
  );
}

/** phase bars behind the store lane */
const Phases = memo(function Phases({ current }: { current: string }) {
  const z = LANE_Z.store - LANE_DEPTH / 2 - 1.3;
  return (
    <group>
      {PHASES.map((p) => {
        const a = stepX(p.from) - 1.6;
        const b = stepX(p.to) + 1.6;
        const on = p.name === current;
        return (
          <group key={p.name} position={[(a + b) / 2, 0, z]}>
            <RoundedBox args={[b - a, 0.1, 0.55]} radius={0.04} smoothness={3} position={[0, 0.05, 0]}>
              <meshBasicMaterial color={LANE_COLOR[p.lane]} transparent opacity={on ? 1 : 0.4} toneMapped={false} />
            </RoundedBox>
            <Label position={[0, 0.75, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
              <div className={`phase-chip ${on ? "on" : ""}`} style={{ ["--c" as string]: LANE_COLOR[p.lane] }}>
                {p.name}
              </div>
            </Label>
          </group>
        );
      })}
    </group>
  );
});

/* ------------------------------------------------------------------ */
/* the moving instrument                                                */
/* ------------------------------------------------------------------ */

function Instrument({ mt, boxed, kit }: { mt: Mats; boxed: boolean; kit: boolean }) {
  return (
    <group>
      <group visible={kit}>
        <group position={[0, 0, -0.3]}>
          <Shaft mt={mt} len={1.5} />
        </group>
        <Rod len={0.24} r={0.2} p={[-0.55, 0, 0.35]} m={mt.dark} axis="z" />
        <RB a={[0.6, 0.26, 0.42]} p={[0.55, 0, 0.35]} m={mt.red} />
      </group>
      <group visible={!kit && !boxed}>
        {/* proximal housing */}
        <RB a={[0.7, 0.34, 0.5]} p={[-1.25, 0, 0]} m={mt.white} r={0.08} />
        <RB a={[0.5, 0.06, 0.36]} p={[-1.25, 0.19, 0]} m={mt.blue} r={0.02} />
        {[-0.12, 0.12].map((z) =>
          [-1.4, -1.1].map((x) => <Rod key={`${x}${z}`} len={0.05} r={0.06} p={[x, -0.19, z]} m={mt.steel} axis="y" />),
        )}
        <Rod len={2.1} r={0.045} p={[0.15, 0, 0]} m={mt.graphite} />
        <Rod len={0.16} r={0.058} p={[1.27, 0, 0]} m={mt.steel} />
        <RB a={[0.24, 0.035, 0.07]} p={[1.47, 0.03, 0]} rot={[0, 0, 0.18]} m={mt.steel} r={0.01} />
        <RB a={[0.24, 0.035, 0.07]} p={[1.47, -0.03, 0]} rot={[0, 0, -0.18]} m={mt.steel} r={0.01} />
      </group>
      <group visible={boxed}>
        <RB a={[2.9, 0.34, 0.75]} p={[0, 0, 0]} m={mt.white} r={0.05} />
        <RB a={[2.92, 0.1, 0.77]} p={[0, 0.06, 0]} m={mt.blue} r={0.03} />
        <RB a={[0.7, 0.02, 0.5]} p={[0.8, 0.18, 0]} m={mt.paper} r={0.005} />
      </group>
    </group>
  );
}

interface Move {
  curve: THREE.Curve<THREE.Vector3>;
  t: number;
  dur: number;
}

function floatPoint(n: number) {
  return new THREE.Vector3(stepX(n), FLOAT, stepZ(n));
}

function makeMove(from: THREE.Vector3, to: number, speed: number): Move {
  const p2 = floatPoint(to);
  const d = from.distanceTo(p2);
  const p1 = from.clone().add(p2).multiplyScalar(0.5);
  p1.y += Math.min(3, 0.6 + d * 0.12);
  return { curve: new THREE.QuadraticBezierCurve3(from.clone(), p1, p2), t: 0, dur: (0.9 + Math.min(d, 30) * 0.045) / speed };
}

const DWELL = 3.2;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function Mover({
  step,
  playing,
  speed,
  view,
  camReset,
  userCam,
  dragging,
  mt,
  onArrive,
  onAdvance,
}: {
  step: number;
  playing: boolean;
  speed: number;
  view: View;
  camReset: number;
  userCam: { current: boolean };
  dragging: { current: boolean };
  mt: Mats;
  onArrive: (a: boolean) => void;
  onAdvance: () => void;
}) {
  const g = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const pos = useRef(floatPoint(0).add(new THREE.Vector3(-4, 0, 0)));
  const move = useRef<Move>(makeMove(pos.current, 0, 1));
  const arrived = useRef(false);
  const dwell = useRef(0);
  const camT = useRef(new THREE.Vector3());
  const camP = useRef(new THREE.Vector3());
  const camD = useRef(new THREE.Vector3());
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const camera = useThree((s) => s.camera);
  const cb = useRef({ onArrive, onAdvance, speed });
  cb.current = { onArrive, onAdvance, speed };

  useEffect(() => {
    move.current = makeMove(pos.current, step, cb.current.speed);
    arrived.current = false;
    dwell.current = 0;
    cb.current.onArrive(false);
  }, [step]);

  // picking a view (Follow / Whole flow) brings back that view's preset angle
  useEffect(() => {
    userCam.current = false;
  }, [view, camReset, userCam]);

  const color = colorOfStep(step);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    const m = move.current;
    if (!arrived.current) {
      m.t = Math.min(1, m.t + dt / m.dur);
      pos.current.copy(m.curve.getPoint(ease(m.t)));
      if (m.t >= 1) {
        arrived.current = true;
        cb.current.onArrive(true);
      }
    } else if (playing) {
      dwell.current += dt * cb.current.speed;
      if (dwell.current > DWELL) {
        dwell.current = -1e9;
        cb.current.onAdvance();
      }
    }
    const time = clock.elapsedTime;
    if (g.current) {
      g.current.position.copy(pos.current);
      if (arrived.current) g.current.position.y += Math.sin(time * 2) * 0.07;
      g.current.rotation.y = arrived.current ? Math.sin(time * 0.6) * 0.12 : 0;
    }
    if (halo.current) {
      halo.current.position.set(pos.current.x, TOP + 0.1, pos.current.z);
      const s = 1 + 0.12 * Math.sin(time * 3);
      halo.current.scale.set(s, s, s);
    }
    if (controls && !dragging.current) {
      const k = 1 - Math.exp(-dt * 2.2);
      if (view === "follow") {
        // the instrument is the orbit pivot: it stays centred while you rotate 360°, zoom,
        // and while it travels (auto play and manual next / back)
        camT.current.set(pos.current.x, FLOAT - 0.4, pos.current.z);
        if (userCam.current) {
          // user rotated / zoomed: keep their angle + distance, carry the view along with the instrument
          camD.current.copy(camT.current).sub(controls.target).multiplyScalar(k);
          controls.target.add(camD.current);
          camera.position.add(camD.current);
        } else {
          // preset: straight-on from the front, steady height
          camP.current.set(pos.current.x, FLOAT + 17, pos.current.z + 16);
          controls.target.lerp(camT.current, k);
          camera.position.lerp(camP.current, k);
        }
      } else if (!userCam.current) {
        const cx = (X0 + X1) / 2;
        camT.current.set(cx, 0, 0.5);
        camP.current.set(cx, 68, 38);
        controls.target.lerp(camT.current, k);
        camera.position.lerp(camP.current, k);
      }
      controls.update();
    }
  });

  return (
    <>
      <group ref={g}>
        <Instrument mt={mt} kit={step === 0} boxed={step >= 13} />
      </group>
      <mesh ref={halo} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 1.12, 64]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} toneMapped={false} />
      </mesh>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* scene root                                                           */
/* ------------------------------------------------------------------ */

function Scene(props: SceneProps) {
  const { step, view, onPick } = props;
  const mt = useMats();
  const phase = phaseOf(step).name;
  const showTitles = view !== "overview";
  const userCam = useRef(false);
  const dragging = useRef(false);
  return (
    <>
      <Stage />
      <LaneLabels />
      <Phases current={phase} />
      {LANE_STEPS.slice(1).map((s) => (
        <Connector key={`c${s.n}`} n={s.n} done={s.n <= step} />
      ))}
      {step < LAST_STEP && <FlowDots to={step + 1} />}
      {LANE_STEPS.map((s) => (
        <Tile key={s.n} n={s.n} state={s.n < step ? "done" : s.n === step ? "current" : "todo"} mt={mt} showTitle={showTitles} onPick={onPick} />
      ))}
      <Mover {...props} userCam={userCam} dragging={dragging} mt={mt} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={0.05}
        maxPolarAngle={1.45}
        rotateSpeed={0.9}
        zoomSpeed={0.9}
        minDistance={6}
        maxDistance={90}
        onStart={() => {
          userCam.current = true;
          dragging.current = true;
        }}
        onEnd={() => (dragging.current = false)}
      />
    </>
  );
}

export interface SceneProps {
  step: number;
  playing: boolean;
  speed: number;
  view: View;
  /** bump to snap back to the current view's preset angle */
  camReset: number;
  onArrive: (a: boolean) => void;
  onAdvance: () => void;
  onPick: (n: number) => void;
}

export default function LaneScene(props: SceneProps) {
  const cx = (X0 + X1) / 2;
  const labels = useRef<HTMLDivElement>(null!);
  return (
    <div className="scene-wrap">
    <div ref={labels} className="scene-labels" />
    <PortalCtx.Provider value={labels}>
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [cx, 40, 46], fov: 38, near: 0.1, far: 300 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <Scene {...props} />
    </Canvas>
    </PortalCtx.Provider>
    </div>
  );
}
