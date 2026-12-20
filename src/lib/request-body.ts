// Bound the actual byte stream as well as the individual validated fields.
// A client may omit Content-Length. Never buffer an unlimited JSON body.
export async function readJsonBody(req: Request, limit: number): Promise<unknown> {
  if (Number(req.headers.get("content-length")) > limit) throw new RangeError();
  if (!req.body) throw new SyntaxError();
  const reader = req.body.getReader();
  const bytes = new Uint8Array(limit);
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > limit) {
        void reader.cancel().catch(() => {});
        throw new RangeError();
      }
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
  } finally {
    reader.releaseLock();
  }
}
