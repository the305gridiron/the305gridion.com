// The saved copy of the episode list. Every running copy of the function reads
// the same one, so a refresh in the admin reaches all of them at once.
const KEY = "episodes";
export const MAX_AGE_SECONDS = 30 * 60;

export async function refreshEpisodes(store, fetchEpisodes) {
    const data = await fetchEpisodes();
    if (!data.videos.length) throw new Error("YouTube sent no episodes");
    await store.setJSON(KEY, { data, savedAt: Date.now() });
    return data;
}

// Asks YouTube only when the saved copy is old, and falls back to it if that fails.
export async function getEpisodes(store, fetchEpisodes) {
    const saved = await store.get(KEY, { type: "json" });
    if (saved && Date.now() - saved.savedAt < MAX_AGE_SECONDS * 1000) {
        return saved.data;
    }
    try {
        return await refreshEpisodes(store, fetchEpisodes);
    } catch (error) {
        if (!saved) throw error;
        // error.message only: the full axios error includes the API key.
        console.error("Using the saved episodes:", error.message);
        return saved.data;
    }
}
