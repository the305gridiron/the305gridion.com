import { Moon, Sun, Volume2, VolumeX } from "@/components/icons";
import { useTheme } from "@/hooks/useTheme";
import { playSound, setSound, useSound } from "@/sound/sound";
import styles from "./Header.module.css";

// Sound, and light or dark mode.
export default function Switches() {
    const { theme, toggleTheme } = useTheme();
    const { soundOn } = useSound();
    const isDark = theme === "dark";

    return (
        <div className={styles.switches} data-own-sound>
            <button
                type='button'
                className={styles.switch}
                onClick={() => setSound(!soundOn)}
                aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
            >
                {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            <button
                type='button'
                className={styles.switch}
                onClick={() => {
                    toggleTheme();
                    playSound("light");
                }}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
                {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
        </div>
    );
}
