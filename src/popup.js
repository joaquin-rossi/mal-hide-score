const DEFAULT_CUTOFF = 7;

// chrome.storage.sync admite 120 escrituras por minuto.
const SAVE_DELAY_MS = 500;

const $enabled = document.getElementById("enabled");
const $settings = document.getElementById("settings");
const $cutoffEnable = document.getElementById("cutoff-enable");
const $cutoffRow = document.getElementById("cutoff-row");
const $cutoffExample = document.getElementById("cutoff-example");
const $cutoffNumber = document.getElementById("cutoff-number");
const $cutoffDec = document.getElementById("cutoff-dec");
const $cutoffInc = document.getElementById("cutoff-inc");
const $hideRanking = document.getElementById("hide-ranking");
const $holds = [...document.getElementsByName("hold")];
const $statuses = [...document.getElementsByName("status")];

const MIN = Number($cutoffNumber.min);
const MAX = Number($cutoffNumber.max);
const STEP = Number($cutoffNumber.step);

// Último valor válido.
let cutoff = DEFAULT_CUTOFF;
let saveTimer = null;

chrome.storage.sync.get({
    enabled: true,
    cutoff: null,
    lastCutoff: DEFAULT_CUTOFF,
    hideRanking: true,
    holdMs: 2000,
    visibleStatuses: [2, 3, 4], // completed, on hold, dropped
}, config => {
    $enabled.checked = config.enabled;
    $cutoffEnable.checked = config.cutoff != null;
    $hideRanking.checked = config.hideRanking;
    $holds.forEach($hold => $hold.checked = Number($hold.value) === config.holdMs);
    $statuses.forEach($status => $status.checked = config.visibleStatuses.includes(Number($status.value)));

    // `lastCutoff` recuerda el valor mientras la comparación está desactivada.
    cutoff = clamp(config.cutoff ?? config.lastCutoff);
    $cutoffNumber.value = cutoff;
    render();

    // Hasta acá, un cambio del usuario se hubiera perdido.
    document.body.inert = false;
});

function clamp(value) {
    return Math.min(MAX, Math.max(MIN, value));
}

function render() {
    $settings.disabled = !$enabled.checked;
    $cutoffRow.hidden = !$cutoffEnable.checked;
    $cutoffExample.textContent = `Shows < ${cutoff} or ≥ ${cutoff}`;
}

function save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    chrome.storage.sync.set({
        cutoff: $cutoffEnable.checked ? cutoff : null,
        lastCutoff: cutoff,
    });
}

function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, SAVE_DELAY_MS);
}

// Si el popup se cierra con un cambio pendiente, se guarda antes.
window.addEventListener("pagehide", () => {
    if (saveTimer !== null) save();
});

$enabled.addEventListener("change", () => {
    render();
    chrome.storage.sync.set({ enabled: $enabled.checked });
});

$cutoffEnable.addEventListener("change", () => {
    render();
    scheduleSave();
});

$hideRanking.addEventListener("change", () => {
    chrome.storage.sync.set({ hideRanking: $hideRanking.checked });
});

$holds.forEach($hold => $hold.addEventListener("change", () => {
    chrome.storage.sync.set({ holdMs: Number($hold.value) });
}));

$statuses.forEach($status => $status.addEventListener("change", () => {
    const visibleStatuses = $statuses
        .filter($status => $status.checked)
        .map($status => Number($status.value));
    chrome.storage.sync.set({ visibleStatuses });
}));

// Mientras se escribe, se ignoran los valores vacíos o fuera de rango.
$cutoffNumber.addEventListener("input", () => {
    const value = $cutoffNumber.valueAsNumber;
    if (isNaN(value) || value !== clamp(value)) return;

    cutoff = value;
    render();
    scheduleSave();
});

// Al salir del campo, se corrige lo que haya quedado escrito.
$cutoffNumber.addEventListener("change", () => {
    const value = $cutoffNumber.valueAsNumber;
    setCutoff(isNaN(value) ? cutoff : value);
});

function setCutoff(value) {
    value = clamp(value);
    $cutoffNumber.value = value;
    if (value === cutoff) return;

    cutoff = value;
    render();
    scheduleSave();
}

clickWithRepeat($cutoffDec, () => setCutoff(Number((cutoff - STEP).toFixed(1))));
clickWithRepeat($cutoffInc, () => setCutoff(Number((cutoff + STEP).toFixed(1))));

function clickWithRepeat($button, fn, delay = 400, rate = 150) {
    let timeout, interval;

    function stop() {
        clearTimeout(timeout);
        clearInterval(interval);
    }

    // Mouse y táctil.
    $button.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        stop();
        fn();
        timeout = setTimeout(() => {
            interval = setInterval(fn, rate);
        }, delay);
    });

    // Teclado: detail es 0 cuando el click no viene de un puntero.
    $button.addEventListener("click", event => {
        if (event.detail === 0) fn();
    });

    document.addEventListener("pointerup", stop);
    document.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
}
