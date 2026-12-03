---
name: task-testing
description: Verifies the reviewed task on the current branch. Runs the whole test suite and the tests listed in the plan, checks every acceptance criterion of the scope, uses the running software in exploratory checks and writes work/<slug>/test-report.md with a pass or fail verdict. Use after task-code-review approved the code.
disable-model-invocation: true
---

This skill lives in `.agents/skills/task-testing/`, copied unchanged from the course workflow; this file only points Claude Code to it.

Read `.agents/skills/task-testing/SKILL.md` and follow it exactly. Paths in it, such as `assets/...`, are relative to `.agents/skills/task-testing/`.

User input: $ARGUMENTS
