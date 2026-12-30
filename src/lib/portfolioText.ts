/** Project descriptions are plain text: the first line is the title, the rest is the details. */
export function splitDescription(text: string): { title: string; details: string } {
  const [title, ...rest] = text.trim().split(/\r?\n/);
  return { title, details: rest.join('\n').trim() };
}
