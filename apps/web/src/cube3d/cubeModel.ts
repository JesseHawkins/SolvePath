/**
 * The cube as three.js objects: the 27 pieces with their stickers and marks, how each look is
 * painted, and the UV look's dance. Plain functions, because the React lint forbids changing
 * three.js objects inside a component.
 */
import * as THREE from "three";
import {
  CUBE_BODY_COLOR,
  colorAt,
  STICKERS,
  type CubeProfile,
  type CubeState,
  type Vec3,
} from "@solvepath/cube-core";
import { type CubeLook } from "../settings/cubeSettings";
import { CUBE_DRAWING } from "../theme/tokens";
import { markColorHex, type Mark, type Marks } from "./marks";
import { BAND_COUNT, groupLevel, readBands, useSound } from "./sound";
import { prefersReducedMotion } from "./device";

/** How dark the still layers are while a move is shown. */
export const DIM = 0.4;
/** The way a flat shape faces before it is turned onto the cube. */
export const Z = new THREE.Vector3(0, 0, 1);

/** Draws one mark (a ring, stripes, or a dot) as a picture to lay on a sticker. */
function markTexture(mark: Mark): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const color = markColorHex(mark.color);
  const edge = mark.color === "black" ? CUBE_DRAWING.markEdgeLight : CUBE_DRAWING.markEdge;
  const box = (inset: number) => {
    ctx.beginPath();
    ctx.roundRect(inset, inset, size - 2 * inset, size - 2 * inset, 22);
  };
  const ringWidth = mark.pattern === "ring" ? 18 : 11;
  box(4 + ringWidth / 2);
  ctx.lineWidth = ringWidth + 8;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.lineWidth = ringWidth;
  ctx.strokeStyle = color;
  ctx.stroke();
  if (mark.pattern === "stripes") {
    ctx.save();
    box(14);
    ctx.clip();
    for (let k = -size; k < size * 2; k += 30) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k - size, size);
      ctx.lineWidth = 14;
      ctx.strokeStyle = edge;
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.restore();
  } else if (mark.pattern === "dot") {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 26, 0, Math.PI * 2);
    ctx.fillStyle = edge;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 21, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A rounded outline the size of a sticker, for the wireframe look. */
function roundedOutline(size: number, radius: number, width: number): THREE.ShapeGeometry {
  const path = (h: number, r: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-h + r, -h);
    shape.lineTo(h - r, -h);
    shape.quadraticCurveTo(h, -h, h, -h + r);
    shape.lineTo(h, h - r);
    shape.quadraticCurveTo(h, h, h - r, h);
    shape.lineTo(-h + r, h);
    shape.quadraticCurveTo(-h, h, -h, h - r);
    shape.lineTo(-h, -h + r);
    shape.quadraticCurveTo(-h, -h, -h + r, -h);
    return shape;
  };
  const outer = path(size / 2, radius);
  outer.holes.push(path(size / 2 - width, Math.max(0.01, radius - width)));
  return new THREE.ShapeGeometry(outer, 4);
}

/** The UV look: which sound band lights each side (low notes on U, high on B). */
const SIDE_BANDS = [2, 7, 13, 20, 28, 37];
const RING_BARS = BAND_COUNT * 2;
const BAR_RADIUS = 2.3;
const BAR_LONGEST = 0.65;

/** The cube's three.js objects: 26 plastic bodies and 54 stickers, each with a home transform. */
export function buildCube() {
  const group = new THREE.Group();
  const bodyGeometry = new THREE.BoxGeometry(0.97, 0.97, 0.97);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: CUBE_BODY_COLOR, roughness: 0.7 });
  const bodies: THREE.Mesh[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const mesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
        mesh.position.set(x, y, z);
        mesh.userData = {
          cubie: [x, y, z],
          home: mesh.position.clone(),
          homeQ: new THREE.Quaternion(),
        };
        bodies.push(mesh);
        group.add(mesh);
      }
    }
  }
  // Edges of each piece, for the glass, wireframe, and UV looks. They ride with the piece.
  const edgeGeometry = new THREE.EdgesGeometry(bodyGeometry);
  const edgeMaterial = new THREE.LineBasicMaterial({ transparent: true });
  for (const body of bodies) {
    const lines = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    lines.visible = false;
    body.add(lines);
  }
  const stickerGeometry = roundedSquare(0.86, 0.13);
  const outlineGeometry = roundedOutline(0.86, 0.13, 0.09);
  const markGeometry = new THREE.PlaneGeometry(0.98, 0.98);
  const stickers = STICKERS.map((s) => {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.45 });
    const mesh = new THREE.Mesh(stickerGeometry, material);
    // The mark on this sticker (if any), just above it.
    const mark = new THREE.Mesh(
      markGeometry,
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    mark.position.z = 0.006;
    mark.visible = false;
    mark.renderOrder = 2;
    mesh.add(mark);
    const n = new THREE.Vector3(...s.normal);
    mesh.position.set(...s.cubie).addScaledVector(n, 0.488);
    mesh.quaternion.setFromUnitVectors(Z, n);
    mesh.userData = {
      sticker: s.index,
      cubie: s.cubie,
      home: mesh.position.clone(),
      homeQ: mesh.quaternion.clone(),
    };
    group.add(mesh);
    return mesh;
  });
  // The UV look's ring of sound bars, around the cube and facing the camera.
  const bars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 0.02),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    RING_BARS,
  );
  const barColor = new THREE.Color();
  for (let i = 0; i < RING_BARS; i++) {
    bars.setColorAt(i, barColor.setHSL((i / RING_BARS + 0.75) % 1, 1, 0.55));
  }
  bars.visible = false;
  return {
    group,
    bodies,
    stickers,
    bars,
    bodyGeometry,
    bodyMaterial,
    edgeGeometry,
    edgeMaterial,
    stickerGeometry,
    outlineGeometry,
    markGeometry,
  };
}
type CubeParts = ReturnType<typeof buildCube>;

/** One picture per kind of mark, made when first needed. */
export function markTextureFrom(textures: Map<string, THREE.CanvasTexture>, mark: Mark) {
  const key = `${mark.color}/${mark.pattern}`;
  const known = textures.get(key);
  if (known) return known;
  const made = markTexture(mark);
  textures.set(key, made);
  return made;
}

/** Sets what the plastic, the stickers, and the edges are made of. */
export function applyLook(cube: CubeParts, look: CubeLook) {
  const body = cube.bodyMaterial;
  const showBodies =
    look === "standard" || look === "white-core" || look === "glass" || look === "uv";
  body.color.set(
    look === "white-core"
      ? CUBE_DRAWING.whiteCore
      : look === "glass"
        ? CUBE_DRAWING.glass
        : look === "uv"
          ? CUBE_DRAWING.uvBody
          : CUBE_BODY_COLOR,
  );
  body.transparent = look === "glass";
  body.opacity = look === "glass" ? 0.14 : 1;
  body.depthWrite = look !== "glass";
  body.roughness = look === "glass" ? 0.05 : look === "white-core" ? 0.5 : 0.7;
  body.needsUpdate = true;
  const edges = look === "glass" || look === "wireframe" || look === "uv";
  cube.edgeMaterial.color.set(
    look === "glass"
      ? CUBE_DRAWING.glassEdge
      : look === "uv"
        ? CUBE_DRAWING.uvEdge
        : CUBE_DRAWING.wire,
  );
  cube.edgeMaterial.opacity = look === "glass" ? 0.35 : 0.85;
  for (const b of cube.bodies) {
    b.visible = showBodies || edges;
    // Without a core, only the edge lines of a piece are drawn.
    b.material = showBodies ? body : [];
    (b.children[0] as THREE.LineSegments).visible = edges;
  }
  for (const sticker of cube.stickers) {
    const m = sticker.material;
    sticker.geometry = look === "wireframe" ? cube.outlineGeometry : cube.stickerGeometry;
    // Through glass and wire you see the far stickers from behind, so draw both sides.
    // With no plastic, only their fronts: the far side stays clear.
    m.side = look === "glass" || look === "wireframe" ? THREE.DoubleSide : THREE.FrontSide;
    m.transparent = look === "glass";
    m.opacity = look === "glass" ? 0.85 : 1;
    m.roughness = look === "glass" ? 0.1 : 0.45;
    m.needsUpdate = true;
  }
  cube.bars.visible = look === "uv";
  if (look !== "uv") {
    wigglePieces(cube, new Float32Array(BAND_COUNT), 0, 0);
    useSound.getState().stop();
  }
}

/** Colors every sticker for this state, and puts each mark on its sticker. */
export function paint(
  cube: CubeParts,
  shown: CubeState,
  profile: CubeProfile,
  highlighted: ((cubie: Vec3) => boolean) | null,
  marks: Marks,
  look: CubeLook,
  textureFor: (mark: Mark) => THREE.CanvasTexture,
) {
  const color = new THREE.Color();
  for (const mesh of cube.stickers) {
    const { sticker, cubie } = mesh.userData as { sticker: number; cubie: Vec3 };
    const face = colorAt(shown, sticker);
    color.set(profile.displayColors[profile.scheme[face]]);
    if (highlighted && !highlighted(cubie)) color.multiplyScalar(DIM);
    // The UV look: dark stickers that glow in their own color.
    mesh.material.color.copy(color).multiplyScalar(look === "uv" ? 0.15 : 1);
    mesh.material.emissive.copy(look === "uv" ? color : new THREE.Color(0, 0, 0));
    // The mark belongs to the sticker now here (its number), so it moves with the piece.
    const mark = marks[shown[sticker]!];
    const overlay = mesh.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    overlay.visible = mark !== undefined;
    if (mark) {
      const tx = textureFor(mark);
      if (overlay.material.map !== tx) {
        overlay.material.map = tx;
        overlay.material.needsUpdate = true;
      }
    }
  }
}

const BAR_MATRIX = new THREE.Matrix4();
/** How far a piece pushes out, and how far it tips, at full sound (cubie widths, radians). */
const WIGGLE_PUSH = 0.16;
const WIGGLE_TILT = 0.16;
const WIGGLE_Q = new THREE.Quaternion();
const WIGGLE_AXIS = new THREE.Vector3();
const WIGGLE_CENTER = new THREE.Vector3();
const WIGGLE_LEVELS = new Map<number, number>();

/**
 * The UV look: each piece (its plastic and its stickers together) pushes out
 * from the middle and tips a little, each in its own way, with the music.
 * `amount` 0 puts every piece back home. A turn that's playing sets its own
 * pieces again right after this (that frame runs later), so turns stay clear.
 */
function wigglePieces(cube: CubeParts, bands: Float32Array, amount: number, time: number) {
  // Corners have 3 stickers, edges 2, centers 1.
  WIGGLE_LEVELS.set(3, amount * groupLevel(bands, "corners"));
  WIGGLE_LEVELS.set(2, amount * groupLevel(bands, "edges"));
  WIGGLE_LEVELS.set(1, amount * groupLevel(bands, "centers"));
  for (const m of [...cube.bodies, ...cube.stickers]) {
    const { cubie, home, homeQ } = m.userData as {
      cubie: Vec3;
      home: THREE.Vector3;
      homeQ: THREE.Quaternion;
    };
    const kind = cubie.filter((v) => v !== 0).length;
    const level = WIGGLE_LEVELS.get(kind) ?? 0;
    // Each piece gets its own tipping direction and rhythm, from where it sits.
    const seed = cubie[0] * 7 + cubie[1] * 13 + cubie[2] * 29;
    WIGGLE_AXIS.set(Math.sin(seed), Math.cos(seed * 1.7), Math.sin(seed * 2.3)).normalize();
    WIGGLE_Q.setFromAxisAngle(WIGGLE_AXIS, WIGGLE_TILT * level * Math.sin(time * 9 + seed));
    WIGGLE_CENTER.set(...cubie);
    // Turn about the piece's own middle, then push it out from the cube's middle.
    m.position
      .copy(home)
      .sub(WIGGLE_CENTER)
      .applyQuaternion(WIGGLE_Q)
      .add(WIGGLE_CENTER)
      .addScaledVector(WIGGLE_CENTER.normalize(), WIGGLE_PUSH * level);
    m.quaternion.copy(WIGGLE_Q).multiply(homeQ);
  }
}

/** One frame of the UV look. True if it should keep moving. */
export function animateUv(
  cube: CubeParts,
  bands: Float32Array,
  facing: THREE.Quaternion,
  time: number,
) {
  const listening = readBands(bands);
  const still = prefersReducedMotion();
  if (!listening) {
    // No sound: a slow, gentle wave (or none, for reduced motion).
    for (let b = 0; b < BAND_COUNT; b++) {
      bands[b] = still ? 0.25 : 0.25 + 0.2 * Math.sin(time * 1.3 + b * 0.35);
    }
  }
  wigglePieces(cube, bands, still ? 0 : 1, time);
  for (const mesh of cube.stickers) {
    const { sticker } = mesh.userData as { sticker: number };
    mesh.material.emissiveIntensity = 0.3 + 1.4 * bands[SIDE_BANDS[Math.floor(sticker / 9)]!]!;
  }
  // Bars all the way round: low notes at the bottom, going up both sides.
  cube.bars.quaternion.copy(facing);
  for (let i = 0; i < RING_BARS; i++) {
    const side = i < BAND_COUNT ? 1 : -1;
    const band = i < BAND_COUNT ? i : i - BAND_COUNT;
    const length = 0.04 + BAR_LONGEST * bands[band]!;
    const angle = -Math.PI / 2 + side * (band + 0.5) * (Math.PI / BAND_COUNT);
    const r = BAR_RADIUS + length / 2;
    BAR_MATRIX.compose(
      new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, 0),
      new THREE.Quaternion().setFromAxisAngle(Z, angle - Math.PI / 2),
      new THREE.Vector3(0.07, length, 1),
    );
    cube.bars.setMatrixAt(i, BAR_MATRIX);
  }
  cube.bars.instanceMatrix.needsUpdate = true;
  return listening || !still;
}

function roundedSquare(size: number, radius: number): THREE.ShapeGeometry {
  const h = size / 2;
  const r = radius;
  const shape = new THREE.Shape();
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ShapeGeometry(shape, 4);
}
