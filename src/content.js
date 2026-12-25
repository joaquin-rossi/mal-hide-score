// Elemento -> función que lo oculta o muestra según la configuración actual.
const items = new Map();

let cutoff;
let hideRanking;

chrome.storage.sync.get(["cutoff", "hideRanking"], (config) => {
    cutoff = config.cutoff;
    hideRanking = config.hideRanking;
    run();

    // Los elementos van llegando mientras carga la página.
    new MutationObserver(run)
        .observe(document.documentElement, { childList: true, subtree: true });
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;

    if (changes.cutoff) cutoff = changes.cutoff.newValue;
    if (changes.hideRanking) hideRanking = changes.hideRanking.newValue;
    items.forEach(refresh => refresh());
});

function run() {
    // En /stats, las celdas <td> son los nombres de las filas del gráfico, no puntajes.
    setupTexts(".score-label:not(td)", setupScore);
    setupTexts(".numbers.ranked strong", setupRanking);
    setupTexts('.js-statistics-info[data-id="info2"]', setupSidebarRanking);

    document.querySelectorAll("td.score-label").forEach($cell => {
        const $table = $cell.closest("table");
        if (!items.has($table)) setupChart($table);
    });
}

function setupTexts(selector, setup) {
    document.querySelectorAll(`${selector}:not([data-mhs-ready])`).forEach($element => {
        // Puede haber también un ícono u otros elementos: solo se cambia el texto.
        const $text = [...$element.childNodes]
            .find($node => $node.nodeType === Node.TEXT_NODE && $node.data.trim());
        if (!$text) return; // sin cargar

        setup($element, $text);
        $element.setAttribute("data-mhs-ready", "");
    });
}

function setupScore($label, $text) {
    const original = $text.data;
    const score = Number(original);
    if (isNaN(score)) return; // "N/A"

    setupReveal($label, {
        show: () => $text.data = original,
        hide: () => $text.data = cutoff == null ? "-" :
            score < cutoff ? `< ${cutoff}` : `≥ ${cutoff}`,
    });
}

function setupRanking($ranking, $text) {
    const original = $text.data;

    setupReveal($ranking, {
        show: () => $text.data = original,
        hide: () => $text.data = "-",
        enabled: () => hideRanking,
    });
}

// En la barra lateral el número está suelto junto a otros elementos.
function setupSidebarRanking($info, $text) {
    const $ranking = document.createElement("span");
    $text.replaceWith(" ", $ranking);
    $text.data = $text.data.trim();
    $ranking.append($text);
    setupRanking($ranking, $text);
}

function setupChart($table) {
    setupReveal($table, {
        show: () => $table.setAttribute("data-mhs-revealed", ""),
        hide: () => $table.removeAttribute("data-mhs-revealed"),
    });
}

function setupReveal($label, { show, hide, enabled = () => true }) {
    const HOLD_MS = 2000;

    $label.parentElement.removeAttribute("title");

    let revealed = false;

    let timer;
    let $overlay;
    let start;
    let raf;

    function refresh() {
        revealed = !enabled();
        if (revealed) show();
        else hide();
    }

    function create() {
        const pos = getComputedStyle($label).position;
        if (pos === "static") $label.style.position = "relative";
        $label.style.overflow = "hidden";

        $overlay = document.createElement("div");
        Object.assign($overlay.style, {
            position: "absolute",
            left: "0",
            top: "0",
            height: "100%",
            width: "0%",
            background: "rgba(255,255,255,0.25)",
            pointerEvents: "none"
        });
        $label.appendChild($overlay);

        start = performance.now();
        raf = requestAnimationFrame(tick);
    }

    function tick(now) {
        const p = Math.min(1, (now - start) / HOLD_MS);

        $overlay.style.width = (p * 100) + "%";

        const jx = Math.sin(now * 0.02) * 1.5;
        const jy = Math.cos(now * 0.03) * 1.5;
        $label.style.transform = `translate(${jx}px, ${jy}px)`;

        raf = requestAnimationFrame(tick);
    }

    function cleanup() {
        clearTimeout(timer);
        cancelAnimationFrame(raf);

        if ($overlay) $overlay.remove();
        $overlay = null;

        $label.style.position = "";
        $label.style.overflow = "";
        $label.style.transform = "";
    }

    $label.addEventListener("mouseenter", () => {
        if (revealed) return;
        create();
        timer = setTimeout(() => {
            show();
            revealed = true;
            cleanup();
        }, HOLD_MS);
    });
    $label.addEventListener("mouseleave", () => cleanup());

    $label.addEventListener("click", () => {
        if (revealed) refresh();
    });

    items.set($label, refresh);
    refresh();
}
