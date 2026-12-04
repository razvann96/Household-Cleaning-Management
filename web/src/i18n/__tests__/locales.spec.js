import { describe, expect, it } from "vitest";
import en from "../en.json";
import ro from "../ro.json";

function flattenKeys(messages, prefix = "") {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? flattenKeys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("translation files", () => {
  it("have the same keys in Romanian and English", () => {
    expect(flattenKeys(en).sort()).toEqual(flattenKeys(ro).sort());
  });
});
