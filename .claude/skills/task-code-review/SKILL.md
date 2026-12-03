---
name: task-code-review
description: Reviews the code on the current task branch against its approved plan, the coding standards and the security rules, and writes work/<slug>/review.md with findings and a verdict, approved or changes-requested. Use after task-development finished, including after a fix round.
disable-model-invocation: true
---

This skill lives in `.agents/skills/task-code-review/`, copied unchanged from the course workflow; this file only points Claude Code to it.

Read `.agents/skills/task-code-review/SKILL.md` and follow it exactly. Paths in it, such as `assets/...`, are relative to `.agents/skills/task-code-review/`.

User input: $ARGUMENTS
