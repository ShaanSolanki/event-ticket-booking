/** Joins class names, skipping false/undefined, so conditional classes read cleanly. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
