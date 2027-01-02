# Agent kit for UI Launch Native

This directory contains reusable instructions for a consuming React Native project. It is distributed in this GitHub repository; npm package `@manueldev25/uilaunch-mcp@1.1.0` contains the server and catalog, not this kit. The MCP is optional at runtime for the app; it assists the agent and never replaces the library.

## Set up

1. Install Node 24 and configure the MCP in your client. For Codex, add to `~/.codex/config.toml` (or your project configuration as supported by your client):

   ```toml
   [mcp_servers.uilaunch-native]
   command = "npx"
   args = ["--yes", "@manueldev25/uilaunch-mcp@1.1.0"]
   ```

   Restart the client and verify that `get-package-info` is available. Other MCP clients may use `mcpServers` JSON; see the [server README](../README.md). A graphical client may need the absolute path to `npx`. The first run needs npm access; the installed server works offline.

2. Copy or merge [`AGENTS.md`](AGENTS.md) into the app root. Inspect and preserve any existing instructions; tailor it to the app.
3. Copy the four `skills/uilaunch-*` folders to the app's `.agents/skills/` for Codex project discovery, or install them in your client's supported skill location. Restart or reload the client if needed. Do not overwrite existing skills without reviewing them. Clients differ in skill discovery and invocation.
4. Ask the agent to use the MCP and a relevant skill, for example: “Use `$uilaunch-ui` and the UI Launch MCP to implement this screen from the attached reference; preserve the app's navigation and theme.” For review, use `$uilaunch-review`; for theme changes use `$uilaunch-theming`; for testing use `$uilaunch-testing`.

The server 1.1.0 catalog targets **UI Launch Native 3.2.0**. Compare it with the installed library; verify discrepancies against installed types/exports and updated documentation. The MCP does not generate UI or run an AI model. Screens and native behavior still need app-level validation.

## OpenCode

Check your version with `opencode --version`. Merge the following into `opencode.json` at your project root, preserving any existing settings. For **OpenCode v1** (including 1.19.5):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "uilaunch-native": {
      "type": "local",
      "command": ["npx", "--yes", "@manueldev25/uilaunch-mcp@1.1.0"],
      "enabled": true
    }
  }
}
```

For **OpenCode v2**, server definitions are nested under `mcp.servers`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "uilaunch-native": {
        "type": "local",
        "command": ["npx", "--yes", "@manueldev25/uilaunch-mcp@1.1.0"]
      }
    }
  }
}
```

Run `opencode mcp list` from the project and check that `uilaunch-native` is connected. OpenCode must have Node 24 and `npx` on its PATH. Ask the agent to call `get-package-info` and verify that it reports UI Launch Native 3.2.0. If a server is unavailable, check the Node version, PATH and the relevant [OpenCode MCP configuration](https://opencode.ai/docs/mcp-servers/); v2 configuration differs from [v1](https://opencode.ai/docs/migrate-v1/).
