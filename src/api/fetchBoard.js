// The Big Board from Josh's workbook.
const fetchBoard = async () => {
    const response = await fetch("/.netlify/functions/time-machine?page=board");

    // Nothing has been published yet, which isn't an error.
    if (response.status === 404) return [];

    if (!response.ok) {
        throw new Error("Failed to fetch the Big Board.");
    }

    return (await response.json()).prospects;
};

export default fetchBoard;
