# UI Launch Native project guidance

Adapt this template to the application and merge it with any existing AGENTS.md. Follow the user's instructions and the project's existing conventions. Keep changes scoped; prefer simple, readable solutions (KISS) and extract shared code only when reuse is real (DRY). Keep screens focused on composition and presentation, and put business rules and data access in the project's established layers. Do not introduce an architecture or dependency without a concrete need.

## Before implementing UI

- Inspect the app's package versions, navigation, providers, theme, existing components and tests. Preserve its patterns and user changes.
- Use the configured UI Launch MCP when available: call `get-package-info`, compare its library version with the installed version, then discover components with `get-component-list` and consult `get-component-info` and `get-component-examples`. Consult `get-documentation` for installation and themes, and `get-icons` for icons. Paginate when `nextOffset` is present.
- The current MCP 1.0.0 snapshot targets `@manueldev25/ui-launch-native` 3.1.1. If versions differ, check the installed package's types, exports and current documentation; do not assume the snapshot covers newer APIs. If MCP is unavailable, use those local sources and state any unresolved uncertainty. Do not invent components, props, imports or support.
- Prefer verified granular imports, existing theme tokens and shared components. Respect the design reference while retaining readable contrast, accessible labels and states, safe areas, keyboard handling and appropriate touch targets. Avoid hardcoded colors when semantic tokens fit.
- Keep existing root providers, native setup and project dependencies intact unless the task requires a change. Never add Restyle for UI Launch 3. Use the installed package and docs to verify native peers, Worklets, fonts and provider setup.
- For visual references, inspect the reference and app context; implement responsive layouts and real states, and avoid claiming a pixel-perfect match without visual validation. Avoid adding simulated interactions that appear functional without explaining their limits.
- Run relevant existing type, lint and behavior checks; test meaningful interactions and accessibility. Validate iOS and Android when the change and environment warrant it, and report what could not be tested. Avoid duplicating implementation in tests.

Use the `uilaunch-ui`, `uilaunch-theming`, `uilaunch-review` and `uilaunch-testing` skills when relevant and installed. Treat them as task-specific guidance, not permission to modify unrelated code or publish anything.
