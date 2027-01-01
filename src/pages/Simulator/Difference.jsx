import { spotsEarly } from "@/simulator/engine";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

// + in red went before our rank, - in green fell past it. Gray is right at our
// rank, or not ranked.
export function Difference({ player, overall }) {
    const early = spotsEarly(player, overall);
    if (early === null) {
        return <span className={styles.difference} title='Not ranked on our board'>NR</span>;
    }
    const spots = Math.abs(early);
    const meaning = early
        ? `${spots} ${spots === 1 ? "spot" : "spots"} ${early > 0 ? "earlier" : "later"} than our No. ${player.rank}`
        : `Right at our No. ${player.rank}`;
    const color = early > 0 ? styles.early : early < 0 ? styles.late : "";
    return (
        <span className={`${styles.difference} ${color}`} title={meaning}>
            <span aria-hidden='true'>{early > 0 ? `+${spots}` : early < 0 ? `\u2212${spots}` : "0"}</span>
            <span className={adminStyles.srOnly}>{meaning}</span>
        </span>
    );
}
