import { expect, it } from "vitest";
import { eventTime } from "./useTimer";

it("uses the event's own time if a slow page hears of it late", () => {
  expect(eventTime(1000, 1800)).toBe(1000);
});

it("uses the time now for a stamp from another clock", () => {
  expect(eventTime(1_700_000_000_000, 1800)).toBe(1800);
  expect(eventTime(3, 60_000)).toBe(60_000);
});
