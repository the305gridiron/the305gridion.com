import { ArrowRight, ClipboardPen, Rewind } from "lucide-react";
import { Link } from "react-router-dom";
import { GlassEdge } from "@/components/ui";
import YoutubeEmbed from "./YoutubeEmbed";
import { HOME_TOOLS, episodePath } from "@/utils/episodes";
import styles from "./HeroBento.module.css";

const ICONS = { "/simulator": ClipboardPen, "/time-machine": Rewind };

// The homepage's first screen: the latest video, and a card for each draft tool
// that together are as tall as it is.
export default function HeroBento({ video }) {
    return (
        <section className={styles.hero}>
            <div className={`container ${styles.bento}`}>
                <article className={`${styles.card} ${styles.video}`}>
                    <GlassEdge />
                    <YoutubeEmbed
                        videoId={video.videoId}
                        thumbnail={video.thumbnail}
                        title={video.title}
                        thumbnailStyles={{ border: 0 }}
                        autoplay={video.isLive}
                    />
                    <div className={styles.videoBody}>
                        <h2 className={styles.videoTitle}>
                            <Link to={episodePath(video)}>{video.title.replace("|", "\u2022")}</Link>
                        </h2>
                    </div>
                </article>
                {HOME_TOOLS.map(({ path, name, text }) => {
                    const Icon = ICONS[path];
                    return (
                        <Link key={path} to={path} className={`${styles.card} ${styles.tool}`}>
                            <Icon className={styles.backdrop} aria-hidden='true' />
                            <span className={styles.icon}>
                                <Icon size={24} aria-hidden='true' />
                            </span>
                            <h2 className={styles.toolName}>
                                {name} <ArrowRight aria-hidden='true' />
                            </h2>
                            <p>{text}</p>
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}
