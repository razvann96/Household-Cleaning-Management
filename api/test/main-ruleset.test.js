import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("the main ruleset requires the CI jobs and a pull request", () => {
  const ruleset = JSON.parse(read("../../.github/rulesets/main.json"));
  const workflow = read("../../.github/workflows/ci.yml");

  const afterJobs = workflow.slice(workflow.search(/^jobs:\s*$/m));
  const jobIds = [...afterJobs.matchAll(/^ {2}([a-z0-9_-]+):\s*$/gm)].map(
    (match) => match[1],
  );

  const rule = (type) => ruleset.rules.find((item) => item.type === type);
  const checks = rule("required_status_checks").parameters;
  const contexts = checks.required_status_checks.map((item) => item.context);

  assert.equal(ruleset.name, "main");
  assert.deepEqual(ruleset.conditions.ref_name.include, ["refs/heads/main"]);
  assert.equal(ruleset.enforcement, "active");
  assert.deepEqual([...contexts].sort(), [...jobIds].sort());
  assert.ok(jobIds.length > 0, "ci.yml has jobs");
  assert.equal(checks.strict_required_status_checks_policy, true);
  assert.equal(
    rule("pull_request").parameters.required_approving_review_count,
    0,
  );
  assert.ok(rule("deletion"));
  assert.ok(rule("non_fast_forward"));
  assert.deepEqual(ruleset.bypass_actors, [
    { actor_id: 5, actor_type: "RepositoryRole", bypass_mode: "always" },
  ]);
});
