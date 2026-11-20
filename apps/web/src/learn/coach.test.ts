import { COACH_RULES } from "@solvepath/learning";
import { describe, expect, it } from "vitest";
import { FEATURE_IDS } from "../guide/registry";
import { en } from "../i18n/en";
import { whyParams } from "./Coach";

const rules = en.learn.coach.rules as Record<
  string,
  { title: string; reason: string; why: string }
>;
const holes = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!);

describe("the Coach's rules", () => {
  it.each(COACH_RULES.map((r) => [r.id]))("%s has words and a Guide entry", (id) => {
    expect(rules[id]).toBeDefined();
    expect(FEATURE_IDS).toContain(`coach.${id}`);
  });

  it.each(COACH_RULES.map((r) => [r.id]))("%s fills in every number in Why?", (id) => {
    const params = whyParams(id);
    for (const name of holes(rules[id]!.why)) expect(params).toHaveProperty(name);
  });

  it("has no words for rules that don't exist", () => {
    expect(Object.keys(rules).sort()).toEqual(COACH_RULES.map((r) => r.id).sort());
  });
});
