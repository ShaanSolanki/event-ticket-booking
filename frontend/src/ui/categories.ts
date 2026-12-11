/** The event categories, mirroring the API's enum. */
export const CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER'] as const;
export type Category = (typeof CATEGORIES)[number];

/** How each category reads in the UI. */
export const CATEGORY_LABEL: Record<Category, string> = {
  CONCERT: 'Concert',
  CONFERENCE: 'Conference',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
  OTHER: 'Other',
};

/**
 * Each category's tint, written out in full so Tailwind can see the class
 * names (it does not understand names built at runtime).
 */
export const CATEGORY_TINT: Record<Category, string> = {
  CONCERT: 'bg-cat-concert',
  CONFERENCE: 'bg-cat-conference',
  SPORTS: 'bg-cat-sports',
  THEATRE: 'bg-cat-theatre',
  OTHER: 'bg-cat-other',
};
