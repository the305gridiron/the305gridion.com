// The cards read the school as an object, the way Xano returns it.
const toCard = ({ player, ...pick }) => ({
    ...pick,
    player: player && { ...player, school: { abbr: player.school } },
});

// Draft results and published mock drafts from 2027 on, in the shape Xano uses
// for the earlier ones.
const fetchDraftRoom = async (year) => {
    const response = await fetch(`/.netlify/functions/draft-room?year=${year}`);

    if (!response.ok) {
        throw new Error("Failed to fetch the draft.");
    }

    const { results, mocks } = await response.json();
    return {
        picks: results.picks.map(toCard),
        mockPicks: mocks.flatMap((mock) =>
            mock.picks.map((pick) => ({
                ...toCard(pick),
                id: `${year}-${mock.version}-${pick.id}`,
                version: mock.version,
                date: mock.date,
                draft_year: year,
            })),
        ),
    };
};

export default fetchDraftRoom;
