/** Largest request body the study route will read. Notes are capped at 12,000 characters; this leaves room for JSON and UTF-8. */
export const MAX_BODY_BYTES = 64 * 1024;

export type BodyResult = { ok: true; value: unknown } | { ok: false; status: 400 | 413; error: string };

/** Reads a JSON body without trusting the client to be small or well-formed. */
export async function readJsonBody(request: Request, maxBytes = MAX_BODY_BYTES): Promise<BodyResult> {
  const tooLarge = { ok: false, status: 413, error: "That request is too large." } as const;

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return tooLarge;

  // content-length can be missing or wrong, so check what was actually received too.
  const text = await request.text().catch(() => null);
  if (text === null) return { ok: false, status: 400, error: "Could not read the request." };
  if (new TextEncoder().encode(text).length > maxBytes) return tooLarge;

  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: "The request body must be valid JSON." };
  }
}
