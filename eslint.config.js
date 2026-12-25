import js from "@eslint/js";
import globals from "globals";

export default [
    js.configs.recommended,
    {
        files: ["src/**/*.js"],
        languageOptions: {
            sourceType: "script",
            globals: { ...globals.browser, chrome: "readonly" },
        },
    },
    {
        files: ["tests/**/*.js", "*.config.js"],
        languageOptions: { globals: { ...globals.node, ...globals.browser, chrome: "readonly" } },
        // Playwright exige `({}, use)` en los fixtures sin dependencias.
        rules: { "no-empty-pattern": "off" },
    },
];
