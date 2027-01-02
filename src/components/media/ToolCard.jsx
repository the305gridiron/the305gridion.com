import { ArrowRight } from "@/components/icons";
import { Link } from "react-router-dom";
import { GlassEdge } from "@/components/ui";
import styles from "./ToolCard.module.css";

// A slice of the simulator's results: picks with a grade on each.
const BOARD = [
    { grade: "A+", width: 92 },
    { grade: "B", width: 64 },
    { grade: "A-", width: 108, lit: true },
    { grade: "B+", width: 76 },
    { grade: "A", width: 96 },
];

function BoardArt() {
    return (
        <svg className={styles.art} viewBox='0 0 260 220' aria-hidden='true'>
            <g transform='rotate(-9 130 110)'>
                {BOARD.map(({ grade, width, lit }, index) => (
                    <g
                        key={grade}
                        transform={`translate(${lit ? 6 : 24} ${index * 46 - 14})`}
                        className={lit ? styles.lit : undefined}
                    >
                        <rect className={styles.tile} width='270' height='38' rx='6' />
                        <rect className={styles.bar} x='12' y='10' width={width} height='7' rx='3.5' />
                        <rect
                            className={styles.barSoft}
                            x='12'
                            y='23'
                            width={width * 0.6}
                            height='5'
                            rx='2.5'
                        />
                        <text className={styles.grade} x='178' y='28'>
                            {grade}
                        </text>
                    </g>
                ))}
            </g>
        </svg>
    );
}

// A dial of past drafts, turned back to one of them.
const DIAL_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020];
const LIT_YEAR = 2023;
const TICKS = Array.from({ length: 73 }, (_, index) => index * 2.5 - 45);

function DialArt() {
    return (
        <svg className={styles.art} viewBox='0 0 260 220' aria-hidden='true'>
            <g transform='translate(246 6)'>
                <circle className={styles.ring} r='205' />
                <circle className={styles.ringFill} r='168' />
                <circle className={styles.ring} r='112' />
                <circle className={styles.ring} r='64' />
                <g className={styles.dial}>
                    {TICKS.map((angle, index) => (
                        <line
                            key={angle}
                            className={index % 6 ? styles.tick : styles.tickMajor}
                            transform={`rotate(${angle})`}
                            y1='168'
                            y2={index % 6 ? 176 : 184}
                        />
                    ))}
                    {DIAL_YEARS.map((year, index) => (
                        <text
                            key={year}
                            className={year === LIT_YEAR ? styles.yearLit : styles.year}
                            transform={`rotate(${index * 15}) translate(0 148)`}
                            textAnchor='middle'
                        >
                            {year}
                        </text>
                    ))}
                    <g transform='rotate(45)'>
                        <line className={styles.hand} y1='0' y2='122' />
                        <circle className={styles.handDot} cy='168' r='5' />
                    </g>
                </g>
            </g>
        </svg>
    );
}

const ART = { "/simulator": BoardArt, "/time-machine": DialArt };

// A card that opens one of the draft tools, over a drawing of what it does.
export default function ToolCard({ path, name, text }) {
    const Art = ART[path];

    return (
        <Link to={path} className={styles.card} data-tool={path.slice(1)}>
            <GlassEdge />
            <Art />
            <h2 className={styles.name}>
                {name} <ArrowRight aria-hidden='true' />
            </h2>
            <p>{text}</p>
        </Link>
    );
}
