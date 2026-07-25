import type { PaperColor, PaperSize } from "./types";
import { countGraphemes } from "./validation";

export function derivePaperColor(idempotencyKey: string): PaperColor {
  const parity = Array.from(idempotencyKey).reduce((value, character) => {
    const digit = Number.parseInt(character, 16);
    return Number.isNaN(digit) ? value : value ^ digit;
  }, 0);
  return parity % 2 === 0 ? "white" : "gray";
}

export function derivePaperSize(message: string): PaperSize {
  const normalized = message.trim();
  const length = countGraphemes(normalized);
  const lines = normalized ? normalized.split(/\r\n?|\n/).length : 1;

  if (length <= 36 && lines <= 3) return "small";
  if (length <= 110 && lines <= 6) return "medium";
  return "large";
}
