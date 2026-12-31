# Revisión del MCP para UI Launch Native 3.1.0

## Estado inicial respetado

Antes de editar existían cambios locales en `src/server.ts` y `tsconfig.json`,
además de `.vscode/` y `screens/` sin seguimiento. Se conservaron las dos
herramientas de consulta que ya se habían implementado y el include de TypeScript.
No se modificaron los archivos locales de VS Code ni las capturas. El repositorio
de documentación estaba limpio. La librería principal tenía cambios de la revisión
de contraste anterior; no se modificaron ni se incorporaron al catálogo de 3.1.0.

## Hallazgos corregidos

El servidor definía manualmente Checkbox y ButtonSubmit. Usaba el scope
`@madefordevs1999`, omitía descripciones de herramientas y devolvía una excepción
genérica para nombres desconocidos. No tenía README, pruebas, lint, recursos,
prompts ni una forma reproducible de actualizar los datos.

Checkbox marcaba `onValueChange` como opcional, aunque el contrato publicado lo
requiere. `wrapperProps` es el Pressable propio de UI Launch, con sus props de
estilo admitidas, no simplemente PressableProps nativo. ButtonSubmit usaba `title`
en su ejemplo, pero hereda `text` requerido de Button; las props heredadas tampoco
son ButtonProps nativas. Estas diferencias se obtienen ahora de npm, no de objetos
manuales.

La publicación verificada es `@manueldev25/ui-launch-native@3.1.0`, pública y sin
necesidad de un registro privado. Los peers, exports y presets del snapshot
corresponden al tarball identificado en `provenance`. El scope anterior aún aparece
en el antiguo despliegue web; no se utiliza como fuente.

## Diseño resultante

Se mantiene el servidor TypeScript por stdio, actualizado a SDK 2.6.0. Una factoría
sin efectos secundarios permite pruebas y reutilización; la entrada CLI valida el
snapshot antes de escuchar, reserva stdout para MCP y cierra al recibir señales.
La documentación no se evalúa como MDX ni los argumentos se interpretan como rutas.

Las herramientas distinguen descubrimiento, contratos, ejemplos, documentación e
iconos. Sus esquemas validan límites, claves y paginación; anuncian salidas
estructuradas y comportamiento de solo lectura. El SDK limita el tamaño estructural
de entradas antes de Zod. Los errores de dominio permiten corregir la consulta y
los recursos ausentes conservan su error de protocolo.

Los recursos proporcionan lecturas completas optativas. El prompt compose-ui
prepara una tarea con datos verificados; no llama a un LLM. No se agregaron red en
runtime, HTTP, scraping periódico, índices vectoriales ni una base de datos.

El generador descarga con npm el tarball exacto, contrasta la integridad reportada,
consulta las declaraciones con TypeScript y compila ejemplos en un workspace
temporal. Reutiliza únicamente los tipos de la app consumidora y registra sus
versiones; no escribe en la app. El contenido local queda identificado por hash y
commit. La presencia/obligatoriedad de las props de 295 filas se compara con npm.
Las expresiones completas de tipos las proporcionan las declaraciones, no las tablas.

Las definiciones de props se comparten en el snapshot y los ejemplos se almacenan
una vez. El servidor hidrata estas referencias al cargar y devuelve solo la página
solicitada por cada herramienta. Esto reduce duplicación y evita cargar toda la
biblioteca en el contexto del agente.

## SDK y herramientas de desarrollo

Se siguieron las guías oficiales de
[tools y salidas estructuradas](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/servers/tools.md),
[recursos](https://ts.sdk.modelcontextprotocol.io/v2/servers/resources),
[prompts](https://ts.sdk.modelcontextprotocol.io/v2/servers/prompts) y
[stdio, logs y cierre](https://ts.sdk.modelcontextprotocol.io/v2/serving/stdio).
Se verificó el comportamiento contra el SDK instalado y mediante el cliente real.

TypeScript 7 no cumple el peer range de typescript-eslint 8.79.0 (`<6.1.0`). Se
unificó el build y la extracción en TypeScript 6.0.3 para usar una combinación
compatible y una API estable del compilador, evitando un segundo compilador y
resoluciones forzadas. ESLint y Prettier quedan disponibles como scripts.
Las actualizaciones compatibles del lockfile y Zod 4.6.7 resolvieron los avisos
iniciales de npm audit; no se ejecutó audit fix con force.

## Validación y límites

Comprobaciones locales aprobadas con Node 24:

- Instalación limpia mediante `npm ci --ignore-scripts` desde el lockfile.
- TypeScript, ESLint, Prettier y build.
- 13 pruebas con cliente MCP real por stdio: los 47 contratos y sus ejemplos,
  paginación, inputs inválidos, errores de dominio, recursos, prompts, compatibilidad
  del protocolo 2025 y cierre por EOF. Sin mensajes ajenos al protocolo en stdout.
- MCP Inspector CLI descubre las siete herramientas.
- `data:check` regenera sin diferencias: 78 ejemplos, 93 pares de imports de iconos
  y 295 filas de props. El contenido queda asociado al commit de documentación
  `3f27d83c3462d1daeefb941cae20d78f6cb36688` y su hash.
- Checker original de la web: 72 ejemplos, 93 pares de iconos, 132 imports y nueve
  roles de tema, con cero errores contra npm 3.1.0.
- `npm audit`: cero vulnerabilidades tras actualizar dependencias compatibles.
- La documentación fuente sigue limpia; las configuraciones y capturas locales
  previas del MCP permanecen sin modificar.

Se añadió `.github/workflows/ci.yml` para repetir los checks autocontenidos en
Node 24 con permisos de lectura. Se ejecuta con cada push y pull request; los resultados remotos se consultan
en GitHub Actions. La regeneración no es parte del CI:
requiere los repositorios de contenido y una app con tipos nativos, por lo que se
realiza deliberadamente y se revisa su snapshot.
Los ejemplos se validan como TypeScript y los iconos como imports individuales y
nombrados de categoría. Esto no sustituye la ejecución nativa de una app ni afirma
soporte de Expo/web. El servidor se limita deliberadamente a la release publicada;
para incorporar cambios futuros hay que regenerar, revisar y probar el snapshot.

## Actualización publicada 3.1.1

La referencia actual se regeneró desde npm 3.1.1 tras el dry-run y la publicación
por GitHub Actions con Trusted Publishing. Ahora incluye las correcciones de
contraste, los contratos directos de accesibilidad del checkbox y dos ejemplos
suplementarios nuevos: CheckboxAccessibility y RangeSliderMinimum.
Se verifican 80 ejemplos, 295 filas documentadas y 93 imports de iconos; las 14
pruebas del servidor stdio pasan, incluida la consulta de las nuevas props.
`data:check` reproduce el snapshot sin diferencias. Las secciones anteriores
registran la revisión inicial de 3.1.0 y conservan sus resultados históricos.
