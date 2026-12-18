/**
 * Reading WhatsApp exports: plain .txt or the .zip WhatsApp produces ("Export chat" -> "Attach media" or not).
 * Works in a worker or the main thread.
 */
import { unzipSync, strFromU8 } from "fflate";
import { titleFromFilename } from "./parser";

export interface ReadExport {
  text: string;
  title?: string;
  /** media files found next to the chat in the zip (names only) */
  mediaFiles: string[];
}

function isZip(u8: Uint8Array): boolean {
  return u8.length > 4 && u8[0] === 0x50 && u8[1] === 0x4b && (u8[2] === 3 || u8[2] === 5 || u8[2] === 7);
}

export function decodeText(u8: Uint8Array): string {
  // UTF-16 with BOM (rare, some Windows tools re-save exports like that)
  if (u8.length >= 2 && u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder("utf-16le").decode(u8.subarray(2));
  if (u8.length >= 2 && u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder("utf-16be").decode(u8.subarray(2));
  if (typeof TextDecoder !== "undefined") {
    const t = new TextDecoder("utf-8", { fatal: false }).decode(u8);
    return t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
  }
  return strFromU8(u8);
}

function chatScore(name: string): number {
  const base = (name.split("/").pop() || name).toLowerCase();
  if (base.startsWith("._") || name.startsWith("__MACOSX")) return -1;
  if (!base.endsWith(".txt")) return -1;
  if (base === "_chat.txt") return 3;
  if (base.startsWith("whatsapp chat")) return 2;
  return 1;
}

export function readExport(buffer: ArrayBuffer | Uint8Array, fileName?: string): ReadExport {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (!isZip(u8)) {
    return { text: decodeText(u8), title: titleFromFilename(fileName), mediaFiles: [] };
  }
  const names: string[] = [];
  // first pass: list entries without inflating media
  let best: string | null = null;
  let bestScore = 0;
  const files = unzipSync(u8, {
    filter: (f) => {
      names.push(f.name);
      const s = chatScore(f.name);
      if (s > bestScore) {
        bestScore = s;
        best = f.name;
      }
      return s > 0;
    },
  });
  if (!best || !files[best]) throw new Error("This zip has no WhatsApp chat (.txt) inside.");
  const bestName = best as string;
  const inner = titleFromFilename(bestName);
  return {
    text: decodeText(files[bestName]),
    title: inner || titleFromFilename(fileName),
    mediaFiles: names.filter((n) => n !== bestName && !n.endsWith("/")),
  };
}
