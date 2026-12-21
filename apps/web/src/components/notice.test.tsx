import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import "../i18n";
import { Notice } from "./Notice";
import { tellIfFails } from "./notice";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("says so when something fails, until it's closed", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<Notice />);
  tellIfFails(Promise.resolve());
  await act(() => Promise.resolve());
  expect(screen.getByRole("alert").textContent).toBe("");
  tellIfFails(Promise.reject(new Error("no room to save")));
  await act(() => Promise.resolve());
  expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.getByRole("alert").textContent).toBe("");
});
