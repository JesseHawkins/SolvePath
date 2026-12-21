/** A scan always uses the camera and the cube picked now. */
import { DEFAULT_PROFILE } from "@solvepath/cube-core";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../i18n";
import { useProfiles } from "../settings/profiles";
import { Scan } from "./Scan";

const fake = vi.hoisted(() => ({
  deviceId: "front",
  frame: () => Promise.resolve(),
  broken: () => {},
  startCornerScan: vi.fn((_: { profile: { id: string } }) => Promise.resolve()),
}));
vi.mock("../vision/useVisionWorker", () => {
  const api = { startCornerScan: fake.startCornerScan, cornerFrame: () => Promise.resolve(null) };
  const vision = () => api;
  return { useVisionWorker: () => vision };
});
vi.mock("../scan/GripLesson", () => ({
  GripLesson: () => null,
  LESSON_SEEN_KEY: "solvepath.scan.lessonSeen",
}));
vi.mock("../vision/camera", async (original) => ({
  ...(await original<object>()),
  grabFrame: () => Promise.resolve({}),
  useCamera: () => ({
    attachVideo: () => {},
    video: null,
    status: "on",
    deviceId: fake.deviceId,
    facing: "user",
    choice: "front",
    cameras: [],
    choose: () => {},
    start: () => {},
  }),
  useFramePump: (_: unknown, __: boolean, onFrame: typeof fake.frame, onBroken: () => void) => {
    fake.frame = onFrame;
    fake.broken = onBroken;
  },
}));

const page = (
  <MemoryRouter>
    <Scan />
  </MemoryRouter>
);
const frame = () => act(() => fake.frame());

beforeEach(() => {
  fake.deviceId = "front";
  fake.startCornerScan.mockClear();
  localStorage.setItem("solvepath.scan.lessonSeen", "true");
});
afterEach(() => {
  cleanup();
  useProfiles.setState({ profiles: [], activeId: DEFAULT_PROFILE.id });
});

it("starts one scan, however many pictures come", async () => {
  render(page);
  await frame();
  await frame();
  expect(fake.startCornerScan).toHaveBeenCalledTimes(1);
});

it("starts over when the camera changes", async () => {
  const { rerender } = render(page);
  await frame();
  fake.deviceId = "back";
  rerender(
    <MemoryRouter>
      <Scan />
    </MemoryRouter>,
  );
  await frame();
  expect(fake.startCornerScan).toHaveBeenCalledTimes(2);
});

it("starts over when another cube is picked", async () => {
  render(page);
  await frame();
  act(() => {
    useProfiles.setState({ profiles: [{ ...DEFAULT_PROFILE, id: "mine" }], activeId: "mine" });
  });
  await frame();
  expect(fake.startCornerScan).toHaveBeenCalledTimes(2);
  expect(fake.startCornerScan.mock.lastCall![0].profile.id).toBe("mine");
});

it("offers to scan again when reading breaks", () => {
  render(page);
  act(() => fake.broken());
  expect(screen.getByRole("alert").textContent).toBeTruthy();
  expect(screen.getByRole("button", { name: "Scan again" })).toBeTruthy();
});
