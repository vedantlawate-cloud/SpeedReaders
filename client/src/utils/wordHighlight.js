/**
 * Splits a single word into { before, highlight, after } for RSVP display.
 *
 * Rule:
 * - 1 or 2 character words: highlight the 1st character (index 0).
 *   Example: "hi" -> "" | "h" | "i", "by" -> "" | "b" | "y"
 * - 3+ character words: highlight the 2nd character (index 1).
 *   Example: "where" -> "w" | "h" | "ere", "from" -> "f" | "r" | "om"
 */
export function splitWordForHighlight(word) {
  if (!word) {
    return { before: '', highlight: '', after: '' };
  }

  const index = word.length <= 2 ? 0 : 1;

  return {
    before: word.slice(0, index),
    highlight: word[index] ?? '',
    after: word.slice(index + 1),
  };
}

export function tokenizeText(text) {
  if (!text || !text.trim()) return [];
  return text.trim().split(/\s+/).filter(Boolean);
}

export const HIGHLIGHT_COLORS = {
  red: { label: 'R', name: 'Red', hex: '#ff3b3b' },
  green: { label: 'G', name: 'Green', hex: '#22c55e' },
  blue: { label: 'B', name: 'Blue', hex: '#3b82f6' },
};
