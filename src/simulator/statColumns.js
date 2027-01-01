// Which college stats to show for each position, worked out from season totals.
const number = (value) => value.toLocaleString("en-US");
const total = (name) => (stats) => number(stats[name] ?? 0);
const outOf = (made, tried) => (stats) => `${stats[made] ?? 0}/${stats[tried] ?? 0}`;
const average = (sum, count) => (stats) =>
    stats[count] ? ((stats[sum] ?? 0) / stats[count]).toFixed(1) : "0.0";

const QB = [
    ["Cmp/Att", "Completions and attempts", outOf("passing.completions", "passing.att")],
    ["Yds", "Passing yards", total("passing.yds")],
    ["TD", "Passing touchdowns", total("passing.td")],
    ["INT", "Interceptions thrown", total("passing.int")],
    ["Rush", "Rushing yards", total("rushing.yds")],
    ["Rush TD", "Rushing touchdowns", total("rushing.td")],
];
const RB = [
    ["Car", "Carries", total("rushing.car")],
    ["Yds", "Rushing yards", total("rushing.yds")],
    ["Avg", "Yards per carry", average("rushing.yds", "rushing.car")],
    ["TD", "Rushing touchdowns", total("rushing.td")],
    ["Rec", "Catches", total("receiving.rec")],
    ["Rec yds", "Receiving yards", total("receiving.yds")],
];
const CATCHER = [
    ["Rec", "Catches", total("receiving.rec")],
    ["Yds", "Receiving yards", total("receiving.yds")],
    ["Avg", "Yards per catch", average("receiving.yds", "receiving.rec")],
    ["TD", "Receiving touchdowns", total("receiving.td")],
];
const DEFENDER = [
    ["Tkl", "Tackles", total("defensive.tot")],
    ["TFL", "Tackles for loss", total("defensive.tfl")],
    ["Sacks", "Sacks", total("defensive.sacks")],
    ["INT", "Interceptions", total("interceptions.int")],
    ["PD", "Passes defended", total("defensive.pd")],
];
const KICKER = [
    ["FG", "Field goals made and tried", outOf("kicking.fgm", "kicking.fga")],
    ["XP", "Extra points made and tried", outOf("kicking.xpm", "kicking.xpa")],
    ["Pts", "Points", total("kicking.pts")],
];
const PUNTER = [
    ["Punts", "Punts", total("punting.no")],
    ["Yds", "Punting yards", total("punting.yds")],
    ["Avg", "Yards per punt", average("punting.yds", "punting.no")],
];

const COLUMNS = {
    QB,
    RB,
    WR: CATCHER,
    TE: CATCHER,
    EDGE: DEFENDER,
    DL: DEFENDER,
    LB: DEFENDER,
    CB: DEFENDER,
    S: DEFENDER,
    K: KICKER,
    P: PUNTER,
};

// [heading, what it means, value from a season's stats]. Empty for the offensive
// line, which has no stats of its own.
export const statColumns = (position) => COLUMNS[position] ?? [];
