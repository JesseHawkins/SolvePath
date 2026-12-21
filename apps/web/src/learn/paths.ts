/** Where a lesson lives. Kept out of the lazy Learn route so other pages can import it cheaply. */
export const lessonPath = (id: string) => `/learn/${id.replace(".", "/")}`;

/** The page for one case, like "oll.27". */
export const casePath = (id: string) => `/learn/algs/${id}`;
