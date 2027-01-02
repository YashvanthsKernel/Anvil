import type { Span } from "./types";

/** An `llm` span scoring below this is flagged. */
export const LOW_CONFIDENCE = 0.6;

const isScore = (value: unknown): value is number =>
  typeof value === "number" && value >= 0 && value <= 1;

/**
 * The 0–1 confidence of an `llm` span, or null when there is none.
 * The SDKs write `llm.confidence` as `{ mean_logprob, mean_confidence }`, where
 * `mean_confidence` is exp(mean_logprob), the geometric mean token probability.
 * A bare number is accepted too.
 */
export function spanConfidence(span: Pick<Span, "type" | "attributes">): number | null {
  if (span.type !== "llm") return null;
  const raw = span.attributes?.["llm.confidence"];
  const nested =
    typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>).mean_confidence : raw;
  return [nested, span.attributes?.mean_confidence].find(isScore) ?? null;
}

// Rounds down, so a score just under the limit never reads as "60%".
export function formatConfidence(score: number): string {
  // `score * 100` can land just off a whole number (0.57 gives 56.99999999999999),
  // so take the nearest percentage and step back only if it is above the score.
  let percent = Math.round(score * 100);
  if (percent / 100 > score) percent -= 1;
  return `${percent}%`;
}
