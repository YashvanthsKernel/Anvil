import type { Span } from "./types";

/** An `llm` span scoring below this is flagged. */
export const LOW_CONFIDENCE = 0.6;

const isScore = (value: unknown): value is number =>
  typeof value === "number" && value >= 0 && value <= 1;

/**
 * The 0–1 confidence of an `llm` span, or null when there is none.
 * The SDKs write `llm.confidence` as `{ mean_logprob, mean_confidence }`, where
 * `mean_confidence` is exp(mean_logprob). A bare number is accepted too.
 */
export function spanConfidence(span: Pick<Span, "type" | "attributes">): number | null {
  if (span.type !== "llm") return null;
  const raw = span.attributes?.["llm.confidence"];
  const nested =
    typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>).mean_confidence : raw;
  return [nested, span.attributes?.mean_confidence].find(isScore) ?? null;
}

// Rounds down, so a score just under the limit never reads as "60%".
export const formatConfidence = (score: number): string =>
  `${Math.floor(score * 100 + 1e-9)}%`;
