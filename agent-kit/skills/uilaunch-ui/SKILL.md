---
name: uilaunch-ui
description: Build or change React Native screens using UI Launch Native, including implementing visual references with verified components.
---

# Build UI Launch interfaces

Inspect the target screen, app navigation, providers, installed library version and existing patterns. When available, use the UI Launch MCP (`get-package-info`, `get-component-list`, `get-component-info`, `get-component-examples`, `get-icons`) to discover and verify imports, props and examples. Its 1.1.1 snapshot covers library 3.2.0; if the installed version differs or the MCP is unavailable, verify against installed exports/types and current documentation.

Translate the visual reference into layout, semantic colors, typography and interaction states. Prefer verified granular imports, existing tokens and components, and native layouts that adapt to screen size, safe areas and keyboard. Implement meaningful loading, empty and error states when the task requires them. Label interactive controls, expose roles and states where supported, and check contrast and touch targets.

Keep composition separate from domain logic using the project's existing boundaries. Apply KISS; extract repetition when there is a clear shared responsibility, not speculative reuse. Preserve existing behavior and avoid extra dependencies. Run relevant checks and inspect the UI on available target platforms; disclose unverified visual or functional behavior.
