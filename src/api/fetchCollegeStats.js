// College seasons for the draft simulator, from the copy the site saved.
const fetchCollegeStats = async () => {
    const response = await fetch("/.netlify/functions/college-stats");
    if (!response.ok) throw new Error("College stats didn't load. Try again in a minute.");
    return response.json();
};

export default fetchCollegeStats;
