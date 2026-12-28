import { useEffect, useRef } from "react";
import { img, type CartLine } from "./store";
import { odShot, odViews } from "@shared/prints";

/** Colors we know the catalog photo really shows. Anything not listed is treated as unknown, so we never pass off one color's photo as another. */
const SHOWN: Record<number, string> = { 9879602725146: "Red", 900001: "Black", 900002: "Black", 900003: "Black", 900005: "Black", 900006: "Black", 900007: "Purple Haze", 900008: "Purple Haze", 900009: "Black", 900010: "Black", 900011: "Navy" };
/** Products whose photo we can recolor faithfully, fabric only. */
const DYED = 9879602725146;
export const photoShows = (id: number, color?: string) => !color || SHOWN[id] === color;
export const shownColor = (id: number) => SHOWN[id] || "a cream hoodie";
export const canDye = (id: number) => id === DYED;

/** The real product photo with only the fabric recolored. Always labelled as a digital preview next to it. */
export function DyedPhoto({ hex, className = "" }: { hex: string; className?: string }) {
  const c = useRef<HTMLCanvasElement>(null), last = useRef(hex), dye = useRef<{ paint: (x: [number, number, number]) => void } | null>(null);
  last.current = hex;
  useEffect(() => { let off = false; import("@/film/dye").then(async ({ dyer, rgb }) => { if (off || !c.current) return; const d = await dyer(c.current, true, true); if (off) return; dye.current = { paint: d.paint }; d.paint(rgb(last.current)); }).catch(() => {}); return () => { off = true; }; }, []);
  useEffect(() => { import("@/film/dye").then(({ rgb }) => dye.current?.paint(rgb(hex))); }, [hex]);
  return <canvas ref={c} aria-hidden="true" className={className} />;
}

/** Bag and checkout thumbnail. When the photo isn't the picked color it goes neutral grey and the real color sits on top as a swatch. */
export function LineThumb({ l, w, className }: { l: CartLine; w: number; className: string }) {
  const color = l.attrs?.Color, same = photoShows(l.productId, color);
  // Off-Duty hoodies: the picked color, with its own print, made from the original artwork.
  if (color && odViews(l.productId, color)) return <img src={odShot(l.productId, color, "front", true)} alt={`Front in ${color}`} className={className} data-testid="img-line-color" />;
  return (
    <>
      <img src={img(l.image, w)} alt="" className={className} style={same ? undefined : { filter: "grayscale(1)", opacity: 0.6 }} />
      {!same && l.hex && <span className="absolute inset-x-0 bottom-0 h-[26%] border-t-2 border-white" style={{ background: l.hex }} title={color} data-testid="swatch-line-color" />}
    </>
  );
}
