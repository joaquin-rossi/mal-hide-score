import { test, expect } from "./fixtures.js";

const TITLE = "/anime/5114/Title";
const LIST = "/anime/genre/1/Action";

test("oculta el puntaje y el ranking en la ficha", async ({ openPage }) => {
    const page = await openPage(TITLE);

    await expect(page.locator(".fl-l.score")).toHaveText("-");
    await expect(page.locator(".numbers.ranked")).toHaveText("Ranked -");
    await expect(page.locator("[data-id=info1]")).toContainText("Score: -1 (scored by");
    await expect(page.locator("[data-id=info2]")).toContainText("Ranked: -2");
    await expect(page.locator(".numbers.popularity")).toHaveText("Popularity #3");
});

test("la pista compara cada título con su propio puntaje", async ({ openPage }) => {
    const page = await openPage(LIST, { cutoff: 8.5, visibleStatuses: [] });

    await expect(page.locator(".score-label")).toHaveText(["≥ 8.5", "≥ 8.5", "< 8.5", "< 8.5", "< 8.5", "N/A"]);
});

test("por defecto muestra completed, on hold y dropped", async ({ openPage }) => {
    const page = await openPage(LIST);

    await expect(page.locator(".score-label")).toHaveText(["-", "9.11", "8.39", "7.82", "-", "N/A"]);
});

test("reconoce el estado al agregar el título desde la ficha", async ({ openPage }) => {
    const page = await openPage(TITLE);
    await expect(page.locator(".fl-l.score")).toHaveText("-");

    const setStatus = status => page.evaluate(status => {
        const block = document.querySelector(".js-user-status-block");
        block.innerHTML = `<select name="myinfo_status"><option value="${status}"></option></select>`;
    }, status);

    await setStatus(2);
    await expect(page.locator(".fl-l.score")).toHaveText("9.11");
    await setStatus(1);
    await expect(page.locator(".fl-l.score")).toHaveText("-");
});

test("oculta y revela el gráfico de votos", async ({ openPage }) => {
    const page = await openPage(`${TITLE}/stats`);
    const chart = page.locator(".score-stats");
    const percent = chart.getByText("48.8%");

    await expect(percent).toBeHidden();
    await expect(chart.locator("td.score-label")).toHaveText(["10", "9"]);

    await chart.hover();
    await expect(percent).toBeVisible();
    await chart.click();
    await expect(percent).toBeHidden();
});

test("no toca la nota del usuario", async ({ openPage }) => {
    const page = await openPage("/topanime.php");

    await expect(page.locator(".top-ranking-score-col")).toHaveText("-");
    await expect(page.locator(".your-score")).toHaveText("10");
    await expect(page.locator(".your-score .score-label")).toBeVisible();
});

test("oculta puntajes en medio de un texto", async ({ openPage }) => {
    const page = await openPage("/");

    await expect(page.locator(".info")).toHaveText(["TV, 13 eps, scored -", "TV, 0 eps, scored N/A"]);
    await expect(page.locator(".info").nth(1)).toBeVisible();
});

test("oculta la columna de puntaje de la búsqueda", async ({ openPage }) => {
    const page = await openPage("/anime.php?q=naruto");

    await expect(page.locator("tr").nth(1).locator("td")).toHaveText(["", "Naruto add", "TV", "220", "-"]);
    await expect(page.locator("tr").first()).toBeVisible();
});

test("revela con hover y vuelve a ocultar con clic", async ({ openPage }) => {
    const page = await openPage(TITLE);
    const score = page.locator(".fl-l.score");

    await expect(score).toHaveAttribute("title", "Keep hovering to reveal");
    await score.hover();
    await expect(score).toHaveText("9.11");
    await expect(page.locator(".numbers.ranked")).toHaveText("Ranked -");
    await expect(score).toHaveAttribute("title", "Click to hide");
    await score.click();
    await expect(score).toHaveText("-");
});

test("no revela si el mouse sale antes de tiempo", async ({ openPage }) => {
    const page = await openPage(TITLE);
    const score = page.locator(".fl-l.score");

    await score.hover();
    await page.waitForTimeout(200);
    await page.locator(".numbers.popularity").hover();
    await page.waitForTimeout(800);
    await expect(score).toHaveText("-");
});

test("revela y oculta con el teclado", async ({ openPage }) => {
    const page = await openPage(TITLE);
    const score = page.locator(".fl-l.score [tabindex]");

    await score.focus();
    await page.keyboard.press("Enter");
    await expect(score).toHaveText("9.11");
    await page.keyboard.press("Space");
    await expect(score).toHaveText("-");
});

test("nada se corre al revelar", async ({ openPage }) => {
    const page = await openPage(TITLE);
    const popularity = page.locator(".numbers.popularity");
    const before = await popularity.boundingBox();

    await page.locator(".numbers.ranked").hover();
    await expect(page.locator(".numbers.ranked")).toHaveText("Ranked #2");
    expect(await popularity.boundingBox()).toEqual(before);
});

test("oculta elementos que llegan más tarde", async ({ openPage }) => {
    const page = await openPage(LIST);

    await page.evaluate(() => {
        document.body.insertAdjacentHTML("beforeend", '<div class="score-label" id="late">7.77</div>');
    });
    await expect(page.locator("#late")).toHaveText("-");
});

test("al desactivarla muestra todo sin recargar", async ({ openPage, popup }) => {
    const page = await openPage(TITLE);
    await expect(page.locator(".fl-l.score")).toHaveText("-");

    await popup.evaluate(() => chrome.storage.sync.set({ enabled: false }));
    await expect(page.locator(".fl-l.score")).toHaveText("9.11");
    await expect(page.locator(".numbers.ranked")).toHaveText("Ranked #2");
    await expect(page.locator(".fl-l.score")).toHaveAttribute("title", "indicates a weighted score.");
});
