import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { uploadImageToCloudinary } from "@/admin/cloudinaryUpload";
import { FormField } from "@/components/ui";
import { useProspectsQuery } from "@/hooks/useProspectsQuery";
import { byDraftOrder } from "@/utils/draftOrder";
import styles from "./FrontOffice.module.css";

const EMPTY_PLAYER = { name: "", position: "", school: "", height: "", weight: "", image: "" };

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function describeSlot(pick) {
    return [
        `Round ${pick.round}`,
        pick.round_pick && `pick ${pick.round_pick}`,
        pick.overall_pick && `No. ${pick.overall_pick}`,
    ]
        .filter(Boolean)
        .join(", ");
}

function Field({ label, wide, className = "", ...props }) {
    const id = useId();
    const Tag = props.rows ? "textarea" : "input";
    return (
        <FormField
            label={label}
            htmlFor={id}
            kind={props.rows ? "text" : ""}
            className={`${wide ? styles.wide : ""} ${className}`}
        >
            <Tag id={id} {...props} />
        </FormField>
    );
}

function PhotoField({ value, onChange }) {
    const [status, setStatus] = useState("");

    const upload = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setStatus("Uploading…");
        try {
            onChange(await uploadImageToCloudinary(file));
            setStatus("");
        } catch {
            setStatus("The photo didn't upload. Try again, or paste a link.");
        }
    };

    return (
        <div className={`${styles.photoField} ${styles.wide}`}>
            {value && <img src={value} alt='' />}
            <Field
                label='Photo link'
                className={styles.photoLink}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
            <label className={styles.secondaryBtn}>
                Upload a photo
                <input type='file' accept='image/*' onChange={upload} className={styles.srOnly} />
            </label>
            <span role='status' className={styles.soft}>{status}</span>
        </div>
    );
}

function PickForm({ pick, board, listId, withGrades, onChange, onRemove }) {
    const player = pick.player ?? EMPTY_PLAYER;
    const setPlayer = (changes) => onChange({ ...pick, player: { ...player, ...changes } });
    const set = (field) => (event) => onChange({ ...pick, [field]: event.target.value });

    // Picking someone off the Big Board fills in the rest.
    const setName = (event) => {
        const name = event.target.value;
        const match = board.find((prospect) => prospect.name === name);
        setPlayer(
            match
                ? {
                      name,
                      position: match.position ?? "",
                      school: match.college ?? "",
                      height: match.height ?? "",
                      weight: String(match.weight ?? ""),
                  }
                : { name },
        );
    };

    return (
        <div className={styles.pickForm}>
            <Field
                label='Player'
                wide
                value={player.name}
                onChange={setName}
                list={listId}
                autoComplete='off'
                placeholder={board.length > 0 ? "Start typing a name from the Big Board" : ""}
            />
            <Field label='Position' value={player.position} onChange={(e) => setPlayer({ position: e.target.value })} />
            <Field label='School' value={player.school} onChange={(e) => setPlayer({ school: e.target.value })} />
            <Field label='Height' value={player.height} onChange={(e) => setPlayer({ height: e.target.value })} />
            <Field label='Weight' value={player.weight} onChange={(e) => setPlayer({ weight: e.target.value })} />
            {withGrades && (
                <>
                    <Field label='Grade' value={pick.draft_grade} onChange={set("draft_grade")} placeholder='B+' />
                    <Field label='Fit' value={pick.draft_fit} onChange={set("draft_fit")} />
                </>
            )}
            <Field label='Analysis' wide rows={5} value={pick.analysis} onChange={set("analysis")} />
            <PhotoField value={player.image} onChange={(image) => setPlayer({ image })} />
            <Field label='Round' inputMode='numeric' value={pick.round} onChange={set("round")} />
            <Field label='Pick in round' inputMode='numeric' value={pick.round_pick ?? ""} onChange={set("round_pick")} />
            <Field label='Overall pick' inputMode='numeric' value={pick.overall_pick ?? ""} onChange={set("overall_pick")} />
            <Field label='Came from' value={pick.from} onChange={set("from")} placeholder='Blank if it&apos;s our own' />
            <button type='button' className={styles.linkBtn} onClick={onRemove}>
                Remove this pick
            </button>
        </div>
    );
}

// Miami's picks for one draft, each opening in place. Used for both the results
// and the mocks.
export default function PickList({ year, picks, withGrades = false, onChange }) {
    const listId = useId();
    const [openId, setOpenId] = useState(null);
    const { data: board = [] } = useProspectsQuery(year);

    const replace = (next) =>
        onChange(picks.map((pick) => (pick.id === next.id ? next : pick)));

    const add = () => {
        const pick = {
            id: newId(), round: 7, round_pick: null, overall_pick: null, from: "",
            draft_grade: "", draft_fit: "", analysis: "", player: null,
        };
        onChange([...picks, pick]);
        setOpenId(pick.id);
    };

    // Sorted only while every form is closed, so a pick can't jump away mid-edit.
    const shown = openId ? picks : picks.toSorted(byDraftOrder);

    return (
        <div>
            <datalist id={listId}>
                {board.map((prospect) => (
                    <option key={prospect.id} value={prospect.name}>
                        {prospect.position}, {prospect.college}
                    </option>
                ))}
            </datalist>
            <ul className={styles.pickList}>
                {shown.map((pick) => {
                    const isOpen = pick.id === openId;
                    return (
                        <li key={pick.id} className={styles.pick}>
                            <button
                                type='button'
                                className={styles.pickToggle}
                                aria-expanded={isOpen}
                                onClick={() => setOpenId(isOpen ? null : pick.id)}
                            >
                                <span className={styles.pickSlot}>
                                    {describeSlot(pick)}
                                    {pick.from && `, from the ${pick.from}`}
                                </span>
                                <span className={pick.player?.name ? styles.pickName : styles.soft}>
                                    {pick.player?.name
                                        ? `${pick.player.name}${pick.player.position ? `, ${pick.player.position}` : ""}`
                                        : "Add a player"}
                                </span>
                            </button>
                            {isOpen && (
                                <PickForm
                                    pick={pick}
                                    board={board}
                                    listId={listId}
                                    withGrades={withGrades}
                                    onChange={replace}
                                    onRemove={() => {
                                        onChange(picks.filter((p) => p.id !== pick.id));
                                        setOpenId(null);
                                    }}
                                />
                            )}
                        </li>
                    );
                })}
            </ul>
            <button type='button' className={styles.linkBtn} onClick={add}>
                <Plus size={16} aria-hidden='true' /> Add a pick
            </button>
        </div>
    );
}
