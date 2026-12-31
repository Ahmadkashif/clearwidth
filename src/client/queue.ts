"use client";
/** Work that waits in this phone until the server has it. Each item is safe to send twice. */
export type Item = { key?: number; place: string; stop: string; check?: string; url: string; method: string; json?: Record<string, unknown>; photo?: Blob; error?: string };
let memory: Item[] = [], n = 0;
const open = () => new Promise<IDBDatabase | null>((done) => {
  try {
    const r = indexedDB.open("clearwidth", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("queue", { keyPath: "key", autoIncrement: true }); };
    r.onsuccess = () => done(r.result); r.onerror = () => done(null);
  } catch { done(null); }
});
async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  try { return await new Promise<T>((ok, no) => { const t = db.transaction("queue", mode), r = act(t.objectStore("queue")); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { db.close(); }
}
export async function add(item: Item): Promise<void> {
  const key = await run("readwrite", (s) => s.add(item)).catch(() => null);
  if (key === null) memory.push({ ...item, key: --n }); // Private windows and full phones: kept while the page is open.
}
export async function waiting(place: string): Promise<Item[]> {
  const kept = ((await run("readonly", (s) => s.getAll()).catch(() => null)) as Item[] | null) ?? [];
  return [...kept, ...memory].filter((i) => i.place === place);
}
export async function drop(key: number) { if (key < 0) memory = memory.filter((i) => i.key !== key); else await run("readwrite", (s) => s.delete(key)); }
export async function keep(item: Item) { if (item.key! < 0) memory = memory.map((i) => (i.key === item.key ? item : i)); else await run("readwrite", (s) => s.put(item)); }

export type Sent = { answer?: { check: string } & Record<string, unknown> };
/** Sends everything in order. Stops at the first item that could not reach the server, so nothing overtakes it. */
export async function flush(place: string, got: (item: Item, out: Sent) => void): Promise<"done" | "offline" | "signed out" | "later"> {
  for (const item of await waiting(place)) {
    if (item.error) continue;
    let res: Response;
    try {
      const body = item.photo ? new FormData() : JSON.stringify(item.json);
      if (body instanceof FormData) { body.set("file", item.photo!, "photo.jpg"); body.set("check", item.check!); }
      res = await fetch(item.url, { method: item.method, body, headers: item.photo ? undefined : { "content-type": "application/json" } });
    } catch { return "offline"; }
    if (res.status === 401) return "signed out";
    if (res.status >= 500 || res.status === 429) return "later";
    const out = await res.json().catch(() => ({}));
    if (res.ok) { await drop(item.key!); got(item, out as Sent); } else await keep({ ...item, error: (out as { error?: string }).error ?? "The server refused this." });
  }
  return "done";
}

/** Makes a photo small enough to send from a parking lot. This also leaves out where it was taken. */
export async function shrink(file: File): Promise<Blob> {
  let image: ImageBitmap;
  try { image = await createImageBitmap(file); } catch { throw new Error("We can't open that picture. Choose a JPEG or PNG photo."); }
  const by = Math.min(1, 1600 / Math.max(image.width, image.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(image.width * by)); c.height = Math.max(1, Math.round(image.height * by));
  const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(image, 0, 0, c.width, c.height); image.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("We can't open that picture."))), "image/jpeg", 0.82));
}
