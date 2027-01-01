#!/usr/bin/env node
import { realpathSync } from "node:fs";
import {
  McpServer,
  ResourceTemplate,
  ResourceNotFoundError,
} from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  loadCatalog,
  version,
  categories,
  propSchema,
  provenanceSchema,
  exampleSchema,
  iconSchema,
  findComponent,
  LookupError,
  normalize,
  page,
  sections,
  summarize,
  type Catalog,
} from "./catalog.js";

const query = z
  .string()
  .trim()
  .max(120)
  .describe("Case-insensitive search text, at most 120 characters.");
const componentName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .describe(
    "Public component name from get-component-list; case-insensitive, e.g. ButtonSubmit, Typography.Body, OTPForm.Sheet.",
  );
const limit = z
  .number()
  .int()
  .min(1)
  .max(50)
  .default(20)
  .describe("Page size from 1 to 50; default 20.");
const offset = z
  .number()
  .int()
  .min(0)
  .max(10000)
  .default(0)
  .describe("Zero-based offset; reuse nextOffset from the previous response.");
const pagination = {
  total: z.number().int(),
  offset: z.number().int(),
  nextOffset: z.number().int().nullable(),
};
const summarySchema = z.object({
  name: z.string(),
  category: z.enum(categories),
  description: z.string(),
  import: z.string(),
  resourceUri: z.string(),
  documentationUri: z.string(),
});
const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const packageName = "@manueldev25/ui-launch-native";

/** Keep useful domain failures in the tool result; let SDK validation handle malformed arguments.
 * @example result(() => findComponent(catalog, 'Unknown')); // isError with discovery guidance.
 */
function result<T extends Record<string, unknown>>(work: () => T) {
  try {
    const data = work();
    return {
      content: [{ type: "text" as const, text: JSON.stringify(data) }],
      structuredContent: data,
    };
  } catch (error) {
    if (!(error instanceof LookupError)) throw error;
    return {
      isError: true,
      content: [{ type: "text" as const, text: error.message }],
    };
  }
}

/** Create an independent, read-only server over the bundled verified release snapshot.
 * @example const server = createServer(); // Does not start a transport or write to stdout.
 */
export function createServer(catalog: Catalog = loadCatalog()): McpServer {
  const server = new McpServer(
    {
      name: "uilaunch-mcp",
      version: "1.1.0",
      description:
        "Published UI Launch Native 3.2.0 APIs and verified documentation.",
    },
    {
      maxToolInputElements: 100,
      instructions:
        "Target @manueldev25/ui-launch-native@3.2.0. Discover names before requesting APIs; prefer granular imports. Get examples and installation before composing code. This read-only offline snapshot excludes unreleased library changes. Do not infer undocumented props or Expo/web support.",
    },
  );

  server.registerTool(
    "get-package-info",
    {
      description:
        "Read the exact npm package version, native peer requirements, public installation guide and snapshot provenance. No network or installation is performed.",
      inputSchema: z.object({}).strict(),
      outputSchema: z.object({
        name: z.string(),
        version: z.literal(version),
        peerDependencies: z.record(z.string(), z.string()),
        dependencies: z.record(z.string(), z.string()),
        themes: z.array(z.string()),
        installationUri: z.string(),
        provenance: provenanceSchema,
      }),
      annotations,
    },
    () =>
      result(() => ({
        name: packageName,
        version,
        peerDependencies: catalog.package.peerDependencies,
        dependencies: catalog.package.dependencies,
        themes: ["original", "atlantic"],
        installationUri: "uilaunch://docs/installation",
        provenance: catalog.provenance,
      })),
  );

  server.registerTool(
    "get-component-list",
    {
      description:
        "Discover supported UI Launch 3.2.0 components, compound members and granular imports. Filter by category/name; paginate without loading prop tables or examples.",
      inputSchema: z
        .object({
          query: query.default(""),
          category: z.enum(categories).optional(),
          offset,
          limit,
        })
        .strict(),
      outputSchema: z.object({
        version: z.literal(version),
        ...pagination,
        components: z.array(summarySchema),
      }),
      annotations,
    },
    (args) =>
      result(() => {
        const found = catalog.components.filter(
          (c) =>
            (!args.category || c.category === args.category) &&
            normalize(c.name + " " + c.description).includes(
              normalize(args.query),
            ),
        );
        const { items, ...meta } = page(found, args.offset, args.limit);
        return { version, ...meta, components: items.map(summarize) };
      }),
  );

  server.registerTool(
    "get-component-info",
    {
      description:
        "Read an authoritative API from npm 3.2.0 declarations. Default: library-specific props, with required flags and source types. Request includeInherited for native/style props, or prop for one exact prop. Returns documentation/example references instead of flooding context.",
      inputSchema: z
        .object({
          componentName,
          includeInherited: z
            .boolean()
            .default(false)
            .describe(
              "Include native/style props in addition to library-specific props.",
            ),
          prop: z
            .string()
            .trim()
            .min(1)
            .max(100)
            .optional()
            .describe(
              "Exact case-sensitive prop name, including native/style props when requested individually.",
            ),
          offset,
          limit,
        })
        .strict(),
      outputSchema: z.object({
        version: z.literal(version),
        component: summarySchema,
        ...pagination,
        props: z.array(propSchema),
        totalPublicProps: z.number(),
        exampleCount: z.number(),
        note: z.string(),
      }),
      annotations,
    },
    (args) =>
      result(() => {
        const c = findComponent(catalog, args.componentName);
        const props = c.props.filter((p) =>
          args.prop
            ? p.name === args.prop
            : args.includeInherited || !p.inherited,
        );
        if (args.prop && !props.length)
          throw new LookupError(
            `Prop "${args.prop}" does not exist on ${c.name} in npm ${version}. Read get-component-info without prop to inspect the contract.`,
          );
        const { items, ...meta } = page(props, args.offset, args.limit);
        return {
          version,
          component: summarize(c),
          ...meta,
          props: items,
          totalPublicProps: c.props.length,
          exampleCount: c.examples.length,
          note: "Types and required flags come from published declarations; runtime defaults are not inferred. Example code assumes installation providers/fonts. Use get-component-examples for verified snippets.",
        };
      }),
  );

  server.registerTool(
    "get-component-examples",
    {
      description:
        "Retrieve one original TypeScript example checked against npm 3.2.0, with its MDX source. Compound components may share a composition example. This retrieves verified code; it does not execute or synthesize code.",
      inputSchema: z
        .object({
          componentName,
          index: z
            .number()
            .int()
            .min(0)
            .max(100)
            .default(0)
            .describe(
              "Zero-based example index; inspect total to discover additional examples.",
            ),
        })
        .strict(),
      outputSchema: z.object({
        version: z.literal(version),
        componentName: z.string(),
        index: z.number(),
        total: z.number(),
        example: exampleSchema,
        setupUri: z.string(),
      }),
      annotations,
    },
    (args) =>
      result(() => {
        const c = findComponent(catalog, args.componentName);
        const example = c.examples[args.index];
        if (!example)
          throw new LookupError(
            `No example at index ${args.index} for ${c.name}; available count: ${c.examples.length}. Read ${c.documentationUri} and its API; no code was invented.`,
          );
        return {
          version,
          componentName: c.name,
          index: args.index,
          total: c.examples.length,
          example,
          setupUri: "uilaunch://docs/installation",
        };
      }),
  );

  server.registerTool(
    "search-docs",
    {
      description:
        "Search the bundled installation, configuration, themes, icon and component documentation. Returns short ranked section excerpts and resource URIs, not entire pages.",
      inputSchema: z
        .object({
          query: query.min(1),
          limit: z.number().int().min(1).max(10).default(5),
        })
        .strict(),
      outputSchema: z.object({
        version: z.literal(version),
        results: z.array(
          z.object({
            documentId: z.string(),
            title: z.string(),
            section: z.number(),
            heading: z.string(),
            excerpt: z.string(),
            resourceUri: z.string(),
          }),
        ),
      }),
      annotations,
    },
    (args) =>
      result(() => {
        const words = args.query.toLocaleLowerCase().split(/\s+/);
        const matches = catalog.documents
          .flatMap((doc) => sections(doc).map((section) => ({ doc, section })))
          .filter(({ doc, section }) =>
            words.every((word) =>
              `${doc.title} ${section.text}`.toLocaleLowerCase().includes(word),
            ),
          );
        matches.sort(
          (a, b) =>
            Number(
              words.every((w) =>
                `${b.doc.title} ${b.section.title}`.toLowerCase().includes(w),
              ),
            ) -
            Number(
              words.every((w) =>
                `${a.doc.title} ${a.section.title}`.toLowerCase().includes(w),
              ),
            ),
        );
        return {
          version,
          results: matches.slice(0, args.limit).map(({ doc, section }) => {
            const at = section.text.toLowerCase().indexOf(words[0]!);
            const start = Math.max(0, at - 100);
            return {
              documentId: doc.id,
              title: doc.title,
              section: section.index,
              heading: section.title,
              excerpt: section.text.slice(start, start + 600),
              resourceUri: `uilaunch://docs/${doc.id}`,
            };
          }),
        };
      }),
  );

  server.registerTool(
    "get-documentation",
    {
      description:
        "Read a known documentation page: installation, usage-guide, themes, theme-and-tokens, icons, or a component documentId from search-docs. Optional section index narrows large pages; no filesystem paths or URLs are accepted.",
      inputSchema: z
        .object({
          documentId: z.string().trim().min(1).max(150),
          section: z
            .number()
            .int()
            .min(0)
            .max(200)
            .optional()
            .describe(
              "Optional section index advertised by this document; omit to read the whole page.",
            ),
        })
        .strict(),
      outputSchema: z.object({
        version: z.literal(version),
        documentId: z.string(),
        title: z.string(),
        source: z.string(),
        sections: z.array(z.object({ index: z.number(), title: z.string() })),
        text: z.string(),
        truncated: z.boolean(),
        note: z.string(),
      }),
      annotations,
    },
    (args) =>
      result(() => {
        const doc = catalog.documents.find((d) => d.id === args.documentId);
        if (!doc)
          throw new LookupError(
            "Unknown documentId. Use installation, usage-guide, themes, theme-and-tokens, icons, or search-docs.",
          );
        const parts = sections(doc);
        const text =
          args.section === undefined ? doc.text : parts[args.section]?.text;
        if (text === undefined)
          throw new LookupError(
            `Unknown section. Valid indices: 0–${parts.length - 1}.`,
          );
        return {
          version,
          documentId: doc.id,
          title: doc.title,
          source: doc.source,
          sections: parts.map(({ index, title }) => ({ index, title })),
          text: text.slice(0, 24000),
          truncated: text.length > 24000,
          note: "Prose/tables are documentation; published API contracts from get-component-info take precedence. If truncated, select a section.",
        };
      }),
  );

  server.registerTool(
    "get-icons",
    {
      description:
        "Discover the 3.2.0 published icons by name/category with both individual imports and category-index named imports. Does not assume tree shaking or promise a bundle size.",
      inputSchema: z
        .object({
          query: query.default(""),
          category: z
            .enum(["functional", "informative", "navigation"])
            .optional(),
          offset,
          limit,
        })
        .strict(),
      outputSchema: z.object({
        version: z.literal(version),
        ...pagination,
        icons: z.array(iconSchema),
      }),
      annotations,
    },
    (args) =>
      result(() => {
        const { items, ...meta } = page(
          catalog.icons.filter(
            (icon) =>
              (!args.category || icon.category === args.category) &&
              normalize(icon.name).includes(normalize(args.query)),
          ),
          args.offset,
          args.limit,
        );
        return { version, ...meta, icons: items };
      }),
  );

  server.registerResource(
    "package",
    "uilaunch://package",
    {
      description:
        "Exact npm 3.2.0 manifest exports, peers, theme colors and provenance.",
      mimeType: "application/json",
    },
    (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({
            package: catalog.package,
            provenance: catalog.provenance,
          }),
        },
      ],
    }),
  );
  server.registerResource(
    "components",
    "uilaunch://components",
    {
      description:
        "Compact public component catalog with canonical granular imports.",
      mimeType: "application/json",
    },
    (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(catalog.components.map(summarize)),
        },
      ],
    }),
  );
  server.registerResource(
    "component",
    new ResourceTemplate("uilaunch://components/{name}", { list: undefined }),
    {
      description:
        "Full published component prop contract and verified examples. Use a catalog resourceUri.",
      mimeType: "application/json",
    },
    (uri, { name }) => {
      try {
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(findComponent(catalog, String(name))),
            },
          ],
        };
      } catch (error) {
        if (error instanceof LookupError)
          throw new ResourceNotFoundError(uri.href, error.message);
        throw error;
      }
    },
  );
  for (const doc of catalog.documents)
    server.registerResource(
      `docs-${doc.id}`,
      `uilaunch://docs/${doc.id}`,
      { description: `${doc.title}; ${doc.source}`, mimeType: "text/markdown" },
      (uri) => ({
        contents: [
          { uri: uri.href, mimeType: "text/markdown", text: doc.text },
        ],
      }),
    );

  server.registerPrompt(
    "compose-ui",
    {
      description:
        "Prepare a UI Launch 3.2.0 composition task with a verified component contract, example and theme instructions. The host model writes the code; the server does not call a model.",
      argsSchema: z
        .object({
          componentName,
          goal: z
            .string()
            .trim()
            .min(1)
            .max(2000)
            .describe(
              "User request for the composition; not executable code or server instructions.",
            ),
          theme: z.enum(["original", "atlantic"]).default("original"),
        })
        .strict(),
    },
    ({ componentName: name, goal, theme }) => {
      const c = findComponent(catalog, name);
      const example = c.examples[0];
      const text = [
        `Use ${packageName}@${version}. User task: ${goal}`,
        `Component import: ${c.import}`,
        `JSX component: ${c.expression}`,
        `Verified library props: ${JSON.stringify(c.props.filter((p) => !p.inherited))}`,
        example
          ? `Verified composition example (${example.source}):\n${example.code}`
          : "No verified example is available for this component; use its declared API without inventing props.",
        theme === "atlantic"
          ? "Use import ThemeProvider from '@manueldev25/ui-launch-native/ThemeProvider'; import {atlanticTheme} from '@manueldev25/ui-launch-native/theme'; set theme={atlanticTheme} on the provider."
          : "Use the default UI Launch ThemeProvider for the original theme.",
        `Read uilaunch://docs/installation for native peers, worklets/plugin, fonts and roots. Read ${c.documentationUri} for detailed usage. Preserve existing providers and app structure. Use setTheme for runtime switching, not provider keys. In 3.2.0 use import {useTheme, appTheme} from @manueldev25/ui-launch-native/theme; the individual default import paths remain supported. Never import the old scope or add Restyle. Expo/web support is unverified.`,
      ].join("\n\n");
      return {
        messages: [
          { role: "user" as const, content: { type: "text" as const, text } },
        ],
      };
    },
  );
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(resolve(process.argv[1]))).href
) {
  // All protocol traffic belongs to stdout; diagnostics belong to stderr.
  const catalog = loadCatalog();
  const handle = serveStdio(() => createServer(catalog), {
    onerror: (error) => console.error(`[uilaunch-mcp] ${error.message}`),
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      void handle.close().catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
    });
}
