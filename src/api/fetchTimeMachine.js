const fetchTimeMachine = async () => {
    const response = await fetch("/.netlify/functions/time-machine");

    // Nothing has been published yet — not an error.
    if (response.status === 404) return null;

    if (!response.ok) {
        throw new Error("Failed to fetch the Time Machine data.");
    }

    return response.json();
};

export default fetchTimeMachine;
