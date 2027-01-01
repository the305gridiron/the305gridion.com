import { useEffect, useState } from "react";

const read = (key) => {
    try {
        return JSON.parse(sessionStorage.getItem(key));
    } catch {
        return null;
    }
};

// Work in progress on a longer form. It survives switching tabs and reloading,
// until it's saved or thrown away. Returns [draft or null, setDraft].
export function useUnsaved(key) {
    const storageKey = `admin:unsaved:${key}`;
    const [draft, setDraft] = useState(() => read(storageKey));

    useEffect(() => {
        try {
            if (draft) sessionStorage.setItem(storageKey, JSON.stringify(draft));
            else sessionStorage.removeItem(storageKey);
        } catch {
            // A full or blocked store only costs the safety net.
        }
    }, [draft, storageKey]);

    return [draft, setDraft];
}
