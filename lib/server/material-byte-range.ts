type Span = { offset: number; length: number };

export function materialByteRange(
  header: string | null,
  ifRange: string | null,
  etag: string,
  size: number,
): Span | "unsatisfiable" | null {
  if (!header || (ifRange !== null && ifRange !== etag)) return null;
  // R2 returns one range. Ignore other units, malformed and multi-range requests.
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const total = BigInt(size);
  const start = match[1] ? BigInt(match[1]) : null;
  const end = match[2] ? BigInt(match[2]) : null;
  if (start !== null && end !== null && end < start) return null;
  if (!total || (start === null ? end === 0n : start >= total)) return "unsatisfiable";
  if (start === null) {
    const length = end! > total ? total : end!;
    return { offset: Number(total - length), length: Number(length) };
  }
  const last = end === null || end >= total ? total - 1n : end;
  return { offset: Number(start), length: Number(last - start + 1n) };
}

declare const FixedLengthStream: undefined | (new (size: number) => TransformStream);

// Workers derive Content-Length from the underlying stream, not manually set headers.
// The runtime enforces byte count without holding the entire object in memory.
export function materialLengthCheckedBody(body: ReadableStream, length: number) {
  if (typeof FixedLengthStream !== "function") return body;
  const { writable, readable } = new FixedLengthStream(length);
  // pipeTo propagates short reads, upstream failures and cancellation to the peer.
  void body.pipeTo(writable).catch(() => {});
  return readable;
}
