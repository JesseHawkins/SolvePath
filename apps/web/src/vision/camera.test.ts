import { beforeEach, describe, expect, it } from "vitest";
import { CAMERA_KEY, cameraConstraints, isCameraChoice, savedCameraChoice } from "./camera";

describe("camera choice", () => {
  beforeEach(() => localStorage.clear());

  it("asks for the camera facing you, or the back one, without insisting", () => {
    expect(cameraConstraints("front").facingMode).toEqual({ ideal: "user" });
    expect(cameraConstraints("back").facingMode).toEqual({ ideal: "environment" });
  });

  it("insists on a camera picked by name", () => {
    const c = cameraConstraints("device:abc123");
    expect(c.deviceId).toEqual({ exact: "abc123" });
    expect(c.facingMode).toBeUndefined();
  });

  it("starts with the front camera, and keeps a saved choice it understands", () => {
    expect(savedCameraChoice()).toBe("front");
    localStorage.setItem(CAMERA_KEY, "back");
    expect(savedCameraChoice()).toBe("back");
    localStorage.setItem(CAMERA_KEY, "sideways");
    expect(savedCameraChoice()).toBe("front");
    expect(isCameraChoice("device:")).toBe(false);
  });
});
