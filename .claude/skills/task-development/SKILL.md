---
name: task-development
description: Implements the approved plan of the task on the current branch, step by step, with its tests, records each increment for the code review in work/<slug>/dev-log.md and keeps work/<slug>/tech-debt.md up to date. Also fixes the findings of a code review or a failed test report. Use only when work/<slug>/critique.md approves the current plan version.
disable-model-invocation: true
---

This skill lives in `.agents/skills/task-development/`, copied unchanged from the course workflow; this file only points Claude Code to it.

Read `.agents/skills/task-development/SKILL.md` and follow it exactly. Paths in it, such as `assets/...`, are relative to `.agents/skills/task-development/`.

User input: $ARGUMENTS
