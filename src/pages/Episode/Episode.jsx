import { Link, useLocation } from "react-router-dom";
import { ClipLoader } from "react-spinners";
import { PageTitle } from "@/components/layout";
import { HeroVideo, VideoGrid } from "@/components/media";
import { useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { useScrollTopOnNavigate } from "@/hooks/useScrollTopOnNavigate";
import {
    episodeTitle,
    getEpisodeView,
    videoIdFromPath,
} from "@/utils/episodes";
import { getInitialView } from "@/utils/initialView";
import styles from "./Episode.module.css";

export default function Episode() {
    const location = useLocation();
    const videoId = videoIdFromPath(location.pathname);
    const { data, isError } = useEpisodesQuery();

    const view =
        (data && getEpisodeView(data, videoId)) ||
        getInitialView(location);

    useScrollTopOnNavigate(videoId);

    if (!view) {
        return data || isError ? (
            <div className='no-results'>
                <PageTitle title='Episode not found - The 305 Gridiron' />
                <h1>Episode not found</h1>
                <Link to='/'>See all episodes</Link>
            </div>
        ) : (
            <div className='loading'>
                <ClipLoader color='#007bff' size={50} />
            </div>
        );
    }

    return (
        <>
            <PageTitle title={episodeTitle(view.episode)} />
            <HeroVideo
                key={view.episode.videoId}
                video={view.episode}
                titleAs='h1'
                showDate
                showPlayer
            />
            <main className={`container ${styles.more}`}>
                <div className={styles.moreHeader}>
                    <h2>More Episodes</h2>
                    <Link to='/'>See all episodes</Link>
                </div>
                <VideoGrid videos={view.more} />
            </main>
        </>
    );
}
