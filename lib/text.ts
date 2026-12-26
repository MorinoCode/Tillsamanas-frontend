/**
 * Collapse whitespace and shorten text to at most `maxLength` characters. Long
 * text is cut at a word boundary when one exists, and always gets an ellipsis.
 */
export function truncateAtWord(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength - 1);
  const boundary = cut.lastIndexOf(' ');
  const body = boundary > 0 ? cut.slice(0, boundary) : cut;
  return `${body.trimEnd()}…`;
}
