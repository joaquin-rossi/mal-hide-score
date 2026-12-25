const DEFAULT_CUTOFF = 7;

// chrome.storage.sync admite 120 escrituras por minuto.
const SAVE_DELAY_MS = 500;

const $cutoffEnable = document.getElementById("cutoff-enable");
const $cutoffNumber = document.getElementById("cutoff-number");
const $cutoffDec = document.getElementById("cutoff-dec");
const $cutoffInc = document.getElementById("cutoff-inc");
const $hideRanking = document.getElementById("hide-ranking");

const MIN = Number($cutoffNumber.min);
const MAX = Number($cutoffNumber.max);
const STEP = Number($cutoffNumber.step);

// Último valor válido.
let cutoff = DEFAULT_CUTOFF;
let saveTimer = null;

chrome.storage.sync.get(["cutoff", "hideRanking"], config => {
    $cutoffEnable.checked = config.cutoff != null;
    $hideRanking.checked = Boolean(config.hideRanking);
    cutoff = clamp(config.cutoff ?? DEFAULT_CUTOFF);
    $cutoffNumber.value = cutoff;
    toggleCutoffNumber();
});

function clamp(value) {
    return Math.min(MAX, Math.max(MIN, value));
}

function setVisibility($element, visibility) {
    $element.style.visibility = visibility ? "visible" : "hidden";
}

function toggleCutoffNumber() {
    const enabled = $cutoffEnable.checked;

    [$cutoffNumber, $cutoffDec, $cutoffInc].forEach($element => {
        $element.disabled = !enabled;
        setVisibility($element, enabled);
    });
}

function save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    chrome.storage.sync.set({ cutoff: $cutoffEnable.checked ? cutoff : null });
}

function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, SAVE_DELAY_MS);
}

// Si el popup se cierra con un cambio pendiente, se guarda antes.
window.addEventListener("pagehide", () => {
    if (saveTimer !== null) save();
});

$cutoffEnable.addEventListener("change", () => {
    cutoff = DEFAULT_CUTOFF;
    $cutoffNumber.value = cutoff;
    toggleCutoffNumber();
    scheduleSave();
});

$hideRanking.addEventListener("change", () => {
    chrome.storage.sync.set({ hideRanking: $hideRanking.checked });
});

// Mientras se escribe, se ignoran los valores vacíos o fuera de rango.
$cutoffNumber.addEventListener("input", () => {
    const value = $cutoffNumber.valueAsNumber;
    if (isNaN(value) || value !== clamp(value)) return;

    cutoff = value;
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
