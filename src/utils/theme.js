// Light and dark mode. The choice lives on <html data-theme>, which the styles
// read. index.html sets it before the first paint with the same rules as here,
// so keep the storage key and the order of preference in step.
export const THEME_KEY = "theme";

const isTheme = (value) => value === "light" || value === "dark";

// A saved choice wins. Otherwise follow the visitor's device.
export const resolveTheme = (saved, prefersDark) => {
    if (isTheme(saved)) return saved;
    return prefersDark ? "dark" : "light";
};

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

// Storage can be blocked, such as in some private windows.
const readSaved = () => {
    try {
        return localStorage.getItem(THEME_KEY);
    } catch {
        return null;
    }
};

export const getTheme = () => document.documentElement.dataset.theme ?? "light";

const listeners = new Set();

const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    listeners.forEach((listener) => listener());
};

export const saveTheme = (theme) => {
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch {
        // The choice still holds until the page is reloaded.
    }
    applyTheme(theme);
};

// Follows the device while nothing is saved, and other open tabs.
export const subscribeToTheme = (listener) => {
    const sync = () => applyTheme(resolveTheme(readSaved(), darkQuery().matches));
    const syncFromDevice = () => {
        if (!isTheme(readSaved())) sync();
    };
    const syncFromTab = (event) => {
        if (event.key === THEME_KEY) sync();
    };
    const query = darkQuery();

    listeners.add(listener);
    query.addEventListener("change", syncFromDevice);
    window.addEventListener("storage", syncFromTab);

    return () => {
        listeners.delete(listener);
        query.removeEventListener("change", syncFromDevice);
        window.removeEventListener("storage", syncFromTab);
    };
};
