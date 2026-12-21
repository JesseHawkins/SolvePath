/** The "turn this way" arrows: straight on a layer, round on a face, and curved for the whole cube. */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { type Move, type Vec3 } from "@solvepath/cube-core";
import { useCubeSettings, type ArrowLook } from "../settings/cubeSettings";
import { CUBE_DRAWING } from "../theme/tokens";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  arcDirection,
  arcPoint,
  arrowFor,
  type ArcArrow,
  type ArrowStyle,
  type FaceArrow,
} from "./arrow";
import { groupLevels } from "./sound";
import { Z } from "./cubeModel";
import { prefersReducedMotion } from "./device";

/** Arrows have a body: from just under where they sit to well above it, so pieces (even
 * dancing in the UV look) stay inside them instead of poking through. */
const ARROW_DEPTH = 0.22;
const ARROW_SINK = 0.03;
/** How much wider the solid arrow's dark rim is, on every side. */
const RIM = 0.055;

/** How the rainbow flows over an arrow: along a straight arrow, or around a curved one. */
type RainbowFlow =
  | { kind: "line" }
  | { kind: "ring"; turn: 1 | -1 }
  | { kind: "arc"; turn: 1 | -1; u: Vec3; v: Vec3; axis: Vec3; radius: number };

interface ArrowMaterials {
  look: ArrowLook;
  /** Writes depth only, so a see-through arrow colors just its nearest surface. */
  depth: THREE.Material | null;
  /** The arrow itself (for the rainbow, each arrow makes its own; see RainbowMaterial). */
  main: THREE.Material;
  /** Solid arrows get a dark rim, to stand out on any sticker. */
  outlined: boolean;
  /** See-through arrows: a thin dark line along every edge, as see-through as the fill. */
  skeleton: THREE.LineBasicMaterial | null;
}

/** Each pixel is drawn once, even where parts of the arrow overlap (so nothing doubles up). */
function oncePerPixel(m: THREE.Material) {
  m.stencilWrite = true;
  m.stencilRef = 1;
  m.stencilFunc = THREE.NotEqualStencilFunc;
  m.stencilZPass = THREE.ReplaceStencilOp;
  return m;
}

/** Shiny reflections for the glass arrows: a soft room, made once per drawing surface. */
const glassRooms = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
function glassRoom(gl: THREE.WebGLRenderer): THREE.Texture {
  let room = glassRooms.get(gl);
  if (!room) {
    const pmrem = new THREE.PMREMGenerator(gl);
    room = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    glassRooms.set(gl, room);
  }
  return room;
}

function makeArrowMaterials(
  look: ArrowLook,
  clear: number,
  color: string,
  gl: THREE.WebGLRenderer,
): ArrowMaterials {
  const depthOnly = () =>
    new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true });
  const base = { look, depth: null, outlined: false, skeleton: null };
  switch (look) {
    case "solid":
      return { ...base, main: new THREE.MeshBasicMaterial({ color }), outlined: true };
    case "see-through":
      return {
        ...base,
        depth: depthOnly(),
        main: oncePerPixel(
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 1 - clear,
            depthWrite: false,
          }),
        ),
        skeleton: new THREE.LineBasicMaterial({
          color: CUBE_DRAWING.markEdge,
          transparent: true,
          opacity: 1 - clear,
          depthWrite: false,
        }),
      };
    case "inverted":
      // Like an inverted mouse pointer: a flat shape that shows whatever is under it with
      // its colors flipped (1 minus the color behind). The picture's see-through value is kept.
      return {
        ...base,
        main: oncePerPixel(
          new THREE.MeshBasicMaterial({
            color: "#ffffff",
            // Pure white, untouched by the scene's lighting curve, so the flip is exact.
            toneMapped: false,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.CustomBlending,
            blendEquation: THREE.AddEquation,
            blendSrc: THREE.OneMinusDstColorFactor,
            blendDst: THREE.ZeroFactor,
            blendEquationAlpha: THREE.AddEquation,
            blendSrcAlpha: THREE.ZeroFactor,
            blendDstAlpha: THREE.OneFactor,
          }),
        ),
      };
    case "frosted":
      // Thick frosted glass: blurs and bends what's behind, splits light into colors at
      // the edges, with a glossy, rainbow-tinted coat that catches the light.
      return {
        ...base,
        main: new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(CUBE_DRAWING.glassEdge),
          transmission: 1,
          roughness: 0.3,
          thickness: 0.6,
          ior: 1.5,
          dispersion: 8,
          attenuationColor: new THREE.Color(color),
          attenuationDistance: 2.5,
          clearcoat: 1,
          clearcoatRoughness: 0.03,
          iridescence: 1,
          iridescenceIOR: 1.35,
          iridescenceThicknessRange: [200, 600],
          specularIntensity: 1,
          envMap: glassRoom(gl),
          envMapIntensity: 1,
          metalness: 0,
        }),
      };
    case "rainbow":
      return { ...base, main: new THREE.MeshBasicMaterial() };
  }
}

const RING_RADIUS = 0.95;
const RING_WIDTH = 0.2;
const RING_HEAD_LENGTH = 0.5;
const RING_HEAD_HALF_WIDTH = 0.3;
const RING_SPAN = 1.5 * Math.PI; // three quarters of a circle

/** Shared by every rainbow arrow, so they all flow together. */
const RAINBOW_TIME = { value: 0 };
const RAINBOW_LEVEL = { value: 0 };

const RAINBOW_VERTEX = /* glsl */ `
  uniform int uWorld;
  varying vec3 vPos;
  void main() {
    vPos = uWorld == 1 ? (modelMatrix * vec4(position, 1.0)).xyz : position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/**
 * A smooth red-green-blue rainbow that flows toward the arrow's tip, its stripes
 * tilted 30 degrees from the way the arrow points.
 */
const RAINBOW_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform int uKind;
  uniform float uTurn;
  uniform vec3 uU;
  uniform vec3 uV;
  uniform vec3 uAxis;
  uniform float uRadius;
  varying vec3 vPos;
  const float COS30 = 0.8660254;
  const float SIN30 = 0.5;
  // Rainbow cycles per unit of length (an arrow shows two or three colors at once).
  const float STRIPES = 0.2;
  void main() {
    float along;
    float across;
    if (uKind == 0) {
      along = vPos.x;
      across = vPos.y;
    } else if (uKind == 1) {
      along = uTurn * atan(vPos.y, vPos.x) * ${RING_RADIUS.toFixed(3)};
      across = length(vPos.xy) - ${RING_RADIUS.toFixed(3)};
    } else {
      along = uTurn * atan(dot(vPos, uV), dot(vPos, uU)) * uRadius;
      across = dot(vPos, uAxis);
    }
    float phase = (along * COS30 + across * SIN30) * STRIPES - uTime;
    vec3 color = 0.5 + 0.5 * cos(6.2831853 * (phase + vec3(0.0, 0.3333, 0.6667)));
    gl_FragColor = vec4(color * (0.9 + 0.35 * uLevel), 1.0);
  }
`;

function makeRainbow(flow: RainbowFlow): THREE.ShaderMaterial {
  const arc = flow.kind === "arc" ? flow : null;
  return new THREE.ShaderMaterial({
    vertexShader: RAINBOW_VERTEX,
    fragmentShader: RAINBOW_FRAGMENT,
    uniforms: {
      uTime: RAINBOW_TIME,
      uLevel: RAINBOW_LEVEL,
      uWorld: { value: arc ? 1 : 0 },
      uKind: { value: flow.kind === "line" ? 0 : flow.kind === "ring" ? 1 : 2 },
      uTurn: { value: flow.kind === "line" ? 1 : flow.turn },
      uU: { value: new THREE.Vector3(...(arc?.u ?? [1, 0, 0])) },
      uV: { value: new THREE.Vector3(...(arc?.v ?? [0, 1, 0])) },
      uAxis: { value: new THREE.Vector3(...(arc?.axis ?? [0, 0, 1])) },
      uRadius: { value: arc?.radius ?? 1 },
    },
  });
}

/** The arrow look's materials. The rainbow flows (and brightens with music). */
function useArrowMaterials(color: string): ArrowMaterials {
  const look = useCubeSettings((s) => s.arrowLook);
  const clear = useCubeSettings((s) => s.arrowClear);
  const { gl, invalidate } = useThree();
  const mats = useMemo(() => makeArrowMaterials(look, clear, color, gl), [look, clear, color, gl]);
  useEffect(
    () => () => {
      mats.depth?.dispose();
      mats.main.dispose();
      mats.skeleton?.dispose();
    },
    [mats],
  );
  useFrame((_, delta) => {
    if (look !== "rainbow" || prefersReducedMotion()) return;
    const levels = groupLevels();
    flowRainbow(Math.min(delta, 0.1), Math.max(levels.corners, levels.edges, levels.centers));
    invalidate();
  });
  return mats;
}

function flowRainbow(seconds: number, level: number) {
  // One full trip through the rainbow every five seconds.
  RAINBOW_TIME.value = (RAINBOW_TIME.value + seconds / 5) % 1000;
  RAINBOW_LEVEL.value = level;
}

/** Moves points out by `d` on every side (a polygon's outline, `d` wider all round). */
function grow(points: THREE.Vector2[], d: number): THREE.Vector2[] {
  if (d === 0) return points;
  let area = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    area += p.x * q.y - q.x * p.y;
  });
  const out = area > 0 ? 1 : -1;
  const normal = (a: THREE.Vector2, b: THREE.Vector2) =>
    new THREE.Vector2(b.y - a.y, a.x - b.x).normalize().multiplyScalar(out);
  return points.map((p, i) => {
    const prev = points[(i + points.length - 1) % points.length]!;
    const next = points[(i + 1) % points.length]!;
    const n1 = normal(prev, p);
    const n2 = normal(p, next);
    // The corner moves along the middle of its two sides' normals, far enough to keep both
    // sides `d` away (capped at sharp tips).
    const miter = n1.clone().add(n2);
    const scale = Math.min(3, 2 / Math.max(miter.lengthSq(), 1e-6));
    return p.clone().add(miter.multiplyScalar(d * scale));
  });
}

/** A flat outline made thick, sitting where the flat arrow was. */
function extrude(
  shapes: THREE.Shape[],
  depth: number,
  sink: number,
  bevel = false,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: bevel ? depth - 0.05 : depth,
    bevelEnabled: bevel,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geometry.translate(0, 0, bevel ? -sink + 0.025 : -sink);
  return geometry;
}

/**
 * One flat-shaped arrow (a circle arrow or a straight one), in its look: a thick body,
 * its dark rim (solid), its edges (see-through), or a flat top that flips colors (inverted).
 */
function ArrowBody({
  shapes,
  flow,
  mats,
  outline,
}: {
  shapes: (grow: number) => THREE.Shape[];
  flow: RainbowFlow;
  mats: ArrowMaterials;
  outline: string;
}) {
  const look = mats.look;
  const geometries = useMemo(() => {
    const fill =
      look === "inverted"
        ? new THREE.ShapeGeometry(shapes(0), 12).translate(0, 0, ARROW_DEPTH - ARROW_SINK)
        : extrude(shapes(0), ARROW_DEPTH, ARROW_SINK, look === "frosted");
    return {
      fill,
      // The rim: wider all round, and just under the top, so the top shows the arrow's color.
      edge: look === "solid" ? extrude(shapes(RIM), ARROW_DEPTH - 0.015, ARROW_SINK + 0.005) : null,
      lines: look === "see-through" ? new THREE.EdgesGeometry(fill, 25) : null,
    };
  }, [shapes, look]);
  useEffect(
    () => () => {
      geometries.fill.dispose();
      geometries.edge?.dispose();
      geometries.lines?.dispose();
    },
    [geometries],
  );
  const rainbow = useMemo(() => (look === "rainbow" ? makeRainbow(flow) : null), [look, flow]);
  useEffect(() => () => rainbow?.dispose(), [rainbow]);
  return (
    <>
      {geometries.edge && (
        <mesh geometry={geometries.edge}>
          <meshBasicMaterial color={outline} />
        </mesh>
      )}
      {geometries.lines && mats.skeleton && (
        <lineSegments geometry={geometries.lines} material={mats.skeleton} renderOrder={2} />
      )}
      {mats.depth && <mesh geometry={geometries.fill} material={mats.depth} renderOrder={3} />}
      <mesh geometry={geometries.fill} material={rainbow ?? mats.main} renderOrder={4} />
    </>
  );
}

export function TurnArrow({
  move,
  style,
  color,
  outline,
}: {
  move: Move;
  style: ArrowStyle;
  color: string;
  outline: string;
}) {
  const placement = useMemo(() => arrowFor(move, style), [move, style]);
  const mats = useArrowMaterials(color);
  switch (placement.kind) {
    case "arc":
      return <ArcTurnArrow arc={placement} mats={mats} outline={outline} />;
    case "face":
      return (
        <>
          <FaceTurnArrow arrow={placement} mats={mats} outline={outline} />
          {placement.alsoStrip && (
            <StripTurnArrow placement={placement.alsoStrip} mats={mats} outline={outline} />
          )}
        </>
      );
    case "strip":
      return <StripTurnArrow placement={placement} mats={mats} outline={outline} />;
  }
}

/**
 * Flat shapes for a circular arrow lying in the XY plane, seen from +Z.
 * `turn` 1 goes counterclockwise, -1 clockwise. `rim` makes the outline, that much
 * wider on every side (including behind each head).
 */
function ringArrowShapes(turn: 1 | -1, double: boolean, rim: number): THREE.Shape[] {
  const headAngle = RING_HEAD_LENGTH / RING_RADIUS;
  const start = -Math.PI / 2 - turn * (Math.PI / 4);
  const end = start + turn * RING_SPAN;
  const tips = double ? [end, end - turn * headAngle * 0.8] : [end];
  const ringEnd = tips.at(-1)! - turn * headAngle;
  const at = (angle: number, radius: number) =>
    new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);

  const outer = RING_RADIUS + RING_WIDTH / 2 + rim;
  const inner = RING_RADIUS - RING_WIDTH / 2 - rim;
  const steps = 48;
  const first = start - turn * (rim / RING_RADIUS);
  const ring: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) ring.push(at(first + ((ringEnd - first) * i) / steps, outer));
  for (let i = steps; i >= 0; i--) ring.push(at(first + ((ringEnd - first) * i) / steps, inner));

  const heads = tips.map((tip) => {
    const base = tip - turn * headAngle;
    return new THREE.Shape(
      grow(
        [
          at(base, RING_RADIUS - RING_HEAD_HALF_WIDTH),
          at(tip, RING_RADIUS),
          at(base, RING_RADIUS + RING_HEAD_HALF_WIDTH),
        ],
        rim,
      ),
    );
  });
  return [new THREE.Shape(ring), ...heads];
}

/** A circular arrow on the face that turns. */
function FaceTurnArrow({
  arrow,
  mats,
  outline,
}: {
  arrow: FaceArrow;
  mats: ArrowMaterials;
  outline: string;
}) {
  const { turn, double } = arrow;
  const shapes = useMemo(() => (rim: number) => ringArrowShapes(turn, double, rim), [turn, double]);
  const flow = useMemo<RainbowFlow>(() => ({ kind: "ring", turn }), [turn]);
  const quaternion = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(...arrow.normal)),
    [arrow.normal],
  );
  return (
    <group position={arrow.center} quaternion={quaternion}>
      <ArrowBody shapes={shapes} flow={flow} mats={mats} outline={outline} />
    </group>
  );
}

const LINE_FLOW: RainbowFlow = { kind: "line" };

/** An arrow lying on the strip of stickers that moves. */
function StripTurnArrow({
  placement,
  mats,
  outline,
}: {
  placement: Extract<ReturnType<typeof arrowFor>, { kind: "strip" }>;
  mats: ArrowMaterials;
  outline: string;
}) {
  const { layers, double } = placement;
  const shapes = useMemo(() => {
    const width = layers === 2 ? 0.5 : 0.2;
    const head = layers === 2 ? 0.62 : 0.4;
    const v = (x: number, y: number) => new THREE.Vector2(x, y);
    const w = width / 2;
    return (rim: number) => {
      const body = new THREE.Shape(
        grow(
          [
            v(-1.05, -w),
            v(0.55, -w),
            v(0.55, -head),
            v(1.2, 0),
            v(0.55, head),
            v(0.55, w),
            v(-1.05, w),
          ],
          rim,
        ),
      );
      if (!double) return [body];
      return [body, new THREE.Shape(grow([v(0, -head), v(0.65, 0), v(0, head)], rim))];
    };
  }, [layers, double]);

  const quaternion = useMemo(() => {
    const x = new THREE.Vector3(...placement.direction);
    const z = new THREE.Vector3(...placement.normal);
    const y = new THREE.Vector3().crossVectors(z, x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }, [placement.direction, placement.normal]);

  return (
    <group position={placement.center} quaternion={quaternion}>
      <ArrowBody shapes={shapes} flow={LINE_FLOW} mats={mats} outline={outline} />
    </group>
  );
}

const ARC_TUBE = 0.1;
const ARC_HEAD_LENGTH = 0.6;
const ARC_HEAD_RADIUS = 0.28;
const ARC_OUTLINE = 0.035;
const UP = new THREE.Vector3(0, 1, 0);

/** A big curved arrow around the cube, for turning the whole cube. */
function ArcTurnArrow({
  arc,
  mats,
  outline,
}: {
  arc: ArcArrow;
  mats: ArrowMaterials;
  outline: string;
}) {
  const parts = useMemo(() => {
    const sign = arc.to > arc.from ? 1 : -1;
    const headAngle = ARC_HEAD_LENGTH / arc.radius;
    // The tube stops where the (last) head starts.
    const heads = arc.double ? [arc.to, arc.to - sign * headAngle * 0.9] : [arc.to];
    const tubeEnd = heads.at(-1)! - sign * headAngle * 0.5;
    const points: THREE.Vector3[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const angle = arc.from + ((tubeEnd - arc.from) * i) / steps;
      points.push(new THREE.Vector3(...arcPoint(arc, angle)));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geometries = [
      new THREE.TubeGeometry(curve, 64, ARC_TUBE, 10),
      new THREE.TubeGeometry(curve, 64, ARC_TUBE + ARC_OUTLINE, 10),
      new THREE.ConeGeometry(ARC_HEAD_RADIUS, ARC_HEAD_LENGTH, 20),
      new THREE.ConeGeometry(
        ARC_HEAD_RADIUS + ARC_OUTLINE * 1.6,
        ARC_HEAD_LENGTH + ARC_OUTLINE * 3,
        20,
      ),
    ] as const;
    const cones = heads.map((tip) => {
      // A cone's tip points along +y and its middle is at the origin.
      const middleAngle = tip - sign * headAngle * 0.5;
      const direction = new THREE.Vector3(...arcDirection(arc, middleAngle));
      return {
        position: new THREE.Vector3(...arcPoint(arc, middleAngle)),
        quaternion: new THREE.Quaternion().setFromUnitVectors(UP, direction),
      };
    });
    return { geometries, cones };
  }, [arc]);
  useEffect(() => () => parts.geometries.forEach((g) => g.dispose()), [parts]);
  const rainbow = useMemo(
    () =>
      mats.look === "rainbow"
        ? makeRainbow({
            kind: "arc",
            turn: arc.to > arc.from ? 1 : -1,
            u: arc.u,
            v: arc.v,
            axis: arc.axis,
            radius: arc.radius,
          })
        : null,
    [mats.look, arc],
  );
  useEffect(() => () => rainbow?.dispose(), [rainbow]);
  const main = rainbow ?? mats.main;

  const [tube, tubeEdge, cone, coneEdge] = parts.geometries;
  return (
    <group>
      {mats.outlined && (
        <mesh geometry={tubeEdge}>
          <meshBasicMaterial color={outline} side={THREE.BackSide} />
        </mesh>
      )}
      {mats.depth && <mesh geometry={tube} material={mats.depth} renderOrder={3} />}
      <mesh geometry={tube} material={main} renderOrder={4} />
      {parts.cones.map((c, i) => (
        <group key={i} position={c.position} quaternion={c.quaternion}>
          {mats.outlined && (
            <mesh geometry={coneEdge}>
              <meshBasicMaterial color={outline} side={THREE.BackSide} />
            </mesh>
          )}
          {mats.depth && <mesh geometry={cone} material={mats.depth} renderOrder={3} />}
          <mesh geometry={cone} material={main} renderOrder={4} />
        </group>
      ))}
    </group>
  );
}
