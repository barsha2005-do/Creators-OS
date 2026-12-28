/** Matches text that contains the term, treating % and _ as ordinary characters. */
export const likePattern = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;
