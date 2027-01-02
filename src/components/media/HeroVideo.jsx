import { GlassEdge } from "@/components/ui";
import YoutubeEmbed from "./YoutubeEmbed";
import styles from "./HeroVideo.module.css";
import { displayTitle, episodeSummary, formatEpisodeDate } from "@/utils/episodes";

// The top of an episode's page: the video, with its whole description
// beside it on wide screens and below it on phones.
export default function HeroVideo({ video }) {
    return (
        <section className={styles.heroVideo}>
            <div className='container'>
                <div className={styles.videoWrapper}>
                    <GlassEdge />
                    <YoutubeEmbed
                        videoId={video.videoId}
                        thumbnail={video.thumbnail}
                        title={video.title}
                        thumbnailStyles={{ border: 0 }}
                        autoplay={video.isLive}
                        showPlayer
                    />
                </div>
                <div>
                    <h1 className={styles.title}>{displayTitle(video)}</h1>
                    {video.publishedAt && (
                        <p className={styles.date}>{formatEpisodeDate(video.publishedAt)}</p>
                    )}
                    <p className={styles.description}>{episodeSummary(video)}</p>
                </div>
            </div>
        </section>
    );
}
