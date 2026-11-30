// The id of the signed-in student, so that code outside React (e.g. the catalogue cache) can key local data by user.
let active = null;
export const setActiveUser = (id) => { active = id || null; };
export const getActiveUser = () => active;
