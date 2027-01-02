import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { refreshEpisodes } from "@/admin/episodesAdmin";
import { videoUses } from "@/admin/gameTasks";
import { EPISODES_QUERY_KEY, useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { useScheduleQuery } from "@/hooks/useScheduleQuery";
import { displayTitle, listEpisodes } from "@/utils/episodes";
import styles from "./FrontOffice.module.css";

const SHOWN = 5;

const formatDay = (iso) =>
    new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "America/New_York",
    });

const describeRefresh = (isLive, added) => {
    if (!isLive) {
        return "The list is up to date, but visitors may see the old one for up to half an hour.";
    }
    return added > 0
        ? `Done. ${added} new ${added === 1 ? "video is" : "videos are"} on the site.`
        : "Done. The site matches your playlist.";
};

// The homepage's videos come from the YouTube playlist. Refreshing reads it
// again, for when a show was added to it late.
export default function VideosAdmin() {
    const queryClient = useQueryClient();
    const { data, isError } = useEpisodesQuery();
    const { data: schedule } = useScheduleQuery();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const episodes = data ? listEpisodes(data) : [];
    const uses = videoUses(schedule ?? []);

    const refresh = async () => {
        setBusy(true);
        setMessage("");
        setError("");
        try {
            const { episodes: fresh, isLive } = await refreshEpisodes();
            const added = data ? listEpisodes(fresh).length - episodes.length : 0;
            queryClient.setQueryData(EPISODES_QUERY_KEY, fresh);
            setMessage(describeRefresh(isLive, added));
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return (
        <div className={styles.page}>
            <div>
                <h2 className={styles.pageTitle}>Homepage videos</h2>
                <p className={styles.soft}>
                    New shows appear within about an hour of being added to your YouTube
                    playlist. Refresh to show them now.
                </p>
            </div>

            <div className={styles.rows}>
                <div className={styles.row}>
                    <div className={styles.rowText} aria-live='polite'>
                        <h3 className={styles.cardTitle}>
                            {data
                                ? `${episodes.length} videos on the site`
                                : isError
                                  ? "The video list didn't load"
                                  : "Loading…"}
                        </h3>
                        {message && <p className={styles.soft}>{message}</p>}
                        {error && <p role='alert' className={styles.error}>Nothing changed. {error}</p>}
                    </div>
                    <button type='button' className={styles.primaryBtn} onClick={refresh} disabled={busy}>
                        {busy ? "Refreshing…" : "Refresh video list"}
                    </button>
                </div>
            </div>

            {episodes.length > 0 && (
                <section>
                    <h3 className={styles.sectionTitle}>Newest on the homepage</h3>
                    <ul className={styles.rows}>
                        {episodes.slice(0, SHOWN).map((episode) => (
                            <li key={episode.videoId} className={styles.videoRow}>
                                <span className={styles.soft}>
                                    {episode === data.liveStream ? "Live" : formatDay(episode.publishedAt)}
                                </span>
                                <span>{displayTitle(episode)}</span>
                                <span className={styles.soft}>{uses.get(episode.videoId)}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <div className={styles.later}>
                <h3 className={styles.cardTitle}>Upload and schedule</h3>
                <p className={styles.soft}>Coming later. This is where it will go.</p>
            </div>
        </div>
    );
}
