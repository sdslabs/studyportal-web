/**
 * Sanitizes user input for text fields (project titles, descriptions, etc.):
 * - Strips all HTML tags and script elements
 * - Strips control characters and null bytes
 * - Trims leading and trailing whitespace
 * - Collapses consecutive whitespace in single-line inputs
 */
export function sanitizeInput(text: string, multiLine = false): string {
  if (!text) return "";
  let clean = text;

  if (!multiLine) {
    // Convert line breaks and tabs to space in single-line inputs
    clean = clean.replace(/[\r\n\t]+/g, " ");
  }

  clean = clean
    // Remove control characters (preserves newlines & tabs when multiLine)
    .replace(
      multiLine
        ? /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g
        : /[\x00-\x1F\x7F]/g,
      "",
    )
    // Strip HTML tags (<script>, <iframe>, <img ...>, etc.)
    .replace(/<[^>]*>/g, "")
    .trim();

  if (!multiLine) {
    clean = clean.replace(/\s+/g, " ");
  }
  return clean;
}
