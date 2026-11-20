/**
 * Lesson scenes: how-to pictures made with the 3D cube (the grip lesson, and later
 * ones). A lesson shows everything its words say, not just the cube: a cartoon hand
 * holding it, the phone it's held up to, and a soft, out-of-focus room behind them,
 * so the picture has depth.
 *
 * Positions are in the cube's units (the cube is 3 wide, centered at 0), in the
 * user's frame (x right, y up, z toward the user).
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { LESSON_DRAWING } from "../theme/tokens";

export type Vec3 = readonly [number, number, number];

/** Where a lesson's camera stands, what it looks at, and which way is up for it. */
export interface LessonCamera {
  position: Vec3;
  target: Vec3;
  up: Vec3;
}

const v = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);

/** The out-of-focus room: a warm wall with blurred lamps and windows, drawn once. */
function roomTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, LESSON_DRAWING.roomTop);
  wall.addColorStop(1, LESSON_DRAWING.roomBottom);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  // A fixed pattern (the same every time), not random: the lesson looks the same for everyone.
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lights = LESSON_DRAWING.roomLights;
  for (let i = 0; i < 46; i++) {
    const x = next() * w;
    // More lights higher up (lamps, a window), fewer near the floor.
    const y = next() ** 1.6 * h * 0.85;
    const r = 18 + next() ** 2 * 90;
    const color = lights[Math.floor(next() * lights.length)]!;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    const alpha = 0.12 + next() * 0.3;
    glow.addColorStop(0, hexAlpha(color, alpha));
    glow.addColorStop(0.7, hexAlpha(color, alpha * 0.8));
    glow.addColorStop(1, hexAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Puts the room behind the scene, and points the lesson's camera. */
export function LessonStage({ camera: view }: { camera: LessonCamera }) {
  const { scene, camera, invalidate } = useThree();
  const room = useMemo(() => roomTexture(), []);
  useEffect(() => {
    setBackground(scene, room);
    return () => {
      setBackground(scene, null);
      room.dispose();
    };
  }, [scene, room]);
  useEffect(() => {
    aim(camera, view);
    invalidate();
  }, [camera, view, invalidate]);
  return null;
}

function setBackground(scene: THREE.Scene, texture: THREE.Texture | null) {
  scene.background = texture;
}

function aim(camera: THREE.Camera, view: LessonCamera) {
  camera.up.copy(v(view.up));
  camera.position.copy(v(view.position));
  camera.lookAt(v(view.target));
}

/** The phone's screen: dark, with the scan's hexagon guide on it. */
function screenTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = LESSON_DRAWING.phoneScreen;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = LESSON_DRAWING.phoneGuide;
  ctx.lineWidth = 8;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    const x = w / 2 + Math.cos(a) * 90;
    const y = h * 0.45 + Math.sin(a) * 90;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const PHONE_W = 2.0;
const PHONE_H = 4.1;
const PHONE_D = 0.22;

function buildPhone() {
  const group = new THREE.Group();
  const bodyGeometry = new RoundedBoxGeometry(PHONE_W, PHONE_H, PHONE_D, 4, 0.22);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: LESSON_DRAWING.phoneBody,
    roughness: 0.4,
    metalness: 0.2,
  });
  group.add(new THREE.Mesh(bodyGeometry, bodyMaterial));
  const screen = screenTexture();
  const screenGeometry = new THREE.PlaneGeometry(PHONE_W * 0.88, PHONE_H * 0.9);
  const screenMaterial = new THREE.MeshBasicMaterial({ map: screen, toneMapped: false });
  const face = new THREE.Mesh(screenGeometry, screenMaterial);
  face.position.z = PHONE_D / 2 + 0.005;
  group.add(face);
  // The front camera, at the top of the screen.
  const lensGeometry = new THREE.CircleGeometry(0.09, 20);
  const lensMaterial = new THREE.MeshBasicMaterial({ color: LESSON_DRAWING.phoneLens });
  const lens = new THREE.Mesh(lensGeometry, lensMaterial);
  lens.position.set(0, PHONE_H * 0.43, PHONE_D / 2 + 0.01);
  group.add(lens);
  const dispose = () => {
    for (const x of [bodyGeometry, bodyMaterial, screen, screenGeometry, screenMaterial]) {
      x.dispose();
    }
    lensGeometry.dispose();
    lensMaterial.dispose();
  };
  return { group, dispose };
}

function placeFacing(group: THREE.Object3D, at: Vec3, toward: Vec3, up: Vec3) {
  group.position.copy(v(at));
  group.up.copy(v(up));
  group.lookAt(v(toward));
}

/** A phone standing at `at`, its screen (and front camera) facing `toward`. */
export function LessonPhone({ at, toward, up }: { at: Vec3; toward: Vec3; up: Vec3 }) {
  const phone = useMemo(() => buildPhone(), []);
  useEffect(() => () => phone.dispose(), [phone]);
  useEffect(() => placeFacing(phone.group, at, toward, up), [phone, at, toward, up]);
  return <primitive object={phone.group} />;
}

/** A cartoon hand: a round palm, fingers ending on the given spots, and an arm in a sleeve. */
export interface HandPose {
  /** The middle of the palm. */
  palm: Vec3;
  /** Where each fingertip rests (thumb first): on the cube's sides. */
  tips: readonly Vec3[];
  /** Where the arm goes, from the palm (toward the person). */
  arm: Vec3;
}

const FINGER_RADIUS = 0.19;
const PALM_RADIUS = 0.62;

function buildHand(pose: HandPose) {
  const material = new THREE.MeshStandardMaterial({ color: LESSON_DRAWING.skin, roughness: 0.75 });
  const sleeveMaterial = new THREE.MeshStandardMaterial({
    color: LESSON_DRAWING.sleeve,
    roughness: 0.9,
  });
  const geometries: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material, at?: THREE.Vector3) => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, m);
    if (at) mesh.position.copy(at);
    group.add(mesh);
    return mesh;
  };
  const palm = v(pose.palm);
  const palmMesh = add(new THREE.SphereGeometry(PALM_RADIUS, 24, 16), material, palm);
  palmMesh.scale.set(1, 1, 0.75);
  palmMesh.lookAt(new THREE.Vector3().addVectors(palm, v(pose.arm)));
  for (const [i, tip] of pose.tips.entries()) {
    const end = v(tip);
    const toward = new THREE.Vector3().subVectors(end, palm).normalize();
    const knuckle = palm.clone().addScaledVector(toward, PALM_RADIUS * 0.8);
    // Fingers bow out, away from the cube, like they're curled around it.
    const away = new THREE.Vector3().subVectors(knuckle, end).normalize();
    const bend = new THREE.Vector3()
      .addVectors(knuckle, end)
      .multiplyScalar(0.5)
      .addScaledVector(palm.clone().sub(end).normalize(), 0.25)
      .addScaledVector(away, 0.1);
    const curve = new THREE.QuadraticBezierCurve3(knuckle, bend, end);
    const radius = i === 0 ? FINGER_RADIUS * 1.15 : FINGER_RADIUS;
    add(new THREE.TubeGeometry(curve, 16, radius, 12, false), material);
    add(new THREE.SphereGeometry(radius, 16, 12), material, end);
  }
  // The arm, then a sleeve.
  const arm = v(pose.arm);
  const wrist = palm.clone().addScaledVector(arm.clone().normalize(), PALM_RADIUS * 0.6);
  const elbow = palm.clone().add(arm);
  const armMesh = add(
    new THREE.CylinderGeometry(0.4, 0.46, wrist.distanceTo(elbow), 20),
    material,
    wrist.clone().add(elbow).multiplyScalar(0.5),
  );
  armMesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    elbow.clone().sub(wrist).normalize(),
  );
  const cuffStart = wrist.clone().lerp(elbow, 0.45);
  const sleeve = add(
    new THREE.CylinderGeometry(0.56, 0.62, cuffStart.distanceTo(elbow) * 1.4, 20),
    sleeveMaterial,
    cuffStart.clone().lerp(elbow, 0.7),
  );
  sleeve.quaternion.copy(armMesh.quaternion);
  const dispose = () => {
    for (const g of geometries) g.dispose();
    material.dispose();
    sleeveMaterial.dispose();
  };
  return { group, dispose };
}

/** How far the hand moves back when it lets go. */
const LET_GO = 1.6;
/** How fast it moves (share of the way per second, roughly). */
const HAND_SPEED = 5;

function moveHand(group: THREE.Object3D, away: THREE.Vector3, amount: number) {
  group.position.copy(away).multiplyScalar(amount * LET_GO);
}

/**
 * A cartoon hand holding the cube (`holding`), or let go and moved back along `away`.
 * It glides between the two.
 */
export function LessonHand({
  pose,
  holding,
  away,
}: {
  pose: HandPose;
  holding: boolean;
  away: Vec3;
}) {
  const hand = useMemo(() => buildHand(pose), [pose]);
  useEffect(() => () => hand.dispose(), [hand]);
  const direction = useMemo(() => v(away).normalize(), [away]);
  const amount = useRef(holding ? 0 : 1);
  const { invalidate } = useThree();
  useEffect(() => invalidate(), [holding, invalidate]);
  useFrame((_, delta) => {
    const goal = holding ? 0 : 1;
    const gap = goal - amount.current;
    if (Math.abs(gap) < 0.002) {
      if (amount.current !== goal) {
        amount.current = goal;
        moveHand(hand.group, direction, goal);
      }
      return;
    }
    amount.current += gap * Math.min(1, delta * HAND_SPEED);
    moveHand(hand.group, direction, amount.current);
    invalidate();
  });
  return <primitive object={hand.group} />;
}
