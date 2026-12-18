import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { finalizeMaterialFileResponse, materialByteRange } from "../lib/server/material-byte-range.ts";

const range = (value: string, validator: string | null = null, size = 266 * 1024 * 1024) =>
  materialByteRange(value, validator, '"pdf-v1"', size);

test("ranges support bounded, open-ended, suffix, and last-byte reads", () => {
  assert.deepEqual(range("bytes=0-65535"), { offset: 0, length: 65536 });
  assert.deepEqual(range("bytes=278921215-"), { offset: 278921215, length: 1 });
  assert.deepEqual(range("bytes=-65536"), { offset: 278855680, length: 65536 });
  assert.deepEqual(range("bytes=7-99999999999999999999", null, 10), { offset: 7, length: 3 });
  assert.deepEqual(range("bytes=-99", null, 10), { offset: 0, length: 10 });
});

test("malformed, multi-range and stale If-Range fall back; valid out-of-bounds fail", () => {
  for (const value of ["bytes=4-2", "bytes=0-1,2-3", "items=0-1", "bytes=-"]) assert.equal(range(value), null);
  for (const value of ["bytes=278921216-", "bytes=-0", "bytes=99999999999999999999-"]) assert.equal(range(value), "unsatisfiable");
  assert.equal(range("bytes=0-3", null, 0), "unsatisfiable");
  assert.equal(range("bytes=0-3", '"stale"'), null);
  assert.equal(range("bytes=0-3", 'W/"pdf-v1"'), null);
  assert.deepEqual(range("bytes=0-3", '"pdf-v1"'), { offset: 0, length: 4 });
});

const fixtureModules: Record<string, string> = {
  "next/server": `export const NextResponse = Response`,
  "@/lib/server/authz": `export async function requireProfile(request) { if (!request.headers.get("authorization")) throw Error("no session"); return {role:"member"}; } export const errorResponse = () => new Response(null,{status:401})`,
  "@/lib/server/d1-data": `export async function d1First(_s,[id]) { return { id, title:"fixture", r2_key:"fixture", file_name:"fixture.pdf", visibility: id === "hidden" ? "hidden" : "visible" }; } export async function d1Run() { throw Error("unexpected D1 write"); }`,
  "@/lib/server/r2-native": `
    const bytes = new Uint8Array([10,11,12,13,14,15,16,17]);
    const meta = { size: bytes.length, etag:"pdf-v1", httpEtag:'"pdf-v1"', writeHttpMetadata(h) {h.set("content-type","application/pdf");} };
    export async function resolveNativeR2ObjectKey({key}) { return key; }
    export async function headNativeR2Object() { return meta; }
    export async function getNativeR2ObjectVersion(_key, etag, range) {
      if (etag !== meta.etag) throw Error("expected conditional R2 read");
      const selected = range ? bytes.slice(range.offset,range.offset+range.length) : bytes;
      return { ...meta, body: new Response(selected).body };
    }
  `,
};

test("private route streams the exact synthetic bytes and returns explicit ranges", async () => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "@/lib/server/material-byte-range") return nextResolve(new URL("../lib/server/material-byte-range.ts", import.meta.url).href, context);
      if (Object.hasOwn(fixtureModules, specifier)) return { url: "data:text/javascript," + encodeURIComponent(fixtureModules[specifier]), shortCircuit: true };
      return nextResolve(specifier, context);
    },
  });
  try {
    const { GET } = await import("../app/api/materials/[id]/file/route.ts");
    const request = (headers: HeadersInit, id = "fixture", mode = "preview") => GET(
      new Request("https://test.invalid/api/materials/" + id + "/file?mode=" + mode, { headers }),
      {params: Promise.resolve({id})},
    );
    const auth = { authorization: "synthetic-session" };
    const partial = await request({ ...auth, range: "bytes=-3" });
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get("content-range"), "bytes 5-7/8");
    assert.equal(partial.headers.get("content-length"), "3");
    assert.equal(partial.headers.get("accept-ranges"), "bytes");
    assert.equal(partial.headers.get("cache-control"), "private, no-store, no-transform");
    assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())], [15,16,17]);
    const download = await request({ ...auth, range: "bytes=2-4", "if-range": '"old"' }, "fixture", "download");
    assert.equal(download.status, 200);
    assert.equal(download.headers.get("content-length"), "8");
    assert.match(download.headers.get("content-disposition") ?? "", /^attachment/);
    assert.equal((await download.arrayBuffer()).byteLength, 8);
    const invalid = await request({ ...auth, range: "bytes=8-" });
    assert.equal(invalid.status, 416);
    assert.equal(invalid.headers.get("content-range"), "bytes */8");
    assert.equal((await request({ range: "bytes=0-1" })).status, 401);
    assert.equal((await request({ ...auth, range: "bytes=0-1" }, "hidden")).status, 404);
  } finally {
    hooks.deregister();
  }
});

test("outer Worker restores stream length only on eligible material downloads", async () => {
  const fixture = new Request("https://test.invalid/api/materials/fixture/file");
  const alternative = new Request("https://test.invalid/api/other/file");
  const restore = Object.getOwnPropertyDescriptor(globalThis, "FixedLengthStream");
  const lengths: number[] = [];
  class FixtureLengthStream extends TransformStream {
    constructor(length: number) {
      super();
      lengths.push(length);
    }
  }
  try {
    Object.defineProperty(globalThis, "FixedLengthStream", { configurable: true, value: FixtureLengthStream });
    const encoded = new Response("test", { headers: { "content-length": "4", "content-encoding": "gzip" } });
    assert.equal(finalizeMaterialFileResponse(fixture, encoded), encoded);
    const denied = new Response("denied", {status: 401, headers: {"content-length":"6"}});
    assert.equal(finalizeMaterialFileResponse(fixture, denied), denied);
    const response = new Response("test", {
      status: 206,
      headers: { "content-length": "4", "content-range": "bytes 2-5/8", "transfer-encoding": "chunked" },
    });
    assert.equal(finalizeMaterialFileResponse(alternative, response), response);
    const result = finalizeMaterialFileResponse(fixture, response);
    assert.notEqual(result, response);
    assert.equal(await result.text(), "test");
    assert.equal(result.status, 206);
    assert.equal(result.headers.get("content-length"), "4");
    assert.equal(result.headers.get("content-range"), "bytes 2-5/8");
    assert.equal(result.headers.get("transfer-encoding"), null);
    assert.deepEqual(lengths, [4]);
  } finally {
    if (restore) Object.defineProperty(globalThis, "FixedLengthStream", restore);
    else Reflect.deleteProperty(globalThis, "FixedLengthStream");
  }
});
