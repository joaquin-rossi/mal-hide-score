// En /stats, las celdas <td> son los nombres de las filas del gráfico, no puntajes.
const LABELS = ".score-label:not(td)";

// Etiqueta -> función que la vuelve a ocultar con el cutoff actual.
const hiders = new WeakMap();

let cutoff;

chrome.storage.sync.get(["cutoff", "hideRanking"], (config) => {
    cutoff = config.cutoff;
    setHideRanking(config.hideRanking);
    run();

    // Las etiquetas van llegando mientras carga la página.
    new MutationObserver(run)
        .observe(document.documentElement, { childList: true, subtree: true });
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;

    if (changes.hideRanking) setHideRanking(changes.hideRanking.newValue);
    if (changes.cutoff) {
        cutoff = changes.cutoff.newValue;
        document.querySelectorAll(LABELS).forEach($label => hiders.get($label)?.());
    }
});

function setHideRanking(hideRanking) {
    document.documentElement.toggleAttribute("data-mhs-show-ranking", !hideRanking);
}

function run() {
    document.querySelectorAll(LABELS).forEach($label => {
        if (hiders.has($label)) return;

        // En los listados, la etiqueta también tiene un ícono: solo se cambia el texto.
        const $text = [...$label.childNodes]
            .find($node => $node.nodeType === Node.TEXT_NODE && $node.data.trim());
        if (!$text) return; // sin cargar

        if (isNaN(Number($text.data))) { // "N/A"
            $label.setAttribute("data-mhs-ready", "");
            return;
        }

        const hide = setupReveal($label, $text);
        hiders.set($label, hide);
        hide();
        $label.setAttribute("data-mhs-ready", "");
    });
}

function setupReveal($label, $text) {
    const HOLD_MS = 2000;
    const scoreText = $text.data;
    const score = Number(scoreText);

    $label.parentElement.removeAttribute("title");

    let revealed = false;

    let timer;
    let $overlay;
    let start;
    let raf;

    function hide() {
        $text.data = cutoff == null ? "-" :
            score < cutoff ? `< ${cutoff}` : `≥ ${cutoff}`;
        revealed = false;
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
            $text.data = scoreText;
            revealed = true;
            cleanup();
        }, HOLD_MS);
    });
    $label.addEventListener("mouseleave", () => cleanup());

    $label.addEventListener("click", () => {
        if (!revealed) return;
        hide();
    });

    return hide;
}
