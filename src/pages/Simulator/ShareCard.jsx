import { useEffect, useState } from "react";
import { Download, ExternalLink, Share2 } from "@/components/icons";
import Logo from "@/assets/the-305-gridiron-logo.webp";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { gradeText } from "@/simulator/engine";
import { CARD_WIDTH, SIMULATOR_ADDRESS, makeShareCard } from "@/simulator/shareCard";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;
const FILE_NAME = `my-${YEAR}-dolphins-mock-draft.png`;
const FACEBOOK_PAGE = "https://www.facebook.com/the305gridiron";
const message = (grade) =>
    `I got ${/^[AF]/.test(grade) ? "an" : "a"} ${gradeText(grade)} on my ${YEAR} Dolphins mock draft. Run yours: https://${SIMULATOR_ADDRESS}`;

// The finished draft as a picture, with the phone's own share menu where there is one.
export default function ShareCard({ drafted, trades, grade }) {
    const [card, setCard] = useState(null);
    const [error, setError] = useState("");

    // Made ahead of time: phones only open the share menu straight from a tap.
    useEffect(() => {
        let isCurrent = true;
        let url;
        makeShareCard(drafted, trades, gradeText(grade), Logo)
            .then(({ blob, height }) => {
                if (!isCurrent) return;
                url = URL.createObjectURL(blob);
                const file = new File([blob], FILE_NAME, { type: "image/png" });
                setCard({ url, file, height, canShare: navigator.canShare?.({ files: [file] }) ?? false });
            })
            .catch(() => isCurrent && setError("Your picture couldn't be made. Take a screenshot of your picks instead."));
        return () => {
            isCurrent = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [drafted, trades, grade]);

    const share = async () => {
        setError("");
        try {
            await navigator.share({ files: [card.file], text: message(grade) });
        } catch (err) {
            // Closing the menu without sharing isn't a problem.
            if (err.name !== "AbortError") setError("Sharing didn't work. Download the picture instead.");
        }
    };

    const picks = drafted.map(({ player: { name, position } }) => `${name}, ${position}`).join("; ");
    return (
        <div className={styles.share}>
            {card ? (
                <img
                    src={card.url}
                    width={CARD_WIDTH}
                    height={card.height}
                    alt={`My ${YEAR} Dolphins mock draft, graded ${gradeText(grade)}: ${picks}`}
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
                    <a
                        className={`${adminStyles.secondaryBtn} ${styles.facebook}`}
                        href={FACEBOOK_PAGE}
                        target='_blank'
                        rel='noreferrer'
                        aria-describedby='facebook-steps'
                    >
                        Post it on our Facebook page <ExternalLink size={16} aria-label='(opens in a new tab)' />
                    </a>
                    <p id='facebook-steps'>
                        Download your card first, then add it in the comments on our pinned post.
                    </p>
                </div>
            )}
            {error && <p role='alert' className={adminStyles.error}>{error}</p>}
        </div>
    );
}
