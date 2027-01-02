// Sound effects, off until a visitor turns them on. The choice is kept in this browser.
// The player and its files aren't downloaded before that.
import { useSyncExternalStore } from "react";

const SOUND_KEY = "sound";
const listeners = new Set();
let ctx = null;
let player = null;
let wantsEverything = false;

const readSaved = () => {
    try {
        return localStorage.getItem(SOUND_KEY);
    } catch {
        return null;
    }
};
let choice = readSaved();

export const isSoundOn = () => choice === "on";

// Browsers only allow sound after a click, tap or key press, and iPhones want this
// called during it, not after a download.
const wake = () => {
    if (ctx && ctx.state !== "running") ctx.resume();
};

const withPlayer = (use) => {
    ctx ??= new AudioContext({ latencyHint: "interactive" });
    player ??= import("./player").then(
        ({ createPlayer }) => createPlayer(ctx),
        (error) => {
            player = null;
            throw error;
        },
    );
    // A sound that can't load or play is never worth an error.
    return player.then(use).catch(() => {});
};
const warm = () => withPlayer(({ warm }) => warm(wantsEverything));

// name: clock, draft, done, accept, reject, force, tick, select, undo, years, light or
// sound. near is 0 to 1 for tick, jump is the years moved, and on is false when select
// takes something back.
export const playSound = (name, options) => {
    // Before a visitor's first click, browsers hold sounds back and then play them late.
    if (!isSoundOn() || navigator.userActivation?.hasBeenActive === false) return;
    wake();
    withPlayer(({ play }) => isSoundOn() && play(name, options));
};

// For the draft tools, which use every sound.
export const warmSounds = () => {
    wantsEverything = true;
    if (isSoundOn()) warm();
};

const choose = (next) => {
    choice = next;
    listeners.forEach((listener) => listener());
};

export const setSound = (on) => {
    try {
        localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    } catch {
        // The choice still holds until the page is reloaded.
    }
    choose(on ? "on" : "off");
    if (on) {
        warm();
        playSound("sound");
    } else if (player) {
        withPlayer(({ hush }) => hush());
    }
};

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const useSound = () => {
    const saved = useSyncExternalStore(subscribe, () => choice);
    return { soundOn: saved === "on", hasChosen: saved !== null };
};

const isAdminPage = () => window.location.pathname.startsWith("/admin");

// The everyday tap, for anything with an icon or an on and off state, and for menus.
// Mark a control data-own-sound when it plays its own.
export const startClickSounds = () => {
    if (isSoundOn()) warm();
    document.addEventListener("click", wake, { capture: true });
    document.addEventListener("keydown", wake);

    document.addEventListener(
        "click",
        ({ target }) => {
            const control = target.closest?.("a, button, summary");
            if (!control || isAdminPage() || control.closest("[data-own-sound]")) return;
            const was = control.getAttribute("aria-pressed") ?? control.getAttribute("aria-expanded");
            if (was === null && !control.querySelector("svg[data-icon]")) return;
            playSound("select", { on: was !== "true" });
        },
        // Before the click changes the button, so its state is the old one.
        { capture: true },
    );
    document.addEventListener("change", ({ target }) => {
        if (target.matches?.("select") && !isAdminPage() && !target.closest("[data-own-sound]")) playSound("select");
    });
    window.addEventListener("storage", (event) => {
        if (event.key === SOUND_KEY) choose(event.newValue);
    });
};
