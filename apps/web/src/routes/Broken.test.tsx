import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import "../i18n";
import { Broken } from "./Broken";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Crash(): never {
  throw new Error("a page that crashes");
}

it("takes the place of a page that crashes, with a way on", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const router = createMemoryRouter([
    { errorElement: <Broken />, children: [{ index: true, element: <Crash /> }] },
  ]);
  render(<RouterProvider router={router} />);
  expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
  expect(screen.getByRole("button", { name: "Load it again" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Go home" }).getAttribute("href")).toBe("/");
});
