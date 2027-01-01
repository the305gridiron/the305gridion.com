import styles from "./PendingPick.module.css";

// A pick Miami holds but hasn't made yet.
export default function PendingPick({ round, round_pick, overall_pick, from }) {
    const number = [
        round_pick && `Pick ${round_pick}`,
        overall_pick && `No. ${overall_pick} overall`,
    ].filter(Boolean);

    return (
        <div className={styles.pendingPick}>
            <h3 className={styles.round}>Round {round}</h3>
            <div>
                <p className={styles.number}>
                    {number.length > 0 ? number.join(", ") : "Pick number to come"}
                </p>
                <p className={styles.from}>{from ? `From the ${from}` : "Miami's own pick"}</p>
            </div>
        </div>
    );
}
