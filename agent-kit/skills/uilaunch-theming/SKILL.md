---
name: uilaunch-theming
description: Configure, extend, or review UI Launch Native themes and semantic color choices in a React Native app.
---

# UI Launch theming

Inspect the installed package version, existing ThemeProvider, theme and app overrides before changing them. Use MCP `get-package-info` and `get-documentation` for themes when available; verify snapshot/version differences against installed types and exports. For 3.1.1, the published original and Atlántico presets share semantic choices; confirm exact imports and values before use.

Use semantic choices rather than replacing global raw colors or scattering literals. Preserve the existing theme and API unless replacement is explicitly requested. Reuse the existing provider and app's theme-switching mechanism; check component and native styles that bypass it. Keep customization small and typed; do not copy the entire theme if a supported override suffices.

Check text, borders, controls, disabled and selected states against each affected theme. Verify readable contrast and appearance on available iOS and Android targets, including runtime switching when applicable. Report unverified states or platform limitations.
