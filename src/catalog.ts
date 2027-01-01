import { readFileSync } from "node:fs";
import * as z from "zod";

export const version = "3.2.0";
export const categories = [
  "atoms",
  "molecules",
  "organisms",
  "templates",
  "theme",
] as const;
export const propSchema = z.object({
  name: z.string(),
  type: z.string(),
  required: z.boolean(),
  description: z.string(),
  inherited: z.boolean(),
  source: z.string(),
});
export const exampleSchema = z.object({
  name: z.string(),
  code: z.string(),
  source: z.string(),
});
const componentSchema = z.object({
  name: z.string(),
  category: z.enum(categories),
  import: z.string(),
  expression: z.string(),
  description: z.string(),
  document: z.string(),
  props: z.array(propSchema),
  examples: z.array(exampleSchema),
  resourceUri: z.string(),
  documentationUri: z.string(),
});
const documentSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  source: z.string(),
  sha256: z.string(),
  text: z.string(),
  examples: z.array(exampleSchema),
});
export const iconSchema = z.object({
  name: z.string(),
  category: z.enum(["functional", "informative", "navigation"]),
  import: z.string(),
  categoryImport: z.string(),
});
export const provenanceSchema = z.object({
  validatedPropRows: z.number().int(),
  typeDependencies: z.record(z.string(), z.string()),
  npm: z.object({ tarball: z.url(), integrity: z.string() }),
  docs: z.object({ commit: z.string(), contentSha256: z.string() }),
  validatedExamples: z.number().int(),
  notes: z.array(z.string()),
});

const snapshotSchema = z.object({
  schemaVersion: z.literal(1),
  supplementalExamples: z.array(exampleSchema),
  package: z.object({
    name: z.literal("@manueldev25/ui-launch-native"),
    version: z.literal(version),
    peerDependencies: z.record(z.string(), z.string()),
    dependencies: z.record(z.string(), z.string()),
    exports: z.record(z.string(), z.unknown()),
    themes: z.object({
      original: z.record(z.string(), z.string()),
      atlantic: z.record(z.string(), z.string()),
    }),
  }),
  provenance: provenanceSchema,
  components: z.array(
    componentSchema
      .omit({ props: true, examples: true })
      .extend({ props: z.array(z.string()), examples: z.array(z.string()) }),
  ),
  propDefinitions: z.record(z.string(), propSchema),
  documents: z.array(documentSchema),
  icons: z.array(iconSchema),
});
export type Component = z.infer<typeof componentSchema>;
export type Document = z.infer<typeof documentSchema>;
export type Catalog = Omit<
  z.infer<typeof snapshotSchema>,
  "components" | "propDefinitions"
> & { components: Component[] };

/** Validate the bundled snapshot; runtime does not fetch npm or execute documentation.
 * @example const catalog = loadCatalog(); // Reads data/catalog.json relative to the module.
 */
export function loadCatalog(): Catalog {
  try {
    const { components, propDefinitions, ...data } = snapshotSchema.parse(
      JSON.parse(
        readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"),
      ),
    );
    const examples = new Map(
      [
        ...data.documents.flatMap((doc) => doc.examples),
        ...data.supplementalExamples,
      ].map((example) => [example.source, example] as const),
    );
    return {
      ...data,
      components: components.map((component) => ({
        ...component,
        props: component.props.map((id) => {
          const prop = propDefinitions[id];
          if (!prop) throw new Error(`Missing prop ${id}`);
          return prop;
        }),
        examples: component.examples.map((id) => {
          const example = examples.get(id);
          if (!example) throw new Error(`Missing example ${id}`);
          return example;
        }),
      })),
    };
  } catch {
    throw new Error(
      "Missing or invalid data/catalog.json. Restore the committed snapshot or run npm run data:sync with --docs and --consumer.",
    );
  }
}

/** Normalize lookup names while keeping unknown components unknown.
 * @example normalize('buttonSubmit') === normalize('ButtonSubmit');
 */
export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export class LookupError extends Error {}

/** Resolve names case-insensitively; never interpret a name as a path.
 * @example findComponent(catalog, 'buttonSubmit').name; // ButtonSubmit
 */
export function findComponent(catalog: Catalog, name: string): Component {
  const match = catalog.components.find(
    (entry) => normalize(entry.name) === normalize(name),
  );
  if (!match)
    throw new LookupError(
      `Unknown component "${name}". Call get-component-list to discover exact names (for example ButtonSubmit or OTPForm.Screen).`,
    );
  return match;
}

/** Return small discovery records, leaving full contracts to a separate read.
 * @example summarize(component).resourceUri; // uilaunch://components/Button
 */
export function summarize(component: Component) {
  return {
    name: component.name,
    category: component.category,
    description: component.description,
    import: component.import,
    resourceUri: component.resourceUri,
    documentationUri: component.documentationUri,
  };
}

/** Select a bounded page and signal whether the client should request more.
 * @example page(['a','b','c'], 0, 2); // {total:3,offset:0,nextOffset:2,items:['a','b']}
 */
export function page<T>(items: T[], offset: number, limit: number) {
  return {
    total: items.length,
    offset,
    nextOffset: offset + limit < items.length ? offset + limit : null,
    items: items.slice(offset, offset + limit),
  };
}

/** Split Markdown headings for focused retrieval without running MDX code.
 * @example sections(document)[0]?.title; // Introduction, or the first heading.
 */
export function sections(document: Document) {
  const parts = document.text
    .split(/(?=^#{1,6} )/m)
    .filter((text) => text.trim());
  return parts.map((text, index) => ({
    index,
    title: text.match(/^#{1,6} (.+)/)?.[1] || "Introduction",
    text: text.trim(),
  }));
}
