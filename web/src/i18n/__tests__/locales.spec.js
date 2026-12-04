import { describe, expect, it } from "vitest";

const localeFiles = import.meta.glob("../locales/*/*.json", {
  eager: true,
  import: "default",
});

function flattenKeys(messages, prefix = "") {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? flattenKeys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

function filesByFeature(files) {
  const features = {};
  for (const [path, content] of Object.entries(files)) {
    const [, feature, locale] = path.match(/\/locales\/(\w+)\/(\w+)\.json$/);
    features[feature] = { ...features[feature], [locale]: content };
  }
  return features;
}

describe("translation files", () => {
  const features = Object.entries(filesByFeature(localeFiles));

  it("exist for at least one feature", () => {
    expect(features.length).toBeGreaterThan(0);
  });

  it.each(features)(
    "of feature %s have the same keys in Romanian and English, under one key named after the feature",
    (feature, { ro, en }) => {
      expect(ro).toBeDefined();
      expect(en).toBeDefined();
      expect(Object.keys(ro)).toEqual([feature]);
      expect(Object.keys(en)).toEqual([feature]);
      expect(flattenKeys(en).sort()).toEqual(flattenKeys(ro).sort());
    },
  );
});
