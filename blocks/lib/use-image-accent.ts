/**
 * Sample a ring/wash accent from a photo when the author omits `accent`.
 * Chroma-weighted average with an edge bias — matches the 1px accent ring.
 * Docs: https://airflib.com/docs/lib#use-image-accent
 */
"use client";

import { useEffect, useState } from "react";

const SAMPLE_SIZE = 64;
const EDGE_PX = 6;
const BYTES_PER_PIXEL = 4;
const ALPHA_INDEX = 3;
const ALPHA_MIN = 16;
const LUMA_MIN = 28;
const CHANNEL_MAX = 255;
const EDGE_WEIGHT = 2.2;
const CHROMA_BASE = 0.25;
const CHROMA_GAIN = 1.5;
const FALLBACK_ACCENT = "#6e7782";
const HUE_SECTORS = 6;
const HUE_GREEN_OFFSET = 2;
const HUE_BLUE_OFFSET = 4;
const DEG_PER_TURN = 360;
const DEG_PER_SECTOR = 60;
const SAT_BOOST = 1.2;
const SAT_FLOOR = 0.04;
const VALUE_MAX = 0.78;
const VALUE_MIN = 0.38;
const HEX_RADIX = 16;
const HEX_PAD = 2;

/** The sampled accent of each item that has a photo and no `accent` of its own, by item id. */
export function useImageAccents(
  items: readonly { id: string; image?: string; accent?: string }[],
): Readonly<Record<string, string>> {
  const [map, setMap] = useState<Record<string, string>>({});
  // Keyed by what needs sampling (id and photo), so an equal list in a new array fetches nothing.
  const needKey = items
    .flatMap((item) => (item.image && !item.accent ? [`${item.id}\t${item.image}`] : []))
    .join("\n");

  useEffect(() => {
    let cancelled = false;
    const need =
      needKey === "" ? [] : needKey.split("\n").map((line) => line.split("\t"));
    if (need.length === 0) {
      setMap({});
      return;
    }
    void Promise.all(
      need.map(
        async ([id = "", src = ""]) => [id, await sampleAccentFromImage(src)] as const,
      ),
    ).then((entries) => {
      if (!cancelled) setMap(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [needKey]);

  return map;
}

/** Average a photo into a saturated hex suitable for the card ring. */
export async function sampleAccentFromImage(src: string): Promise<string> {
  if (typeof window === "undefined") return FALLBACK_ACCENT;
  try {
    const bitmap = await loadBitmap(src);
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return FALLBACK_ACCENT;
    ctx.drawImage(bitmap, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    if ("close" in bitmap) bitmap.close();
    const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    let redSum = 0;
    let greenSum = 0;
    let blueSum = 0;
    let weightSum = 0;
    for (let y = 0; y < SAMPLE_SIZE; y++) {
      for (let x = 0; x < SAMPLE_SIZE; x++) {
        const offset = (y * SAMPLE_SIZE + x) * BYTES_PER_PIXEL;
        const red = data[offset] ?? 0;
        const green = data[offset + 1] ?? 0;
        const blue = data[offset + 2] ?? 0;
        const alpha = data[offset + ALPHA_INDEX] ?? 0;
        if (alpha < ALPHA_MIN) continue;
        const channelMax = Math.max(red, green, blue);
        const channelMin = Math.min(red, green, blue);
        if (channelMax < LUMA_MIN) continue;
        const chroma = (channelMax - channelMin) / CHANNEL_MAX;
        const edgeDist = Math.min(x, y, SAMPLE_SIZE - 1 - x, SAMPLE_SIZE - 1 - y);
        const edgeMul = edgeDist <= EDGE_PX ? EDGE_WEIGHT : 1;
        const weight = (CHROMA_BASE + chroma * CHROMA_GAIN) * edgeMul;
        redSum += red * weight;
        greenSum += green * weight;
        blueSum += blue * weight;
        weightSum += weight;
      }
    }
    if (weightSum === 0) return FALLBACK_ACCENT;
    return toAccentHex(redSum / weightSum, greenSum / weightSum, blueSum / weightSum);
  } catch {
    return FALLBACK_ACCENT;
  }
}

async function loadBitmap(src: string): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    const response = await fetch(src);
    const blob = await response.blob();
    return createImageBitmap(blob);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error("image"));
    };
    img.src = src;
  });
}

function toAccentHex(red: number, green: number, blue: number): string {
  const redNorm = red / CHANNEL_MAX;
  const greenNorm = green / CHANNEL_MAX;
  const blueNorm = blue / CHANNEL_MAX;
  const channelMax = Math.max(redNorm, greenNorm, blueNorm);
  const channelMin = Math.min(redNorm, greenNorm, blueNorm);
  const delta = channelMax - channelMin;
  let hue = 0;
  if (delta !== 0) {
    if (channelMax === redNorm) hue = ((greenNorm - blueNorm) / delta) % HUE_SECTORS;
    else if (channelMax === greenNorm) {
      hue = (blueNorm - redNorm) / delta + HUE_GREEN_OFFSET;
    } else hue = (redNorm - greenNorm) / delta + HUE_BLUE_OFFSET;
  }
  hue = (hue * DEG_PER_SECTOR + DEG_PER_TURN) % DEG_PER_TURN;
  let sat = channelMax === 0 ? 0 : delta / channelMax;
  let value = channelMax;
  sat = Math.min(1, sat * SAT_BOOST + SAT_FLOOR);
  value = Math.min(VALUE_MAX, Math.max(VALUE_MIN, value));
  const chroma = value * sat;
  const secondary = chroma * (1 - Math.abs(((hue / DEG_PER_SECTOR) % 2) - 1));
  const match = value - chroma;
  const sector = Math.floor(hue / DEG_PER_SECTOR) % HUE_SECTORS;
  const rgbBySector: readonly (readonly [number, number, number])[] = [
    [chroma, secondary, 0],
    [secondary, chroma, 0],
    [0, chroma, secondary],
    [0, secondary, chroma],
    [secondary, 0, chroma],
    [chroma, 0, secondary],
  ];
  const [outRed, outGreen, outBlue] = rgbBySector[sector] ?? [chroma, 0, secondary];
  return `#${toHex(outRed + match)}${toHex(outGreen + match)}${toHex(outBlue + match)}`;
}

function toHex(channel: number): string {
  return Math.round(channel * CHANNEL_MAX)
    .toString(HEX_RADIX)
    .padStart(HEX_PAD, "0");
}
