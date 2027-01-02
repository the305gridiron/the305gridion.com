// Years offered by each page's year filter, and the one it opens on. Until a
// year has data, its page shows a placeholder.

// Big Board, Mock Drafts and Draft Results. Move the default when the site
// should lead with the next class. The Big Board already leads with the newest
// year, and opens on the default only while that one is hidden.
export const DRAFT_YEARS = [2026, 2027];
export const DEFAULT_DRAFT_YEAR = 2026;
export const NEWEST_DRAFT_YEAR = DRAFT_YEARS.at(-1);

// From 2027 on, the Big Board comes from Josh's workbook, and mocks and results
// are entered in the admin. Earlier years are in Xano.
export const FIRST_NEW_DRAFT_YEAR = 2027;

// Schedule, by the year the season starts.
export const SEASON_YEARS = [2026, 2027];
export const DEFAULT_SEASON_YEAR = 2026;
