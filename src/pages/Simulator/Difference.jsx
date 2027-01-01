import { gradePick, gradeText, spotsEarly } from "@/simulator/engine";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

// How far from our rank, in words.
const describe = (player, early) => {
    if (!early) return `Right at our No. ${player.rank}`;
    const spots = Math.abs(early);
    return `${spots} ${spots === 1 ? "spot" : "spots"} ${early > 0 ? "earlier" : "later"} than our No. ${player.rank}`;
};

// + in red went before our rank, - in green fell past it. Gray is right at our
// rank, or not ranked.
export function Difference({ player, overall }) {
    const early = spotsEarly(player, overall);
    if (early === null) {
        return <span className={styles.difference} title='Not ranked on our board'>NR</span>;
    }
    const spots = Math.abs(early);
    const meaning = describe(player, early);
    const color = early > 0 ? styles.early : early < 0 ? styles.late : "";
    return (
        <span className={`${styles.difference} ${color}`} title={meaning}>
            <span aria-hidden='true'>{early > 0 ? `+${spots}` : early < 0 ? `\u2212${spots}` : "0"}</span>
            <span className={adminStyles.srOnly}>{meaning}</span>
        </span>
    );
}

const spoken = (grade) => grade.replace("-", " minus").replace("+", " plus");

const GRADE_COLORS = { A: styles.late, B: styles.gradeB, D: styles.early, F: styles.early };

// The finished draft's letter for a pick.
export function Grade({ picks, overall, players, player }) {
    const grade = gradePick(picks, overall, players);
    const early = spotsEarly(player, overall);
    const meaning =
        early === null
            ? `Not on our board. Around No. ${player.outsideRank} on outside boards`
            : describe(player, early);
    return (
        <span className={`${styles.grade} ${GRADE_COLORS[grade[0]] ?? ""}`} title={meaning}>
            <span aria-hidden='true'>{gradeText(grade)}</span>
            <span className={adminStyles.srOnly}>
                Grade {spoken(grade)}. {meaning}
            </span>
        </span>
    );
}

// The letter for the whole draft.
export function DraftGrade({ grade }) {
    return (
        <p className={styles.draftGrade}>
            Draft grade{" "}
            <strong className={`${styles.grade} ${GRADE_COLORS[grade[0]] ?? ""}`}>
                <span aria-hidden='true'>{gradeText(grade)}</span>
                <span className={adminStyles.srOnly}>{spoken(grade)}</span>
            </strong>
        </p>
    );
}
