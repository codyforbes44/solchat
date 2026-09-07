/**
 * Solana Explorer links for addresses and transaction signatures, plus a
 * tokenizer that finds them inside plain message text.
 */

const BASE58 = "[1-9A-HJ-NP-Za-km-z]";
const REF_PATTERN = new RegExp(`${BASE58}{32,88}`, "g");

export type ChainRefKind = "address" | "tx";

export function explorerUrl(kind: ChainRefKind, value: string, cluster?: "devnet" | "testnet") {
  const path = kind === "tx" ? "tx" : "address";
  const suffix = cluster ? `?cluster=${cluster}` : "";
  return `https://explorer.solana.com/${path}/${value}${suffix}`;
}

export const EXPLORER_HOME = "https://explorer.solana.com";

export function refKind(value: string): ChainRefKind | null {
  if (value.length >= 32 && value.length <= 44) return "address";
  if (value.length >= 86 && value.length <= 88) return "tx";
  return null;
}

export type TextSegment =
  | { type: "text"; value: string }
  | { type: "ref"; value: string; kind: ChainRefKind };

/** Splits message text into plain runs and Solana address/signature references. */
export function tokenizeChainRefs(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const match of text.matchAll(REF_PATTERN)) {
    const value = match[0];
    const index = match.index ?? 0;
    const kind = refKind(value);
    if (!kind) continue;

    if (index > cursor) segments.push({ type: "text", value: text.slice(cursor, index) });
    segments.push({ type: "ref", value, kind });
    cursor = index + value.length;
  }

  if (cursor < text.length) segments.push({ type: "text", value: text.slice(cursor) });
  return segments;
}

/** Rewrites Solana addresses/signatures in markdown text as explorer links. */
export function linkifyChainRefs(markdown: string): string {
  return markdown.replace(new RegExp(`${BASE58}{32,88}`, "g"), (value) => {
    const kind = refKind(value);
    if (!kind) return value;
    return `[${value}](${explorerUrl(kind, value)})`;
  });
}
