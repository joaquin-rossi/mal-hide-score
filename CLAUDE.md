# mal-hide-score

Extensión de Chrome (Manifest V3) que oculta puntajes y rankings en MyAnimeList. JavaScript sin dependencias ni bundler: lo que está en `src/` es lo que se publica.

## Comandos

- `npm run lint` y `npm test`: correr ambos antes de commitear. La primera vez hace falta `npx playwright install chromium`.
- `npx playwright test -g "texto"`: un solo test.
- `make dist`: arma el zip para la Chrome Web Store.

## Estructura

- `src/content.css`: oculta los valores desde el primer render. El script los libera con `data-mhs-ready`.
- `src/content.js`: encuentra los valores, los reemplaza y maneja cómo se revelan.
- `src/popup.*`: configuración, guardada en `chrome.storage.sync`.
- `tests/`: Playwright con la extensión real y copias simplificadas de MAL en `tests/pages/`.

## A tener en cuenta

- **Ante la duda, ocultar.** Si no se reconoce el estado de un título o falta cargar algo, el puntaje queda oculto. Mostrar un spoiler es el peor error.
- Una página nueva necesita su selector en `content.js` y en `content.css` (si no, el puntaje se ve al cargar), su URL en `matches` del manifest y un test.
- Los valores por defecto están en `DEFAULTS` de `content.js` y en `popup.js`: cambiar los dos.
- La página llega de a partes. Un elemento puede existir antes que su texto, y el puntaje antes que el botón con su estado.
- Nunca ocultar la nota del propio usuario (`.your-score`).
- Los valores se envuelven en `<mhs-value>` y no en `<span>`, porque MAL les da estilo a los `span`.
- MAL anida tablas: en los selectores de tablas, usar `>`.
- Al revelar no se tiene que mover nada, y el espacio reservado no puede dar pistas del valor.
- `chrome.storage.sync` admite 120 escrituras por minuto: agrupar los cambios continuos.
- Los tests no detectan cambios en el HTML de MAL. Si se tocan selectores, comprobarlos también en el sitio real.

## Convenciones

- Comentarios, tests, commits y PRs en español. Interfaz, README y `PRIVACY.md` en inglés.
- Las variables con elementos del DOM empiezan con `$`.
- `master` está protegida: todo entra por PR, con el CI aprobado y squash merge.
- Si cambia qué datos se leen o guardan, actualizar `PRIVACY.md`.

## Publicar una versión

1. Subir `version` en `src/manifest.json` con un PR.
2. Pushear el tag `vX.Y.Z` correspondiente: GitHub Actions crea el release con el zip.
3. Subir el zip a la Chrome Web Store a mano.
