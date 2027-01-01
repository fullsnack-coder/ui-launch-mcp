# UI Launch Native MCP

Servidor MCP local de consulta para **`@manueldev25/ui-launch-native@3.2.0`**.
Permite descubrir componentes, consultar contratos publicados, recuperar ejemplos
TypeScript verificados y preparar tareas de composición para un agente.

El servidor usa stdio y funciona sin red una vez instalado. No instala paquetes
en las apps, no ejecuta código del usuario y no llama a un modelo. La librería UI Launch está publicada en npm; el servidor se ejecuta localmente.

## Uso desde npm

Con Node 24, configura el cliente MCP con este comando (descarga el paquete en la primera ejecución):

```json
{
  "mcpServers": {
    "uilaunch-native": {
      "command": "npx",
      "args": ["--yes", "@manueldev25/uilaunch-mcp@1.0.0"]
    }
  }
}
```

Reinicia el cliente tras guardar la configuración. El cliente debe encontrar Node y npx en su PATH; en aplicaciones gráficas puede ser necesario usar la ruta absoluta de npx. Para instalaciones repetibles se fija aquí la versión del servidor. La versión npm 1.0.0 del servidor incluye el catálogo de UI Launch Native 3.1.1; el catálogo del repositorio corresponde a 3.2.0 y funciona sin red después de instalar el paquete. Para una instalación global: `npm install -g @manueldev25/uilaunch-mcp@1.0.0` y usa `uilaunch-mcp` como comando.

## Desarrollo desde el repositorio

Usa **Node 24** y npm. Se admite Node 22.13 o posterior de la rama 22; el baseline
verificado aquí es Node 24.

```sh
npm ci
npm run build
node dist/server.js
```

El último comando espera solicitudes en stdin: no es una interfaz interactiva ni
un servidor HTTP. No imprime un banner en stdout porque ese canal transporta
JSON-RPC. Los errores se escriben en stderr. El cierre de stdin, SIGINT o SIGTERM
cierra el transporte.

No hace falta instalar React Native, sus peers ni clonar la documentación para
**usar** el MCP. El catálogo `data/catalog.json` está incluido en el repositorio y
se valida al iniciar. Las dependencias nativas solo son necesarias al regenerar
los contratos y comprobar los ejemplos.

## Configurar un cliente MCP

Después del build, configura el ejecutable Node y el archivo compilado usando
rutas absolutas. Ejemplo de formato `mcpServers` usado por varios clientes:

```json
{
  "mcpServers": {
    "uilaunch-native": {
      "command": "/Users/manuel/.nvm/versions/node/v24.21.0/bin/node",
      "args": ["/Users/manuel/workspace/uilaunch-mcp/dist/server.js"]
    }
  }
}
```

Adapta la ruta de Node a tu instalación. El cliente gráfico puede no heredar nvm
ni el PATH de tu terminal. No uses `npm start` como comando del cliente: la salida
del propio npm puede introducir banners en el canal del protocolo.

En VS Code, la misma entrada se coloca bajo `servers` y añade `"type": "stdio"`
en `.vscode/mcp.json`. La configuración local que ya existía en este repositorio
no se sobrescribe. El proceso funciona desde cualquier directorio de trabajo.

Para desarrollar, `npm run dev` ejecuta el código con tsx. Para inspeccionar:

```sh
npm run build
npm run inspect
# Alternativa sin abrir la interfaz web:
npm exec -- mcp-inspector --cli node dist/server.js --method tools/list
```

## Capacidades

| Herramienta              | Uso                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `get-package-info`       | Versión, peers, dependencia runtime, presets, requisitos de consulta y procedencia del snapshot.                                |
| `get-component-list`     | Descubre componentes y miembros compuestos; filtros `query`, `category`, `offset`, `limit`.                                     |
| `get-component-info`     | Props declaradas, tipos y obligatoriedad. `includeInherited` amplía a props nativas/de estilos; `prop` busca una prop concreta. |
| `get-component-examples` | Recupera un ejemplo verificado por índice, con el archivo de origen y referencia a la instalación.                              |
| `search-docs`            | Busca secciones y devuelve extractos de hasta 600 caracteres y URIs de recursos.                                                |
| `get-documentation`      | Lee una página por `documentId`; permite elegir una sección por índice.                                                         |
| `get-icons`              | Busca iconos y devuelve imports individuales y desde el índice de categoría.                                                    |

Se conservan los nombres existentes `get-component-list` y `get-component-info`.
Las respuestas ahora tienen esquemas explícitos, JSON textual y
`structuredContent`. La lista es paginada: tamaño predeterminado 20, máximo 50;
continúa con `nextOffset` hasta que sea `null`. Las búsquedas documentales aceptan
hasta 10 resultados. Las páginas de documentación se limitan a 24 000 caracteres
y avisan si hace falta elegir una sección.

Los errores de dominio llevan `isError: true` y explican cómo corregir la
consulta. Los argumentos se validan con Zod; las claves desconocidas se rechazan.
Las anotaciones declaran que las herramientas son de solo lectura, idempotentes
y no acceden a servicios externos. No se aceptan rutas ni URLs para leer archivos.

### Flujo sugerido para un agente

1. `get-package-info` y `get-documentation` con `{"documentId":"installation"}`.
2. `get-component-list` con `{"query":"ButtonSubmit"}`.
3. `get-component-info` con `{"componentName":"ButtonSubmit"}`. La prop requerida es **`text`**, no `title`.
4. `get-component-examples` con `{"componentName":"ButtonSubmit","index":0}`.
5. Para estilos, consulta una prop concreta: `{"componentName":"Box","prop":"p"}`. No todos los componentes admiten los shorthands de Box.
6. Para iconos: `get-icons` con `{"query":"PlusFilled","category":"functional"}`.

Los imports recomendados son `@manueldev25/ui-launch-native/Button`, `/ButtonSubmit`
o `/ThemeProvider`. ChipGroup se importa desde `/Chip` y los subcomponentes de
Tabs desde `/Tabs`. **OTPForm.Screen y OTPForm.Sheet** siguen usando
`@manueldev25/ui-launch-native/system/templates/OTPForm`: npm 3.1.1 no publica
un entrypoint corto `/OTPForm`.

Los iconos admiten `/icons/functional/PlusFilled` y exports nombrados de
`/icons/functional`; también existen las categorías `informative` y `navigation`.
En UI Launch Native 3.2.0, importa `useTheme` y `appTheme` como exports nombrados de `@manueldev25/ui-launch-native/theme`. Las rutas individuales `/system/theme/useTheme` y `/system/theme/appTheme` siguen siendo compatibles y son necesarias en 3.1.1.

Las rutas anteriores `/system/...` siguen siendo compatibles. No se afirma que
los índices se eliminen del bundle por tree shaking: el resultado depende de Metro.

### Recursos y prompt

- `uilaunch://package`: manifest, exports, colores publicados y procedencia.
- `uilaunch://components`: índice compacto.
- `uilaunch://components/{name}`: contrato completo y ejemplos de un componente.
- `uilaunch://docs/installation`, `/themes`, `/usage-guide`, `/theme-and-tokens`,
  `/icons` y páginas de componentes anunciadas por `resources/list`.

El prompt **`compose-ui`** recibe `componentName`, `goal` y `theme` (`original` o
`atlantic`). Prepara el contrato, un ejemplo y las instrucciones del preset.
El modelo del cliente compone la respuesta; el servidor no fabrica código mediante
heurísticas ni ejecuta solicitudes de generación.

## Cambios de la referencia 3.1.1

El snapshot incorpora los tipos y colores publicados con las correcciones de
RangeSlider y CheckboxWithLabel. Para consultar las props directas heredadas de
React Native, usa `get-component-info` con `componentName: "CheckboxWithLabel"`
y `prop: "accessibilityLabel"` (también `accessibilityHint` o
`accessibilityState`); `testID` identifica el control interactivo. El estado
checked/disabled y el nombre accesible predeterminado se derivan del componente.
Los ejemplos suplementarios `CheckboxAccessibility` y `RangeSliderMinimum`
compilan contra el paquete publicado e incluyen accesibilidad directa y pasos
anclados a un mínimo distinto de cero.

## Fuente de verdad y actualización

El catálogo contiene **47 APIs**, **39 páginas**, **93 iconos** y **81 ejemplos**:
72 proceden de MDX y nueve son ejemplos mínimos mantenidos en `scripts/examples`.
Los contratos se extraen de los `.d.ts` del tarball publicado de npm 3.2.0. Se
verifican los 81 ejemplos, 93 imports individuales/de categoría de iconos y 295
filas de tablas de props (existencia y obligatoriedad).

```sh
npm run data:sync -- \
  --docs /Users/manuel/workspace/personal-projects/ui-launch-native-docs \
  --consumer /Users/manuel/workspace/personal-projects/ui-launch/examples/npm-consumer

# Repetir la generación y fallar si el snapshot tiene diferencias:
npm run data:check -- \
  --docs /Users/manuel/workspace/personal-projects/ui-launch-native-docs \
  --consumer /Users/manuel/workspace/personal-projects/ui-launch/examples/npm-consumer
```

Solo estos comandos de mantenimiento requieren red, acceso de lectura a ambos
repositorios y una app consumidora con los tipos/dependencias nativas instalados.
Descargan el paquete exacto con `npm pack --ignore-scripts`; no cambian la app ni
sus manifests. Usan un directorio temporal que se elimina al terminar y rechazan
cambios si los ejemplos o tablas contradicen los contratos publicados.

`provenance` registra integridad y URL del tarball, commit/hash del contenido
MDX, baseline de tipos de la app y comprobaciones realizadas. Las props de
React Native corresponden a ese baseline; las APIs propias provienen del tarball.
El snapshot comparte definiciones de props y referencia ejemplos para no duplicarlos.
Revisa y versiona el diff de `data/catalog.json` junto con cambios al generador.

Para otra versión de UI Launch, actualiza deliberadamente el objetivo del
script y la validación de `src/catalog.ts`, revisa exports/documentación y repite
las comprobaciones. No se persigue `latest` silenciosamente.

## Comprobaciones

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm audit
```

El workflow [Validate MCP](.github/workflows/ci.yml) repite los checks autocontenidos con Node 24. La regeneración del catálogo se hace explícitamente con los repositorios fuente disponibles.

`npm test` compila y conecta un cliente real al proceso stdio desde otro directorio.
Comprueba descubrimiento, paginación, contratos, ejemplos, errores, recursos,
prompts, compatibilidad 2025 y cierre al recibir EOF. `npm run build` solo compila;
no requiere red ni regenera datos. `npm run format` aplica Prettier a los archivos
mantenidos; los datos generados y la configuración local quedan excluidos.

## Límites y decisiones

- Esta referencia del repositorio corresponde a **npm 3.2.0**, no al árbol local de la librería
  de desarrollo; incluye las correcciones de contraste y controles publicadas.
- Los ejemplos asumen la instalación documentada: peers nativos, plugin de
  Worklets, fonts, GestureHandlerRootView, SafeAreaProvider y ThemeProvider propio.
  Restyle no es necesario. Safe-area-context forma parte del setup aunque no sea
  un peer directo del manifest de la librería.
- La documentación conserva encabezados de contrato 3.0.0 compatibles con 3.2.0;
  prevalecen los tipos publicados. No se infieren defaults runtime desde `.d.ts`.
- OTPInput no tiene una página MDX dedicada. Su API se verifica en npm y su ejemplo
  específico está en `scripts/examples`; se enlaza OTPForm.Screen como composición.
- El sitio antiguo `uilaunch.com` todavía muestra el scope previo; el snapshot usa
  el checkout actualizado de la documentación, no scrapea ese despliegue.
- TypeScript 6.0.3 mantiene una API de compilador compatible con la generación y
  con typescript-eslint 8.79.0. El TypeScript 7 inicial no era compatible con el
  rango publicado del linter; se evitó instalar con `--force`.
- Se usa SDK MCP 2.6.0 y stdio; no se añadió HTTP, autenticación ni una base de
  datos porque esta configuración local no los necesita.
- La compilación de ejemplos valida tipos/imports, no reproduce pruebas nativas
  iOS/Android. No se anuncia soporte verificado de Expo o web.

Consulta [la revisión técnica](docs/REVIEW.md) para los hallazgos y la validación.

## Agent kit

[`agent-kit/`](agent-kit/) contains a reusable project `AGENTS.md` template and four task-specific skills for UI, theming, review and testing. They promote MCP discovery and version checks while preserving the consuming app's conventions. Copy and adapt them to your project; merge with existing instructions instead of overwriting them. See the [agent kit guide](agent-kit/README.md) for installation and examples.
