export const opponentOf = (game) => game.opponent_details?.nickname ?? "opponent";

// "vs Bills", or "Dolphins vs Bills" where the game stands on its own.
export const matchup = (game, full = false) =>
    `${full ? "Dolphins " : ""}${game.location_type === "HOME" ? "vs" : "at"} ${opponentOf(game)}`;

export const formatKickoff = (game) =>
    game.game_date
        ? new Date(Number(game.game_date)).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
          })
        : "kickoff not set";
