// Sets off an icon's little spring, from any button, link or field that has one.
// Based on Josh Comeau's "boop": https://www.joshwcomeau.com/react/boop/
const HOLD = 160;
const timers = new WeakMap();

const hostOf = (target) =>
    target.closest?.("a, button, summary") ??
    // A field's arrow sits beside it rather than inside it.
    target.closest?.("select, input[role='combobox']")?.parentElement;

const boop = (host) => {
    const svg = host.querySelector("[data-icon], .lucide, .MuiSvgIcon-root");
    if (!svg) return;
    svg.dataset.boop = "";
    clearTimeout(timers.get(svg));
    timers.set(svg, setTimeout(() => delete svg.dataset.boop, HOLD));
};

export const startBoops = () => {
    document.addEventListener("pointerover", (event) => {
        const host = hostOf(event.target);
        if (host && event.pointerType === "mouse" && !host.contains(event.relatedTarget)) boop(host);
    });
    document.addEventListener("pointerdown", (event) => {
        const host = hostOf(event.target);
        if (host && event.pointerType !== "mouse") boop(host);
    });
    document.addEventListener("focusin", (event) => {
        const host = hostOf(event.target);
        if (host && event.target.matches(":focus-visible")) boop(host);
    });
};
