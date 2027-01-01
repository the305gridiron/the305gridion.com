import DraftCard from "./DraftCard";
import PendingPick from "./PendingPick";
import styles from "./DraftList.module.css";

export default function DraftList(props) {
    return (
        <div id='draftList' className={styles.draftList}>
            <div className={styles.draftCards}>
                {props.players && props.players.length > 0 ? (
                    props.players.map((player) =>
                        player.player ? (
                            <DraftCard key={player.id} {...player} />
                        ) : (
                            <PendingPick key={player.id} {...player} />
                        ),
                    )
                ) : (
                    <p>No one drafted yet!</p>
                )}
            </div>
        </div>
    );
}
