const DEFAULTS = {
    enabled: true,
    cutoff: null,
    hideRanking: true,
    holdMs: 2000,
    visibleStatuses: [2, 3, 4], // completed, on hold, dropped
};

// Estados de la lista del usuario, con los números que usa MAL.
const STATUS_BY_CLASS = {
    watching: 1,
    reading: 1,
    completed: 2,
    "on-hold": 3,
    onhold: 3,
    dropped: 4,
    plantowatch: 6,
    plantoread: 6,
};

// Un anime o manga dentro de un listado.
const ITEM = ".js-seasonal-anime, .ranking-list, .ranking-unit, .js-block-list tr, .list.di-t, .js-people-staff, .js-people-character, .js-people-manga";

// Zona que responde al mouse: más grande que el valor, que puede ser solo un guión.
const AREA = ".fl-l.score, .numbers.ranked, .js-statistics-info, .top-ranking-score-col, .scormem-item, .stars, .spaceit_pad, .js-block-list td";

// Espera antes de empezar, para no reaccionar al cruzar la página con el mouse.
const HOLD_DELAY_MS = 150;

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Elementos que se ocultan: { refresh, check }.
const items = new Map();

let config = DEFAULTS;

chrome.storage.sync.get(DEFAULTS, (stored) => {
    config = stored;
    run();

    // Los elementos van llegando mientras carga la página.
    new MutationObserver(run)
        .observe(document.documentElement, { childList: true, characterData: true, subtree: true });
    document.addEventListener("DOMContentLoaded", run);

    // Al cambiar el estado desde la ficha.
    document.addEventListener("change", run);
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;

    config = { ...config };
    for (const key in changes) {
        if (key in DEFAULTS) config[key] = changes[key].newValue ?? DEFAULTS[key];
    }
    items.forEach(item => item.refresh());
});

function run() {
    // Puntaje solo en su elemento. "Your score" es la nota del usuario: no se toca.
    // En /stats, las celdas <td> son los nombres de las filas del gráfico.
    setup(".score-label:not(td, .your-score *), .scormem-item.score, .score-val, .js-seasonal-anime .stars", $element => {
        const $text = findText($element);
        return $text && wrapText($text, 0, setupScore);
    });

    // Puntaje en medio de un texto: "scored 8.99".
    setup(".ranking-unit .info, .list.di-t .fn-grey4", $element => {
        return [...$element.childNodes].some($node => {
            const match = isText($node) && $node.data.match(/scored\s+(?=\d)/i);
            return match && wrapText($node, match.index + match[0].length, setupScore);
        });
    });

    // Columna "Score" de los resultados de búsqueda.
    setup(".js-block-list tr", $row => {
        const $header = $row.parentElement.rows[0];
        const column = [...$header.cells].findIndex($cell => $cell.textContent.trim() === "Score");
        const $cell = $row.cells[column];
        const $text = $row !== $header && $cell && findText($cell);
        return $text && wrapText($text, 0, setupScore);
    });

    // "Score:" y "Ranked:" en la barra lateral y en las tarjetas que aparecen al pasar el mouse.
    setup('.js-statistics-info[data-id="info2"], .hoverinfo .dark_text', $element => {
        const $label = $element.matches(".dark_text") ? $element : $element.querySelector(".dark_text");
        const $text = $label?.nextSibling;
        if (!$text || !isText($text)) return false;

        const label = $label.textContent.trim();
        if (label === "Score:") return wrapText($text, 0, setupScore);
        if (label === "Ranked:") return wrapText($text, 0, setupRanking);
        return false;
    });

    setup(".numbers.ranked strong", $element => {
        const $text = findText($element);
        return $text && wrapText($text, 0, setupRanking);
    });

    document.querySelectorAll("td.score-label").forEach($cell => {
        const $table = $cell.closest("table");
        if (!items.has($table)) setupChart($table);
    });

    hideInSearchBox();
    items.forEach(item => item.check());
}

// `callback` devuelve si encontró algo para ocultar.
function setup(selector, callback) {
    document.querySelectorAll(selector).forEach($element => {
        if ($element.hasAttribute("data-mhs-ready") || !isLoaded($element)) return;

        // Si no encontró nada, puede que falte cargar: se reintenta hasta el final.
        if (callback($element) || document.readyState !== "loading") {
            $element.setAttribute("data-mhs-ready", "");
        }
    });
}

// El contenido está completo cuando ya llegó algo que viene después.
function isLoaded($element) {
    if (document.readyState !== "loading") return true;

    // No se mira más arriba: los anuncios agregan elementos al final de la página.
    return Boolean($element.nextSibling || $element.parentElement?.nextSibling);
}

function isText($node) {
    return $node.nodeType === Node.TEXT_NODE;
}

// Puede haber también un ícono: solo se cambia el texto.
function findText($element) {
    return [...$element.childNodes].find($node => isText($node) && $node.data.trim());
}

// Mueve a un elemento propio el valor que empieza en `start`.
function wrapText($text, start, callback) {
    const offset = $text.data.slice(start).search(/\S/);
    if (offset === -1) return false;

    // "N/A"
    if (!/^#?\d/.test($text.data.slice(start + offset))) return false;

    const $value = $text.splitText(start + offset);
    const end = $value.data.search(/\s/);
    if (end !== -1) $value.splitText(end);

    // No es un <span> porque MAL les da estilo a los que están dentro del puntaje.
    const $wrapper = document.createElement("mhs-value");
    $value.replaceWith($wrapper);
    $wrapper.append($value);
    return callback($wrapper, $value);
}

// Las sugerencias del buscador se vuelven a dibujar solas, así que ahí no se puede revelar.
function hideInSearchBox() {
    if (!config.enabled) return;

    document.querySelectorAll("#top-search-bar .extra-info, .incremental-result-list .extra-info").forEach($info => {
        $info.childNodes.forEach($node => {
            if (!isText($node)) return;

            const hidden = $node.data.replace(/(Score:\s*)\d[\d.]*/, "$1-");
            if (hidden !== $node.data) $node.data = hidden;
        });
    });
}

// Estado del anime o manga en la lista del usuario, o null si no está o no se sabe.
function getStatus($element) {
    const $tooltip = $element.closest(".hoverinfo");
    if ($tooltip) {
        // rel="a5114" para anime, "m2" para manga.
        const [, type, id] = $tooltip.getAttribute("rel")?.match(/^([am])(\d+)$/) ?? [];
        const $button = id && document.querySelector(`[data-ga-click-param="${type}id:${id}"]`);
        return $button ? getButtonStatus($button.parentElement) : null;
    }

    const $item = $element.closest(ITEM);
    return $item ? getButtonStatus($item) : getPageStatus();
}

function getButtonStatus($container) {
    const selector = "[data-work-type][data-status], .button_add, .button_edit, .js-anime-watch-status, .js-manga-watch-status";
    const $buttons = [...$container.querySelectorAll(selector)];
    if ($container.matches(selector)) $buttons.push($container);

    for (const $button of $buttons) {
        for (const name of $button.classList) {
            if (name in STATUS_BY_CLASS) return STATUS_BY_CLASS[name];
        }
        if ($button.dataset.workType && Number($button.dataset.status)) {
            return Number($button.dataset.status);
        }
    }
    return null;
}

function getPageStatus() {
    // El formulario trae un estado por defecto aunque no esté en la lista:
    // en ese caso, además está el botón "Add to My List".
    const $block = document.querySelector(".js-user-status-block");
    if ($block) {
        if ($block.querySelector(".js-form-user-status-btn")) return null;
        return Number($block.querySelector("select[name=myinfo_status], select.js-form-user-status-select")?.value) || null;
    }

    if (document.querySelector(".btn-user-status-add-list")) return null;
    return Number(document.querySelector("#addtolist select[name=myinfo_status]")?.value) || null;
}

function setupScore($label, $text) {
    $label.setAttribute("data-mhs-value", "score");
    const original = $text.data;
    const score = Number(original);
    if (!original.trim() || isNaN(score)) return false; // "N/A"

    setupReveal($label, {
        show: () => $text.data = original,
        hide: () => $text.data = config.cutoff == null ? "-" :
            score < config.cutoff ? `< ${config.cutoff}` : `≥ ${config.cutoff}`,
    });
    return true;
}

function setupRanking($ranking, $text) {
    $ranking.setAttribute("data-mhs-value", "ranking");
    const original = $text.data;
    if (!original.includes("#")) return false; // "N/A"

    setupReveal($ranking, {
        show: () => $text.data = original,
        hide: () => $text.data = "-",
        enabled: () => config.hideRanking,
    });
    return true;
}

function setupChart($table) {
    setupReveal($table, {
        show: () => $table.setAttribute("data-mhs-revealed", ""),
        hide: () => $table.removeAttribute("data-mhs-revealed"),
        reveal: () => {
            $table.querySelectorAll(".updatesBar").forEach($bar => {
                $bar.style.transformOrigin = "left";
                $bar.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { duration: 400, easing: "ease-out" });
            });
        },
        $area: $table,
    });
}

function findArea($label) {
    return !$label.closest(".hoverinfo") && $label.closest(AREA) || $label;
}

function unblur($label) {
    $label.animate(
        { filter: ["blur(6px)", "blur(0)"], opacity: [0.4, 1] },
        { duration: 200, easing: "ease-out" }
    );
}

function setupReveal($label, {
    show,
    hide,
    enabled = () => true,
    reveal = () => unblur($label),
    $area = findArea($label),
}) {
    const originalTitle = $area.getAttribute("title");

    // Si la configuración pide ocultarlo.
    let active;
    // Si se está mostrando.
    let revealed;
    let revealedOnPress = false;
    let timer;

    function shouldHide() {
        return Boolean(config.enabled && enabled() &&
            !(config.visibleStatuses.length && config.visibleStatuses.includes(getStatus($label))));
    }

    function refresh() {
        cancel();
        active = shouldHide();
        setRevealed(!active);

        $area.toggleAttribute("data-mhs-area", active);
        $label.toggleAttribute("data-mhs-active", active);
        if (active) {
            // Los elementos ocultos también se pueden revelar con el teclado.
            $label.tabIndex = 0;
        } else {
            $label.removeAttribute("tabindex");
            $label.removeAttribute("aria-description");
            if (originalTitle === null) $area.removeAttribute("title");
            else $area.title = originalTitle;
        }
    }

    function check() {
        if (shouldHide() !== active) refresh();
    }

    function setRevealed(value) {
        revealed = value;
        if (revealed) show();
        else hide();

        $label.toggleAttribute("data-mhs-hidden", !revealed);
        if (active) {
            // Sin tooltip mientras está oculto: aparecería cuando ya se está por revelar.
            if (revealed) $area.title = "Click to hide";
            else $area.removeAttribute("title");
            $label.setAttribute("aria-description", revealed ? "Press Enter to hide" : "Press Enter to reveal");
        }
    }

    function revealByUser() {
        cancel();
        setRevealed(true);
        if (!reduceMotion.matches) reveal();
    }

    // La línea de progreso avanza y retrocede con transiciones, en content.css.
    function hold() {
        if (revealed) return;
        cancel();
        $label.style.setProperty("--mhs-hold", `${config.holdMs}ms`);
        $label.style.setProperty("--mhs-delay", `${HOLD_DELAY_MS}ms`);
        $label.setAttribute("data-mhs-holding", "");
        timer = setTimeout(() => {
            revealByUser();
            revealedOnPress = true;
        }, HOLD_DELAY_MS + config.holdMs);
    }

    function cancel() {
        clearTimeout(timer);
        $label.removeAttribute("data-mhs-holding");
    }

    // Con mouse alcanza con pasar por encima; en pantallas táctiles, mantener apretado.
    $area.addEventListener("pointerenter", hold);
    $area.addEventListener("pointerleave", cancel);

    $area.addEventListener("pointerdown", () => revealedOnPress = false);
    $area.addEventListener("click", event => {
        if (event.target.closest("a, button")) return;

        // Al soltar después de revelar no se vuelve a ocultar.
        if (active && revealed && !revealedOnPress) setRevealed(false);
    });

    $label.addEventListener("keydown", event => {
        if (!active || event.target !== $label || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        if (revealed) setRevealed(false);
        else revealByUser();
    });

    items.set($label, { refresh, check });
    refresh();
}
