/** Format directory names for display without changing the account record. */
export function displayName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, separator: string, letter: string) => separator + letter.toUpperCase());
}
