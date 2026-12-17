import { LAST } from "./dex";

export const CLOUD = (import.meta.env?.VITE_ARCA_CLOUD as string | undefined) ?? "https://arca.hourofjoy.wiki";

export const STATUS = [
  "Finishing my dex", "Shiny hunting", "Looking for trades", "Living dex", "Nuzlocke", "Just started", "Breeding", "Raids",
  "Collecting balls", "Ribbons", "Catching them all again", "Taking a break",
];

export interface Card { code: string; name: string; pic: number }
export interface Profile extends Card { status: number[]; games: string[]; dex: string | null; at: string }
export interface View { me: Profile; friends: Profile[]; waiting: Card[]; asking: string[]; blocked: string[] }
export interface Mine { name: string; pic: number; status: number[]; games: string[] }

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(15));
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  return out.match(/.{4}/g)!.join("-");
}
export const cleanKey = (s: string) => {
  const k = s.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return k.length === 24 && [...k].every((c) => ALPHABET.includes(c)) ? k.match(/.{4}/g)!.join("-") : null;
};
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").slice(0, 8);

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function token(key: string) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(key.replace(/-/g, "")), "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("eff1gy-samle"), info: new TextEncoder().encode("friends v1") }, base, 256);
  return b64url(new Uint8Array(bits));
}

// two bits each for how many, then one for shiny
export function packDex(count: (n: number) => number, shiny: (n: number) => boolean) {
  const out = new Uint8Array(257 + 129);
  for (let n = 1; n <= LAST; n++) {
    out[(n - 1) >> 2] |= Math.min(2, count(n)) << (((n - 1) & 3) * 2);
    if (shiny(n)) out[257 + ((n - 1) >> 3)] |= 1 << ((n - 1) & 7);
  }
  return b64url(out);
}
export interface Dex { has: Set<number>; spare: Set<number>; shiny: Set<number> }
export function readDex(text: string | null): Dex {
  const has = new Set<number>(), spare = new Set<number>(), shiny = new Set<number>();
  if (!text) return { has, spare, shiny };
  let bytes: string;
  try {
    bytes = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return { has, spare, shiny };
  }
  if (bytes.length !== 386) return { has, spare, shiny };
  for (let n = 1; n <= LAST; n++) {
    const v = (bytes.charCodeAt((n - 1) >> 2) >> (((n - 1) & 3) * 2)) & 3;
    if (v) has.add(n);
    if (v > 1) spare.add(n);
    if ((bytes.charCodeAt(257 + ((n - 1) >> 3)) >> ((n - 1) & 7)) & 1) shiny.add(n);
  }
  return { has, spare, shiny };
}

export class Gone extends Error {}

export function friendsApi(key: string, base = CLOUD) {
  const call = async (path: string, method = "GET", body?: unknown): Promise<View> => {
    let res: Response;
    try {
      res = await fetch(`${base}/v1/samle${path}`, { method, headers: { authorization: `Bearer ${await token(key)}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch {
      throw new Error("Couldn't reach the server");
    }
    const out = (await res.json().catch(() => ({}))) as View & { error?: string };
    if (res.status === 404 && path === "/me") throw new Gone("No profile with that key");
    if (!res.ok) throw new Error(out.error ?? `The server said ${res.status}`);
    return out;
  };
  return {
    me: () => call("/me"),
    save: (mine: Mine & { dex?: string }) => call("/me", "PUT", mine),
    ask: (code: string) => call("/ask", "POST", { code }),
    answer: (code: string, yes: boolean) => call("/answer", "POST", { code, yes }),
    drop: (code: string) => call("/drop", "POST", { code }),
    block: (code: string) => call("/block", "POST", { code }),
    forget: () => call("/me", "DELETE"),
  };
}
