// The PDF uses the 14 standard PDF fonts (Helvetica/Courier: no font files to ship, tiny
// bundle). They only cover the WinAnsi (CP1252) charset, which includes Spanish (ñ, á, ü, ¿, ¡, €…).
// Anything else is mapped to a close ASCII equivalent or dropped so the PDF never shows garbage.

const CP1252_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

const REPLACEMENTS: Record<string, string> = {
  " ": " ", // narrow no-break space (Intl number formatting)
  " ": " ",
  " ": " ",
  " ": " ",
  " ": " ",
  " ": " ",
  "\t": "    ",
  "‐": "-",
  "‑": "-",
  "‒": "-",
  "−": "-",
  "→": "->",
  "←": "<-",
  "≤": "<=",
  "≥": ">=",
  "≠": "!=",
  "≈": "~",
  "✓": "v",
  "✔": "v",
  "✕": "x",
  "✗": "x",
  "●": "•",
  "▪": "•",
  "‣": "•",
  "⁃": "-",
  "‛": "'",
  "‟": "\"",
  "′": "'",
  "″": "\"",
  "­": "",
  "​": "",
  "‌": "",
  "‍": "",
  "﻿": "",
  "\r": "",
};

export function pdfText(input: string | null | undefined): string {
  if (!input) return "";
  let out = "";
  for (const ch of input.normalize("NFC")) {
    const code = ch.codePointAt(0)!;
    if (ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || CP1252_EXTRA.has(ch)) {
      out += ch;
    } else if (ch in REPLACEMENTS) {
      out += REPLACEMENTS[ch];
    } else if (code > 0xffff || (code >= 0x2600 && code <= 0x27bf) || (code >= 0xfe00 && code <= 0xfe0f)) {
      // Emoji, symbols and variation selectors: drop.
    } else {
      // Try stripping accents (e.g. "ő" → "o"), otherwise a visible placeholder.
      const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      out += base && base.codePointAt(0)! <= 0xff ? base : "?";
    }
  }
  return out;
}
