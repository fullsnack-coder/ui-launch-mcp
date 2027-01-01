---
name: uilaunch-testing
description: Design and run meaningful tests for React Native screens and components built with UI Launch Native.
---

# Test UI Launch interfaces

Inspect the existing test stack, scripts, installed UI Launch version and app providers. Use MCP contracts and examples where available, verifying against installed types if versions differ. Reuse existing setup and test tools rather than introducing a new framework for a small change.

Choose tests based on risk and observable behavior: user input, validation, state, accessibility roles and labels, navigation and error/empty states. Test theme behavior when it changes; test gestures, animations, native modules or keyboard behavior on a simulator/emulator when unit tests cannot establish correctness. Mock external boundaries, not the component behavior under test. Avoid brittle implementation details and snapshots that add no useful protection.

Run focused tests and relevant type/lint checks, then existing broader checks if warranted. Report commands, results and which devices, gestures or visual states could not be verified. A passing unit test does not prove native rendering or gesture behavior.
