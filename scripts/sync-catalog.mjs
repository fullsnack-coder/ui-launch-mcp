import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const packageName = "@manueldev25/ui-launch-native";
const version = "3.2.0";
const args = process.argv.slice(2);
const option = (name) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const docs = option("--docs");
const consumer = option("--consumer");
if (!docs || !consumer)
  throw new Error(
    "Usage: npm run data:sync -- --docs /path/to/docs-repo --consumer /path/to/native-app [--check]",
  );
const docsRoot = path.resolve(docs);
const consumerRoot = path.resolve(consumer);
const scratch = mkdtempSync(path.join(tmpdir(), "uilaunch-catalog-"));
const hash = (data) => createHash("sha256").update(data).digest("hex");
const read = (file) => readFileSync(file, "utf8");

/** Read MDX as data, never execute it. Fenced TS examples remain verbatim for validation. */
function parseDocument(file) {
  const raw = read(file);
  const relative = path
    .relative(path.join(docsRoot, "content/docs"), file)
    .split(path.sep)
    .join("/");
  const id = relative.replace(/\.mdx$/, "");
  const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  const title =
    raw.match(/^title:\s*(.+)$/m)?.[1]?.replace(/^['"]|['"]$/g, "") || id;
  const examples = [
    ...body.matchAll(/^```(tsx|jsx|ts)\s*\n([\s\S]*?)^```/gm),
  ].map((match, index) => ({
    name: `Example ${index + 1}`,
    code: match[2].trim(),
    source: `content/docs/${relative}:${raw.slice(0, raw.indexOf(body) + match.index).split("\n").length}`,
  }));
  // Retain prose, tables and code; omit website-only MDX/JSX rendering and image tags.
  const text = body
    .split(/(^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\2[ \t]*$)/gm)
    .map((part, index) =>
      index % 3 === 1
        ? part
        : index % 3 === 2
          ? ""
          : part
              .replace(/^import [^\n]*;[ \t]*$/gm, "")
              .replace(
                /<\/?(?:IconGallery|ThemePaletteComparison|div)[^>]*>/g,
                "",
              )
              .replace(/!\[[^\]]*\]\([^)]*\)/g, ""),
    )
    .join("")
    .trim();
  const description =
    raw.match(/^description:\s*(.+)$/m)?.[1]?.replace(/^['"]|['"]$/g, "") ||
    title;
  return {
    id,
    title,
    description,
    source: `content/docs/${relative}`,
    sha256: hash(raw),
    text,
    examples,
  };
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    });
}

try {
  const registry = JSON.parse(
    execFileSync("npm", ["view", `${packageName}@${version}`, "--json"], {
      encoding: "utf8",
      maxBuffer: 4e6,
    }),
  );
  const [packed] = JSON.parse(
    execFileSync(
      "npm",
      [
        "pack",
        `${packageName}@${version}`,
        "--ignore-scripts",
        "--pack-destination",
        scratch,
        "--json",
      ],
      { encoding: "utf8", maxBuffer: 4e6 },
    ),
  );
  assert.equal(
    packed.integrity,
    registry.dist.integrity,
    "Registry/tarball integrity mismatch",
  );
  const modules = path.join(scratch, "node_modules");
  const packageRoot = path.join(modules, packageName);
  mkdirSync(packageRoot, { recursive: true });
  execFileSync("tar", [
    "-xzf",
    path.join(scratch, packed.filename),
    "--strip-components=1",
    "-C",
    packageRoot,
  ]);
  const pkg = JSON.parse(read(path.join(packageRoot, "package.json")));
  assert.equal(pkg.name, packageName);
  assert.equal(pkg.version, version);
  // Link only the consumer's type dependencies into this disposable workspace.
  for (const name of readdirSync(path.join(consumerRoot, "node_modules"))) {
    if (name === ".bin" || name.startsWith(".")) continue;
    const source = path.join(consumerRoot, "node_modules", name);
    const dest = path.join(modules, name);
    if (name === "@manueldev25") {
      for (const child of readdirSync(source))
        if (child !== "ui-launch-native")
          symlinkSync(path.join(source, child), path.join(dest, child));
    } else if (!existsSync(dest)) symlinkSync(source, dest);
  }
  const documents = walk(path.join(docsRoot, "content/docs"))
    .filter((file) => file.endsWith(".mdx") && !file.includes("/web-icons/"))
    .map(parseDocument);
  const manifest = JSON.parse(read(path.join(root, "scripts/components.json")));
  const examples = [];
  for (const doc of documents)
    for (const example of doc.examples) {
      const file = path.join(scratch, `example-${examples.length}.tsx`);
      writeFileSync(file, example.code);
      examples.push({ file, source: example.source });
    }
  const supplemental = walk(path.join(root, "scripts/examples"))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => ({
      name: path.basename(file, ".tsx"),
      code: read(file).trim(),
      source: path.relative(root, file).split(path.sep).join("/"),
    }));
  for (const example of supplemental) {
    const file = path.join(scratch, `example-${examples.length}.tsx`);
    writeFileSync(file, example.code);
    examples.push({ file, source: example.source });
  }
  const declarations = manifest
    .map(
      (entry, index) =>
        `import * as C${index} from '${packageName}/${entry.route}';\nexport type Props${index} = React.ComponentProps<typeof C${index}.${entry.select}>;`,
    )
    .join("\n");
  const entryFile = path.join(scratch, "contracts.tsx");
  writeFileSync(
    entryFile,
    `import type React from 'react';\n${declarations}\n`,
  );
  const program = ts.createProgram(
    [entryFile, ...examples.map((e) => e.file)],
    {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      types: ["react"],
      typeRoots: [path.join(modules, "@types")],
      ignoreDeprecations: "6.0",
    },
  );
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    for (const d of diagnostics) {
      const origin =
        examples.find((e) => e.file === d.file?.fileName)?.source ||
        d.file?.fileName;
      console.error(
        `${origin}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`,
      );
    }
    throw new Error(
      "Published contracts or documentation examples failed TypeScript validation. Snapshot not written.",
    );
  }
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entryFile);
  const components = manifest.map((entry, index) => {
    const declaration = source.statements.find(
      (n) => ts.isTypeAliasDeclaration(n) && n.name.text === `Props${index}`,
    );
    const type = checker.getTypeFromTypeNode(declaration.type);
    const props = checker
      .getPropertiesOfType(type)
      .map((symbol) => {
        const decl =
          symbol.valueDeclaration || symbol.declarations?.[0] || declaration;
        const relative = path
          .relative(
            realpathSync(packageRoot),
            realpathSync(decl.getSourceFile().fileName),
          )
          .split(path.sep)
          .join("/");
        const own =
          relative.startsWith("system/") &&
          !relative.startsWith("system/internal/") &&
          !relative.includes("/style.types.");
        return {
          name: symbol.name,
          type:
            ts.isPropertySignature(decl) && decl.type
              ? decl.type.getText()
              : checker.typeToString(
                  checker.getTypeOfSymbolAtLocation(symbol, decl),
                  decl,
                  ts.TypeFormatFlags.NoTruncation |
                    ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope,
                ),
          required: !(symbol.flags & ts.SymbolFlags.Optional),
          description: ts.displayPartsToString(
            symbol.getDocumentationComment(checker),
          ),
          inherited: !own,
          source: own ? relative : "native/style props",
        };
      })
      .sort(
        (a, b) =>
          Number(a.inherited) - Number(b.inherited) ||
          Number(b.required) - Number(a.required) ||
          a.name.localeCompare(b.name, "en"),
      );
    assert.ok(props.length, `No props resolved for ${entry.name}`);
    const doc = documents.find((doc) => doc.id === entry.document);
    assert.ok(doc, `Missing documentation ${entry.document}`);
    const related = [...doc.examples, ...supplemental].filter((e) =>
      e.code.includes(entry.expression),
    );
    return {
      ...entry,
      props,
      examples: related,
      description: entry.description || doc.description,
      resourceUri: `uilaunch://components/${encodeURIComponent(entry.name)}`,
      documentationUri: `uilaunch://docs/${doc.id}`,
    };
  });
  let validatedPropRows = 0;
  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const document of documents) {
    let component;
    for (const line of document.text.split("\n")) {
      if (line.startsWith("### "))
        component = components.find(
          (entry) => normalize(entry.name) === normalize(line.slice(4)),
        );
      if (!component || !/^\|\s*`/.test(line)) continue;
      const columns = line
        .split(/(?<!\\)\|/)
        .map((value) => value.trim())
        .slice(1, -1);
      if (!["Yes", "No"].includes(columns[2])) continue;
      const name = columns[0].replace(/`/g, "");
      const prop = component.props.find((prop) => prop.name === name);
      assert.ok(
        prop,
        `${document.id}: documented prop ${component.name}.${name} is not published`,
      );
      assert.equal(
        prop.required,
        columns[2] === "Yes",
        `${document.id}: required flag differs for ${component.name}.${name}`,
      );
      validatedPropRows++;
    }
  }
  const requirePackage = createRequire(path.join(packageRoot, "package.json"));
  for (const entry of components) {
    const route = entry.import.match(/from ['"]([^'"]+)['"]/)?.[1];
    requirePackage.resolve(route);
  }
  const icons = ["functional", "informative", "navigation"].flatMap(
    (category) =>
      readdirSync(path.join(packageRoot, "system/icons", category))
        .filter((f) => f.endsWith(".d.ts") && f !== "index.d.ts")
        .sort()
        .map((file) => {
          const name = file.replace(".d.ts", "");
          const route = `${packageName}/icons/${category}`;
          requirePackage.resolve(`${route}/${name}`);
          requirePackage.resolve(route);
          return {
            name,
            category,
            import: `import ${name} from '${route}/${name}';`,
            categoryImport: `import {${name}} from '${route}';`,
          };
        }),
  );
  const iconFile = path.join(scratch, "icon-imports.tsx");
  writeFileSync(
    iconFile,
    icons
      .map(
        (icon, index) =>
          `import Icon${index} from '${packageName}/icons/${icon.category}/${icon.name}';\nimport {${icon.name} as CategoryIcon${index}} from '${packageName}/icons/${icon.category}';`,
      )
      .join("\n"),
  );
  const iconProgram = ts.createProgram(
    [iconFile],
    program.getCompilerOptions(),
  );
  const iconDiagnostics = ts.getPreEmitDiagnostics(iconProgram);
  assert.equal(
    iconDiagnostics.length,
    0,
    ts.formatDiagnosticsWithColorAndContext(iconDiagnostics, {
      getCurrentDirectory: () => scratch,
      getCanonicalFileName: (file) => file,
      getNewLine: () => "\n",
    }),
  );
  // Use only values from npm 3.2.0, never the newer uncommitted library checkout.
  const originalTheme = requirePackage("./system/theme/appTheme.js").default;
  const atlanticTheme = requirePackage(
    "./system/theme/atlanticTheme.js",
  ).default;
  const typeDependencies = Object.fromEntries(
    ["react", "react-native", "@types/react"].map((name) => [
      name,
      JSON.parse(
        read(path.join(consumerRoot, "node_modules", name, "package.json")),
      ).version,
    ]),
  );
  const data = {
    schemaVersion: 1,
    package: {
      name: pkg.name,
      version: pkg.version,
      peerDependencies: pkg.peerDependencies,
      dependencies: pkg.dependencies,
      exports: pkg.exports,
      themes: {
        original: originalTheme.colors,
        atlantic: atlanticTheme.colors,
      },
    },
    provenance: {
      validatedPropRows,
      typeDependencies,
      npm: {
        tarball: registry.dist.tarball,
        integrity: registry.dist.integrity,
      },
      docs: {
        commit: execFileSync("git", ["-C", docsRoot, "rev-parse", "HEAD"], {
          encoding: "utf8",
        }).trim(),
        contentSha256: hash(
          documents.map((d) => `${d.source}:${d.sha256}`).join("\n"),
        ),
      },
      validatedExamples: examples.length,
      notes: [
        "The published npm 3.2.0 declarations take precedence over documentation tables labelled 3.0.0; every stored TS/TSX/JSX example was typechecked against the published tarball.",
        "93 individual icon imports and category named imports were also typechecked against the published tarball.",
        "This snapshot includes the published range, checkbox accessibility and theme contrast fixes in npm 3.2.0.",
        "react-native-safe-area-context is required by the documented app setup although it is not a direct package peer; react-native-asset links the bundled fonts.",
        "Some guides describe API contracts inherited from 3.0.0, compatible with 3.2.0. This snapshot uses checked-out documentation and published package declarations.",
      ],
    },
    components,
    documents,
    icons,
  };
  // Intern shared native/style contracts and reference examples instead of duplicating them.
  const propDefinitions = {};
  const storedComponents = components.map((component) => ({
    ...component,
    props: component.props.map((prop) => {
      const id = hash(JSON.stringify(prop)).slice(0, 16);
      assert.ok(
        !propDefinitions[id] ||
          JSON.stringify(propDefinitions[id]) === JSON.stringify(prop),
        "Prop ID collision",
      );
      propDefinitions[id] = prop;
      return id;
    }),
    examples: component.examples.map((example) => example.source),
  }));
  const output =
    JSON.stringify(
      {
        ...data,
        components: storedComponents,
        propDefinitions,
        supplementalExamples: supplemental,
      },
      null,
      2,
    ) + "\n";
  const destination = path.join(root, "data/catalog.json");
  if (args.includes("--check"))
    assert.equal(
      read(destination),
      output,
      "Catalog drift. Run data:sync and review the diff.",
    );
  else {
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, output);
  }
  console.log(
    `${args.includes("--check") ? "Verified" : "Generated"} ${components.length} component APIs, ${documents.length} documents, ${icons.length} icons; ${examples.length} examples typechecked against npm ${version}.`,
  );
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
