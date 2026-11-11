import { describe, it, expect } from 'vitest';
import { AdbSync } from './sync';
import type { AdbSession } from './session';

function header(id: string, arg: number): Uint8Array {
  const out = new Uint8Array(8);
  for (let i = 0; i < 4; i++) out[i] = id.charCodeAt(i);
  new DataView(out.buffer).setUint32(4, arg, true);
  return out;
}

/** Fake session whose sync stream answers RECV with the given payload split into DATA chunks */
function fakeSession(payload: Uint8Array, chunkSize = 64 * 1024): AdbSession {
  return {
    async openStream() {
      let dataCb: (chunk: Uint8Array) => void = () => {};
      let answered = false;
      return {
        onData(cb: (chunk: Uint8Array) => void) {
          dataCb = cb;
          return () => {};
        },
        onClose() {
          return () => {};
        },
        async write() {
          if (answered) return;
          answered = true;
          queueMicrotask(() => {
            for (let off = 0; off < payload.length; off += chunkSize) {
              const chunk = payload.subarray(off, off + chunkSize);
              dataCb(header('DATA', chunk.length));
              dataCb(chunk);
            }
            dataCb(header('DONE', 0));
          });
        },
        async close() {},
      };
    },
  } as unknown as AdbSession;
}

function makePayload(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i++) bytes[i] = i % 251;
  return bytes;
}

describe('AdbSync pull', () => {
  it('streams chunks without assembling them', async () => {
    const payload = makePayload(200 * 1024 + 17);
    const sizes: number[] = [];
    const total = await new AdbSync(fakeSession(payload)).pullChunks('/f', (c) => {
      sizes.push(c.length);
    });
    expect(total).toBe(payload.length);
    expect(sizes).toEqual([65536, 65536, 65536, 8209]);
  });

  it('pullBlob reproduces the file byte for byte', async () => {
    const payload = makePayload(300 * 1024);
    const blob = await new AdbSync(fakeSession(payload)).pullBlob('/f', 'video/mp4');
    expect(blob.type).toBe('video/mp4');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(payload);
  });

  it('pullToWritable writes everything and closes the stream', async () => {
    const payload = makePayload(150 * 1024);
    const written: Uint8Array[] = [];
    let closed = false;
    const writable = {
      async write(b: Uint8Array) {
        written.push(b);
      },
      async close() {
        closed = true;
      },
      async abort() {},
    } as unknown as FileSystemWritableFileStream;

    await new AdbSync(fakeSession(payload)).pullToWritable('/f', writable);
    expect(closed).toBe(true);
    expect(new Uint8Array(await new Blob(written as BlobPart[]).arrayBuffer())).toEqual(payload);
  });
});
