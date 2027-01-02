import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { loadDraftRoom, saveMock } from "@/admin/draftRoomAdmin";
import { today } from "@/admin/today";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { fromTeam, gradeDraft, ourSlots, toMock } from "@/simulator/engine";
import { DraftGrade, Grade } from "./Difference";
import ShareCard from "./ShareCard";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;

// Keeps a draft as an unpublished mock. The server checks the login as well.
function useSaveMock({ picks, slots, players }) {
    const queryClient = useQueryClient();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [savedVersion, setSavedVersion] = useState(null);

    const save = async () => {
        setBusy(true);
        setError("");
        try {
            // Read again now, so the mock gets the next free version number.
            const { results, mocks } = await loadDraftRoom(YEAR);
            const version = Math.max(0, ...mocks.map((mock) => mock.version)) + 1;
            await saveMock(
                YEAR,
                toMock({ picks, slots, players, held: results.picks, version, date: today() }),
            );
            queryClient.invalidateQueries({ queryKey: ["draft_room_admin", YEAR] });
            setSavedVersion(version);
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return { save, busy, error, savedVersion };
}

function SaveButton({ save, busy, savedVersion }) {
    return (
        <button
            type='button'
            className={adminStyles.primaryBtn}
            onClick={save}
            disabled={busy || savedVersion !== null}
        >
            {busy ? "Saving…" : savedVersion !== null ? "Saved" : "Save as a mock draft"}
        </button>
    );
}

// The finished draft: a card to share, and a grade for every pick.
export default function Result({ picks, trades, slots, players, byKey, isAdmin }) {
    const mock = useSaveMock({ picks, slots, players });
    const { error, savedVersion } = mock;
    const drafted = useMemo(
        () => ourSlots(slots).map((slot) => ({ slot, player: byKey.get(picks[slot.overall - 1]) })),
        [picks, slots, byKey],
    );
    const draftGrade = useMemo(() => gradeDraft(picks, players, slots), [picks, players, slots]);

    return (
        <section className={`${styles.panel} ${styles.result}`}>
            <div className={`${styles.panelHead} ${styles.headRow}`}>
                <h2 className={styles.heading}>Your Dolphins draft</h2>
                <DraftGrade grade={draftGrade} />
                {isAdmin && <SaveButton {...mock} />}
            </div>
            {error && <p role='alert' className={`${adminStyles.error} ${styles.message}`}>Not saved. {error}</p>}
            {savedVersion !== null && (
                <p role='status' className={`${styles.saved} ${styles.message}`}>
                    Saved as version {savedVersion}. Visitors can't see it until you publish it.{" "}
                    <Link to='/admin/mocks'>Add your analysis in Mock drafts</Link>
                </p>
            )}
            <div className={`${styles.scroller} ${styles.resultBody}`}>
                <ShareCard drafted={drafted} trades={trades} grade={draftGrade} />
                <div>
                    <ol className={styles.resultList}>
                        {drafted.map(({ slot, player }) => {
                            return (
                                <li key={slot.overall}>
                                    <span className={styles.resultNumber}>{slot.overall}</span>
                                    <div>
                                        <strong>{player.name}</strong>
                                        <p className={styles.soft}>
                                            {player.position}, {player.school}. Round {slot.round}{fromTeam(slot)}.
                                        </p>
                                    </div>
                                    <Grade picks={picks} overall={slot.overall} players={players} player={player} />
                                </li>
                            );
                        })}
                    </ol>
                    <p className={`${styles.soft} ${styles.gradeNote}`}>
                        Grades compare each pick with our rank. The further a player fell past it, the better.
                        NR players are graded on the outside boards' rank. Early rounds count more toward
                        the draft grade.
                    </p>
                </div>
            </div>
        </section>
    );
}
