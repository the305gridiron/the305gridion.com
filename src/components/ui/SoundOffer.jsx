import { Volume2 } from "@/components/icons";
import { setSound, useSound } from "@/sound/sound";
import styles from "./SoundOffer.module.css";

// Asks once, in the draft tools, whether to turn sound on. Either answer puts it away
// for good; after that, the speaker button beside the light and dark switch does it.
export default function SoundOffer({ children, className = "" }) {
    const { hasChosen } = useSound();
    if (hasChosen) return null;

    return (
        <div className={`${styles.offer} ${className}`} role='group' aria-label='Sound' data-own-sound>
            <p>{children}</p>
            <button type='button' className={styles.yes} onClick={() => setSound(true)}>
                <Volume2 size={18} /> Turn sound on
            </button>
            <button type='button' className={styles.no} onClick={() => setSound(false)}>
                No thanks
            </button>
        </div>
    );
}
