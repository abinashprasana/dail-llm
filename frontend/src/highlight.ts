// Mirrors query_terms and topic_terms in dail_llm/qa/corpus.py, so the marked words are the searched words.
const ignored = new Set(("a an and about by dail debate debates did do for from has have how in is of on said say the to "
  + "was were what when who why na agus ar sa se si are as at be been being can could discussed does had it its me "
  + "mentioned or tell that there they this we which with you january february march april may june july august "
  + "september october november december").split(" "));

const fold = (word: string) => word.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function searchTerms(question: string): Set<string> {
  return new Set((question.match(/[\p{L}\p{N}]+/gu) ?? []).map(fold)
    .filter((word) => word.length > 1 && !/^\d+$/.test(word) && !ignored.has(word)));
}

export function markTerms(text: string, terms: Set<string>): Array<{ text: string; match: boolean }> {
  const parts: Array<{ text: string; match: boolean }> = [];
  for (const piece of text.split(/([\p{L}\p{N}]+)/gu)) {
    if (!piece) continue;
    const match = terms.has(fold(piece));
    const last = parts.at(-1);
    if (last && last.match === match) last.text += piece;
    else parts.push({ text: piece, match });
  }
  return parts;
}

/** A readable stretch of a long passage that includes the first searched word. */
export function excerpt(text: string, terms: Set<string>, size = 650): string {
  if (text.length <= size) return text;
  let position = 0;
  for (const part of markTerms(text, terms)) {
    if (part.match) break;
    position += part.text.length;
  }
  let start = position < size * 0.7 || position >= text.length ? 0 : Math.min(position - 160, text.length - size);
  if (start > 0) start = text.indexOf(" ", start) + 1;
  // Finish on a whole word.
  const cut = start + size;
  const end = cut >= text.length ? text.length : text.lastIndexOf(" ", cut);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trimEnd()}${end < text.length ? "…" : ""}`;
}
