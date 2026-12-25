import { test, expect, getConfig } from "./fixtures.js";

test("valores iniciales", async ({ popup }) => {
    await expect(popup.getByLabel("Hide scores")).toBeChecked();
    await expect(popup.getByLabel("Above or below hint")).not.toBeChecked();
    await expect(popup.getByLabel("Hide ranking")).toBeChecked();
    await expect(popup.getByLabel("2s")).toBeChecked();
    expect(await popup.locator("[name=status]:checked + span").allTextContents())
        .toEqual(["On hold", "Completed", "Dropped"]);
});

test("recuerda el cutoff al desactivar y volver a activar", async ({ popup }) => {
    const hint = popup.getByLabel("Above or below hint");

    await hint.check();
    await popup.getByLabel("Increase cutoff").click();
    await expect.poll(() => getConfig(popup)).toMatchObject({ cutoff: 7.1 });

    await hint.uncheck();
    await expect.poll(() => getConfig(popup)).toMatchObject({ cutoff: null, lastCutoff: 7.1 });

    await popup.reload();
    await hint.check();
    await expect.poll(() => getConfig(popup)).toMatchObject({ cutoff: 7.1 });
});

test("corrige valores inválidos", async ({ popup }) => {
    await popup.getByLabel("Above or below hint").check();
    const cutoff = popup.getByRole("spinbutton");

    await cutoff.fill("99");
    await cutoff.blur();
    await expect(cutoff).toHaveValue("10");

    await cutoff.fill("");
    await cutoff.blur();
    await expect(cutoff).toHaveValue("10");
});

test("mantener apretado + no supera la cuota de escrituras", async ({ popup }) => {
    await popup.getByLabel("Above or below hint").check();
    await expect.poll(() => getConfig(popup)).toMatchObject({ cutoff: 7 });
    await popup.evaluate(() => {
        window.writes = 0;
        chrome.storage.onChanged.addListener(() => window.writes++);
    });

    await popup.getByLabel("Increase cutoff").hover();
    await popup.mouse.down();
    await popup.waitForTimeout(1500);
    await popup.mouse.up();

    const value = Number(await popup.getByRole("spinbutton").inputValue());
    expect(value).toBeGreaterThan(7.3);
    await expect.poll(() => getConfig(popup)).toMatchObject({ cutoff: value });
    expect(await popup.evaluate(() => window.writes)).toBeLessThanOrEqual(2);
});

test("guarda el tiempo de hover y los estados", async ({ popup }) => {
    await popup.getByText("0.5s").click();
    await popup.getByText("Watching").click();
    await popup.getByText("Dropped").click();

    await expect.poll(() => getConfig(popup)).toMatchObject({ holdMs: 500 });
    await expect.poll(async () => (await getConfig(popup)).visibleStatuses.sort()).toEqual([1, 2, 3]);
});

test("no pierde cambios hechos antes de cargar la configuración", async ({ popup }) => {
    await popup.addInitScript(() => {
        const get = chrome.storage.sync.get.bind(chrome.storage.sync);
        chrome.storage.sync.get = (keys, callback) => {
            if (!callback) return get(keys);
            setTimeout(() => get(keys, callback), 500);
        };
    });
    await popup.reload();

    await popup.getByLabel("Above or below hint").check();
    await expect.poll(() => getConfig(popup)).toMatchObject({ cutoff: 7 });
});
