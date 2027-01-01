---
name: uilaunch-review
description: Review React Native code using UI Launch Native for API correctness, accessibility, theme consistency and maintainability.
---

# Review UI Launch code

Review the requested changes and surrounding app conventions. Identify installed package version and use the MCP component contracts, examples, icons and theme documentation when available; validate differences against installed types and exports. Do not flag valid legacy imports merely for being legacy or infer unsupported props from an example.

Prioritize actionable defects: broken interactions or navigation, invalid API usage, inaccessible controls, unreadable contrast, layout/keyboard/safe-area issues, inconsistent semantic colors and missing meaningful tests. Examine business logic placement and duplication without demanding abstractions for their own sake. Consider iOS and Android where relevant.

Report findings first, ordered by severity, with file and line references, trigger and impact. Distinguish confirmed problems from risks and mention coverage or environment gaps. If no actionable findings exist, say so. Change code only if the request authorizes fixes.
