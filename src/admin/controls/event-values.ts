/** What is in the text field that this event comes from. */
export function textOf({ target }: Event): string {
  return (target as HTMLInputElement).value;
}

/** The same for a number field. NaN while it is empty, or no number. */
export function numberOf({ target }: Event): number {
  return (target as HTMLInputElement).valueAsNumber;
}
