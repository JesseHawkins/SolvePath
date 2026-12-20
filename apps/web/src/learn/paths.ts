/** Where a lesson lives. Kept out of the lazy Learn route so other pages can import it cheaply. */
export const lessonPath = (id: string) => `/learn/${id.replace(".", "/")}`;
