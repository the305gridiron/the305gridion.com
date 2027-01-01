import { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import Logo from "@/assets/the-305-gridiron-logo.webp";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { CARD_HEIGHT, CARD_WIDTH, SIMULATOR_ADDRESS, makeShareCard } from "@/simulator/shareCard";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;
const FILE_NAME = `my-${YEAR}-dolphins-mock-draft.png`;
const MESSAGE = `My ${YEAR} Dolphins mock draft. Run yours: https://${SIMULATOR_ADDRESS}`;

// The finished draft as a picture, with the phone's own share menu where there is one.
export default function ShareCard({ players }) {
    const [card, setCard] = useState(null);
    const [error, setError] = useState("");

    // Made ahead of time: phones only open the share menu straight from a tap.
    useEffect(() => {
        let isCurrent = true;
        let url;
        makeShareCard(players, Logo)
            .then((blob) => {
                if (!isCurrent) return;
                url = URL.createObjectURL(blob);
                const file = new File([blob], FILE_NAME, { type: "image/png" });
                setCard({ url, file, canShare: navigator.canShare?.({ files: [file] }) ?? false });
            })
            .catch(() => isCurrent && setError("Your picture couldn't be made. Take a screenshot of your picks instead."));
        return () => {
            isCurrent = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [players]);

    const share = async () => {
        setError("");
        try {
            await navigator.share({ files: [card.file], text: MESSAGE });
        } catch (err) {
            // Closing the menu without sharing isn't a problem.
            if (err.name !== "AbortError") setError("Sharing didn't work. Download the picture instead.");
        }
    };

    const picks = players.map(({ name, position }) => `${name}, ${position}`).join("; ");
    return (
        <div className={styles.share}>
            {card ? (
                <img
                    src={card.url}
                    width={CARD_WIDTH}
                    height={CARD_HEIGHT}
                    alt={`My ${YEAR} Dolphins mock draft: ${picks}`}
                />
            ) : (
                <div className={styles.cardSpace}>{!error && "Making your card…"}</div>
            )}
            {card && (
                <div className={styles.shareActions}>
                    {card.canShare && (
                        <button type='button' className={adminStyles.primaryBtn} onClick={share}>
                            <Share2 size={18} aria-hidden='true' /> Share
                        </button>
                    )}
                    <a
                        className={card.canShare ? adminStyles.secondaryBtn : adminStyles.primaryBtn}
                        href={card.url}
                        download={FILE_NAME}
                    >
                        <Download size={18} aria-hidden='true' /> Download
                    </a>
                </div>
            )}
            {error && <p role='alert' className={adminStyles.error}>{error}</p>}
        </div>
    );
}
