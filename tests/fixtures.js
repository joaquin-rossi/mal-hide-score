import { test as base, chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

export { expect } from "@playwright/test";

const EXTENSION = path.resolve(import.meta.dirname, "../src");

// Chrome deriva el id de una extensión sin empaquetar a partir de su ruta.
const EXTENSION_ID = createHash("sha256").update(EXTENSION).digest("hex").slice(0, 32)
    .replace(/./g, digit => String.fromCharCode(97 + parseInt(digit, 16)));

const PAGES = {
    "/": "home",
    "/anime/5114/Title": "title",
    "/anime/5114/Title/stats": "stats",
    "/anime/genre/1/Action": "list",
    "/topanime.php": "top",
    "/anime.php": "search",
};

export const test = base.extend({
    // Un Chromium con la extensión cargada y páginas locales en lugar de MAL.
    context: async ({}, use) => {
        const context = await chromium.launchPersistentContext("", {
            channel: "chromium",
            args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
        });
        await context.route(/^https?:/, route => {
            const url = new URL(route.request().url());
            const name = url.hostname === "myanimelist.net" && PAGES[url.pathname];
            if (!name) return route.abort();
            return route.fulfill({
                contentType: "text/html",
                body: readFileSync(path.join(import.meta.dirname, "pages", `${name}.html`)),
            });
        });
        await use(context);
        await context.close();
    },

    popup: async ({ context }, use) => {
        const popup = await context.newPage();
        await popup.goto(`chrome-extension://${EXTENSION_ID}/popup.html`);
        await use(popup);
    },

    // Guarda la configuración y abre una página de MAL.
    openPage: async ({ context, popup }, use) => {
        await use(async (url, config = {}) => {
            await popup.evaluate(config => chrome.storage.sync.set(config), { holdMs: 500, ...config });
            const page = await context.newPage();
            await page.goto(`https://myanimelist.net${url}`);
            return page;
        });
    },
});

export function getConfig(popup) {
    return popup.evaluate(() => chrome.storage.sync.get());
}
