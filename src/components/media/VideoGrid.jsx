import { Link } from "react-router-dom";
import { displayTitle, episodePath, episodeSummary } from "@/utils/episodes";
import YoutubeEmbed from "./YoutubeEmbed";
import styles from "./VideoGrid.module.css";

export default function VideoGrid({ videos }) {
    return (
        <div className={styles.videoGrid}>
            {videos.map((video) => (
                <div className={styles.videoCard} key={video.videoId}>
                    <YoutubeEmbed
                        videoId={video.videoId}
                        title={video.title}
                        thumbnail={video.thumbnail}
                    />
                    <h3 className={styles.videoTitle}>
                        <Link to={episodePath(video)}>
                            {displayTitle(video)}
                        </Link>
                    </h3>
                    <p className={styles.videoDescription}>
                        {episodeSummary(video)}
                    </p>
                </div>
            ))}
        </div>
    );
}
