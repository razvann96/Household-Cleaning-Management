---
name: task-gitops
description: Publishes the verified task on the current branch. Checks the quality gates recorded in the task files, brings the branch up to date with the base branch, pushes it and opens a pull request whose description is written in work/<slug>/pr.md. Use after task-testing reported pass.
disable-model-invocation: true
---

This skill lives in `.agents/skills/task-gitops/`, copied unchanged from the course workflow; this file only points Claude Code to it.

Read `.agents/skills/task-gitops/SKILL.md` and follow it exactly. Paths in it, such as `assets/...`, are relative to `.agents/skills/task-gitops/`.

User input: $ARGUMENTS
