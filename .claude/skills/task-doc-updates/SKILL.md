---
name: task-doc-updates
description: Closes the task on the current branch. Updates the project documents (README, architecture, roadmap, tech debt, known issues) from the task files, writes work/<slug>/docs-update.md, moves the task to work/done/<slug>/ and pushes to the open pull request. Use after task-gitops pushed the branch.
disable-model-invocation: true
---

This skill lives in `.agents/skills/task-doc-updates/`, copied unchanged from the course workflow; this file only points Claude Code to it.

Read `.agents/skills/task-doc-updates/SKILL.md` and follow it exactly. Paths in it, such as `assets/...`, are relative to `.agents/skills/task-doc-updates/`.

User input: $ARGUMENTS
