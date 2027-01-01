import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { loadCatalog } from "../dist/catalog.js";

const entry = fileURLToPath(new URL("../dist/server.js", import.meta.url));
const catalog = loadCatalog();
let client, transport;
const stderr = [];
const call = async (name, args = {}) => {
  const response = await client.callTool({ name, arguments: args });
  assert.notEqual(response.isError, true, JSON.stringify(response.content));
  assert.deepEqual(
    JSON.parse(response.content[0].text),
    response.structuredContent,
  );
  return response.structuredContent;
};
before(async () => {
  client = new Client({ name: "uilaunch-e2e", version: "1.0.0" });
  transport = new StdioClientTransport({
    command: process.execPath,
    args: [entry],
    cwd: tmpdir(),
    stderr: "pipe",
  });
  transport.stderr?.on("data", (chunk) => stderr.push(String(chunk)));
  await client.connect(transport);
});
after(async () => {
  await client?.close();
  assert.equal(
    stderr.join(""),
    "",
    "Server must keep routine logs out of stdio/stderr",
  );
});

test("discovers seven precise read-only tools with output schemas", async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.length, 7);
  for (const tool of tools) {
    assert.ok(tool.description.length > 40);
    assert.ok(tool.outputSchema);
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.openWorldHint, false);
  }
});

test("reports public npm package, actual peers and exact source integrity", async () => {
  const p = await call("get-package-info");
  assert.equal(p.name, "@manueldev25/ui-launch-native");
  assert.equal(p.version, "3.2.0");
  assert.ok(!("@shopify/restyle" in p.peerDependencies));
  assert.ok(p.provenance.npm.integrity.startsWith("sha512-"));
  assert.equal(p.provenance.validatedExamples, 81);
  assert.equal(p.provenance.validatedPropRows, 295);
});

test("discovers and paginates all components without duplicates", async () => {
  let all = [],
    offset = 0;
  do {
    const r = await call("get-component-list", { limit: 7, offset });
    all.push(...r.components);
    offset = r.nextOffset;
  } while (offset !== null);
  assert.equal(all.length, catalog.components.length);
  assert.equal(new Set(all.map((c) => c.name)).size, all.length);
  assert.ok(all.some((c) => c.name === "OTPForm.Screen"));
  assert.ok(all.some((c) => c.name === "Typography.Body"));
  assert.ok(all.every((c) => !c.import.includes("@madefordevs1999")));
  const filtered = await call("get-component-list", { query: "buttonSubmit" });
  assert.deepEqual(
    filtered.components.map((c) => c.name),
    ["ButtonSubmit"],
  );
});

test("returns verified library props and required flags, preserving existing lookup casing", async () => {
  const c = await call("get-component-info", { componentName: "checkbox" });
  assert.equal(c.component.name, "Checkbox");
  assert.ok(c.props.some((p) => p.name === "onValueChange" && p.required));
  assert.ok(
    c.props.some(
      (p) => p.name === "wrapperProps" && p.type.includes("PressableProps"),
    ),
  );
  const button = await call("get-component-info", {
    componentName: "buttonSubmit",
    prop: "text",
  });
  assert.equal(button.props[0].required, true);
  const style = await call("get-component-info", {
    componentName: "Box",
    prop: "p",
  });
  assert.equal(style.props[0].name, "p");
  const inherited = await call("get-component-info", {
    componentName: "Button",
    includeInherited: true,
    limit: 5,
  });
  assert.equal(inherited.props.length, 5);
  assert.ok(inherited.nextOffset);
});

test("returns examples with valid ButtonSubmit text and grouped icon imports", async () => {
  const e = await call("get-component-examples", {
    componentName: "ButtonSubmit",
  });
  assert.match(e.example.code, /text=/);
  assert.doesNotMatch(e.example.code, /title="Save preferences"/);
  assert.ok(e.example.source.includes("buttonsubmit.mdx"));
  const icons = await call("get-icons", {
    query: "PlusFilled",
    category: "functional",
  });
  assert.equal(icons.icons[0].name, "PlusFilled");
  assert.match(icons.icons[0].import, /icons\/functional\/PlusFilled/);
  assert.match(icons.icons[0].categoryImport, /import \{PlusFilled\}/);
  let offset = 0,
    count = 0;
  do {
    const r = await call("get-icons", { offset, limit: 30 });
    count += r.icons.length;
    offset = r.nextOffset;
  } while (offset !== null);
  assert.equal(count, 93);
});

test("installation and theme docs preserve fonts, native providers and real API limitations", async () => {
  const doc = await call("get-documentation", { documentId: "installation" });
  assert.match(doc.text, /@manueldev25\/ui-launch-native@3\.1\.0/);
  assert.match(doc.text, /react-native-worklets\/plugin/);
  assert.match(doc.text, /react-native-asset/);
  assert.match(doc.text, /SafeAreaProvider/);
  const themes = await call("get-documentation", { documentId: "themes" });
  assert.match(themes.text, /setTheme/);
  assert.ok(
    themes.text.includes(
      "import {atlanticTheme, appTheme, useTheme} from '@manueldev25/ui-launch-native/theme';",
    ),
  );
  assert.match(themes.text, /theme.*prop initializes/s);
  const search = await call("search-docs", { query: "font", limit: 3 });
  assert.ok(search.results.length);
  assert.ok(search.results.every((r) => r.excerpt.length <= 600));
  const section = await call("get-documentation", {
    documentId: "installation",
    section: 2,
  });
  assert.ok(section.text.length < doc.text.length);
});

test("documentation preserves verified theme imports and strips MDX imports", async () => {
  const doc = await call("get-documentation", {
    documentId: "theme-and-tokens",
  });
  const shortImport =
    "import {appTheme, useTheme} from '@manueldev25/ui-launch-native/theme';";
  assert.ok(doc.text.includes(shortImport));
  assert.ok(
    doc.text.includes(
      "import ThemeProvider from '@manueldev25/ui-launch-native/ThemeProvider';",
    ),
  );
  assert.match(doc.text, /3\.1\.1 and earlier/);
  const themes = await call("get-documentation", { documentId: "themes" });
  const themeImport =
    "import {atlanticTheme, appTheme, useTheme} from '@manueldev25/ui-launch-native/theme';";
  assert.ok(themes.text.includes(themeImport));
  assert.doesNotMatch(themes.text, /import ThemePaletteComparison/);
  const section = themes.sections.find(
    (item) => item.title === "Switch themes while the app is running",
  );
  assert.ok(section);
  const selected = await call("get-documentation", {
    documentId: "themes",
    section: section.index,
  });
  assert.ok(selected.text.includes(themeImport));
  const resource = await client.readResource({
    uri: "uilaunch://docs/theme-and-tokens",
  });
  assert.ok(resource.contents[0].text.includes(shortImport));
});

test("unknown components, props, docs, out-of-range examples and path traversal are actionable tool errors", async () => {
  for (const [name, args] of [
    ["get-component-info", { componentName: "Input" }],
    ["get-component-info", { componentName: "Button", prop: "madeUpProp" }],
    ["get-component-examples", { componentName: "Button", index: 100 }],
    ["get-documentation", { documentId: "../../.env" }],
    ["get-documentation", { documentId: "installation", section: 200 }],
  ]) {
    const r = await client.callTool({ name, arguments: args });
    assert.equal(r.isError, true);
    assert.ok(r.content[0].text.length > 20);
  }
  const stillWorks = await call("get-component-list", { limit: 1 });
  assert.equal(stillWorks.components.length, 1);
});

test("malformed inputs fail validation without crashing the process", async () => {
  for (const args of [
    { limit: 500 },
    { offset: -1 },
    { limit: "20" },
    { query: "x".repeat(121) },
    { unexpected: true },
  ]) {
    try {
      const r = await client.callTool({
        name: "get-component-list",
        arguments: args,
      });
      assert.equal(r.isError, true);
    } catch (error) {
      assert.match(
        String(error),
        /invalid|validation|unexpected|unrecognized|schema|limit/i,
      );
    }
  }
  await call("get-package-info");
});

test("resource discovery and reading match tools; unknown resource returns a protocol error", async () => {
  const { resources } = await client.listResources();
  assert.ok(resources.some((r) => r.uri === "uilaunch://docs/installation"));
  const { resourceTemplates } = await client.listResourceTemplates();
  assert.ok(
    resourceTemplates.some(
      (r) => r.uriTemplate === "uilaunch://components/{name}",
    ),
  );
  const c = await client.readResource({
    uri: "uilaunch://components/ButtonSubmit",
  });
  const value = JSON.parse(c.contents[0].text);
  assert.equal(value.name, "ButtonSubmit");
  assert.ok(value.props.some((p) => p.name === "text" && p.required));
  const theme = await client.readResource({ uri: "uilaunch://package" });
  assert.equal(
    JSON.parse(theme.contents[0].text).package.themes.atlantic.ButtonPrimary,
    "#2563eb",
  );
  await assert.rejects(
    client.readResource({ uri: "uilaunch://components/Unknown" }),
  );
  await assert.rejects(
    client.readResource({ uri: "uilaunch://docs/../../.env" }),
  );
});

test("composition prompt provides verified code and Atlántico setup without inventing generation", async () => {
  const { prompts } = await client.listPrompts();
  assert.equal(prompts.length, 1);
  const prompt = await client.getPrompt({
    name: "compose-ui",
    arguments: {
      componentName: "ButtonSubmit",
      goal: "Save a form",
      theme: "atlantic",
    },
  });
  const text = prompt.messages[0].content.text;
  assert.match(text, /atlanticTheme/);
  assert.match(text, /text=/);
  assert.match(text, /uilaunch:\/\/docs\/installation/);
  assert.match(text, /useTheme, appTheme/);
  assert.doesNotMatch(text, /@madefordevs1999/);
});

test("all bundled contracts have core props, clean provenance and examples with current scope", () => {
  assert.equal(catalog.components.length, 47);
  assert.equal(catalog.documents.length, 39);
  for (const c of catalog.components) {
    assert.ok(c.props.length);
    if (!["Box"].includes(c.name))
      assert.ok(
        c.props.some((p) => !p.inherited),
        `${c.name} missing library props`,
      );
  }
  const raw = JSON.stringify(catalog);
  assert.doesNotMatch(raw, /\/Users\/|uilaunch-catalog-[a-zA-Z0-9]+/);
  assert.doesNotMatch(raw, /@madefordevs1999/);
});

test("legacy 2025 stdio initialization works and EOF exits promptly", async () => {
  const child = spawn(process.execPath, [entry], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  let out = "",
    err = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stderr.on("data", (chunk) => (err += chunk));
  try {
    const received = new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("No initialize reply")),
        10000,
      );
      child.stdout.on("data", () => {
        if (out.includes("\n")) {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    child.stdin.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "legacy-test", version: "1.0.0" },
        },
      }) + "\n",
    );
    await received;
    const wire = JSON.parse(out.split("\n")[0]);
    assert.equal(wire.id, 1);
    assert.equal(wire.result.serverInfo.name, "uilaunch-mcp");
    assert.equal(err, "");
    child.stdin.end();
    await Promise.race([
      once(child, "exit"),
      new Promise((_, reject) => {
        const t = setTimeout(
          () => reject(new Error("EOF did not close server")),
          5000,
        );
        t.unref();
      }),
    ]);
  } finally {
    if (child.exitCode === null) child.kill();
  }
});

test("every catalog entry exposes its contract and at least one matching verified example", async () => {
  for (const component of catalog.components) {
    const info = await call("get-component-info", {
      componentName: component.name,
    });
    assert.equal(info.component.name, component.name);
    const example = await call("get-component-examples", {
      componentName: component.name,
    });
    assert.ok(
      example.example.code.includes(component.expression),
      component.name,
    );
    assert.ok(
      JSON.stringify(info).length < 40000,
      `${component.name} default API is too verbose`,
    );
  }
});

test("exposes direct checkbox accessibility and the published nonzero-minimum example", async () => {
  for (const prop of [
    "accessibilityLabel",
    "accessibilityHint",
    "accessibilityState",
    "testID",
  ]) {
    const result = await call("get-component-info", {
      componentName: "CheckboxWithLabel",
      prop,
    });
    assert.equal(result.version, "3.2.0");
    assert.equal(result.props[0].name, prop);
  }
  for (const [name, source] of [
    ["CheckboxWithLabel", "CheckboxAccessibility"],
    ["RangeSlider", "RangeSliderMinimum"],
  ]) {
    const component = catalog.components.find((item) => item.name === name);
    const index = component.examples.findIndex((item) =>
      item.source.includes(source),
    );
    assert.ok(index >= 0, `${source} must be discoverable`);
    const result = await call("get-component-examples", {
      componentName: name,
      index,
    });
    assert.ok(result.example.source.includes(source));
  }
});
