chrome.storage.sync.get(["cutoff"], (config) => {
    if (!run(config)) {
        const obs = new MutationObserver(() => {
            if (run(config)) {
                obs.disconnect();
            }
        });
        obs.observe(document.documentElement, { childList: true, subtree: true });
    }
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.cutoff) {
        const config = {
            cutoff: changes.cutoff.newValue,
        };
        run(config);
    }
});

let score;

function run({cutoff}) {
    const $labels = document.querySelectorAll(".score-label");
    if ($labels.length == 0) return false;

    if (!score) {
        const labelScore = Number($labels[0].textContent);
        if (isNaN(labelScore)) return false;
        score = labelScore;
    }

    const labelHidden = cutoff == null ? "-" :
        score < cutoff ? `< ${cutoff}` : `≥ ${cutoff}`;

    $labels.forEach($label => {
        $label.innerText = labelHidden;
        $label.setAttribute("label-hidden", labelHidden);
        setupReveal($label);
    });

    return true;
}

function setupReveal($label) {
    const HOLD_MS = 2000;

    $label.parentElement.removeAttribute("title");

    let revealed = false;

    let timer;
    let $overlay;
    let start;
    let raf;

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
    }

    $label.addEventListener("mouseenter", () => {
        if (revealed) return;
        create();
        timer = setTimeout(() => {
            $label.textContent = score;
            revealed = true;
            cleanup();
        }, HOLD_MS);
    });
    $label.addEventListener("mouseleave", () => cleanup());

    $label.addEventListener("click", () => {
        if (!revealed) return;
        $label.textContent = $label.getAttribute("label-hidden",);
        revealed = false;
    });
}
