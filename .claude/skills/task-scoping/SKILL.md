---
name: task-scoping
description: Starts a new development task by talking with the user. Chooses the task's slug, creates the task branch and the work/<slug>/ directory, reads the project, researches technologies and alternatives on the web, proposes options, asks questions and writes a confirmed work/<slug>/scope.md. Use when the user asks for a feature, change or fix, or for the next roadmap item.
disable-model-invocation: true
argument-hint: "[request, or empty for the next roadmap item]"
---

This skill lives in `.agents/skills/task-scoping/`, copied unchanged from the course workflow; this file only points Claude Code to it.

Read `.agents/skills/task-scoping/SKILL.md` and follow it exactly. Paths in it, such as `assets/...`, are relative to `.agents/skills/task-scoping/`.

User input: $ARGUMENTS
