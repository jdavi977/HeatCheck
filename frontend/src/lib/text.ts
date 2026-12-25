export const capitalize = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1);

/** A count with its unit, e.g. "1 day" or "3 days". */
export const plural = (count: number, unit: string) =>
  `${count} ${unit}${count === 1 ? '' : 's'}`;
