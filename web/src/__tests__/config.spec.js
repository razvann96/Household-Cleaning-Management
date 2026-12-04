import { describe, expect, it } from "vitest";
import { getHouseholdId } from "../config.js";

describe("getHouseholdId", () => {
  it("returns the trimmed household ID from the environment", () => {
    expect(getHouseholdId({ VITE_DEMO_HOUSEHOLD_ID: "  h1 " })).toBe("h1");
  });

  it.each([
    {},
    { VITE_DEMO_HOUSEHOLD_ID: "   " },
    { VITE_DEMO_HOUSEHOLD_ID: 5 },
  ])(
    "returns null when the variable is missing, blank or not a string (%j)",
    (env) => {
      expect(getHouseholdId(env)).toBeNull();
    },
  );
});
