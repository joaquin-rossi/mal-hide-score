const $cutoffEnable = document.getElementById("cutoff-enable");
const $cutoffNumber = document.getElementById("cutoff-number");
const $cutoffDec = document.getElementById("cutoff-dec");
const $cutoffInc = document.getElementById("cutoff-inc");

chrome.storage.sync.get(["cutoff"], config => {
    $cutoffNumber.value = config.cutoff ?? 0;
    $cutoffEnable.checked = config.cutoff != null;
    toggleCutoffNumber();
});

function setVisibility($element, visibility) {
    $element.style.visibility = visibility ? "visible" : "hidden";
}

function toggleCutoffNumber() {
    const enabled = $cutoffEnable.checked;

    $cutoffNumber.disabled = !enabled;
    setVisibility($cutoffNumber, enabled);
    $cutoffDec.disabled = !enabled;
    setVisibility($cutoffDec, enabled);
    $cutoffInc.disabled = !enabled;
    setVisibility($cutoffInc, enabled);
}

$cutoffEnable.addEventListener("click", () => {
    if ($cutoffEnable.checked) {
        $cutoffNumber.value = 7;
    } else {
        $cutoffNumber.value = "";
    }
    toggleCutoffNumber();
    $cutoffNumber.dispatchEvent(new Event("input"));
});

$cutoffNumber.addEventListener("input", () => {
    let cutoff = $cutoffNumber.valueAsNumber;
    if (isNaN(cutoff)) cutoff = null;

    chrome.storage.sync.set({ cutoff });
});

clickWithRepeat($cutoffDec, () => {
    $cutoffNumber.value = Math.max(
        $cutoffNumber.min,
        (parseFloat($cutoffNumber.value) - parseFloat($cutoffNumber.step)).toFixed(1)
    );
    $cutoffNumber.dispatchEvent(new Event("input"));
});

clickWithRepeat($cutoffInc, () => {
    $cutoffNumber.value = Math.min(
        $cutoffNumber.max,
        (parseFloat($cutoffNumber.value) + parseFloat($cutoffNumber.step)).toFixed(1)
    );
    $cutoffNumber.dispatchEvent(new Event("input"));
});

function clickWithRepeat(btn, fn, delay = 400, rate = 150) {
    let timeout, interval;

    function start() {
        fn();
        timeout = setTimeout(() => {
            interval = setInterval(fn, rate);
        }, delay);
    }

    function stop() {
        clearTimeout(timeout);
        clearInterval(interval);
    }

    btn.addEventListener("mousedown", start);
    btn.addEventListener("touchstart", start, { passive: true });

    document.addEventListener("mouseup", stop);
    document.addEventListener("touchend", stop);
    document.addEventListener("mouseleave", stop);
}

