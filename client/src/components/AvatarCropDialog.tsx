import { useEffect, useRef, useState } from "react";
import { Check, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";

type AvatarCropDialogProps = {
  file: File | null;
  /** Output size in pixels (square). */
  size?: number;
  onCancel: () => void;
  onCropped: (file: File) => void;
};

/**
 * Lightweight square crop: drag to pan, slider to zoom, exported as WebP via canvas.
 * No external dependency so it works everywhere the app does.
 */
export function AvatarCropDialog({ file, size = 512, onCancel, onCropped }: AvatarCropDialogProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const preview = 288;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { setImage(img); setZoom(1); setOffset({ x: 0, y: 0 }); };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Base scale makes the shorter side fill the crop square; zoom multiplies it.
  const baseScale = image ? preview / Math.min(image.width, image.height) : 1;
  const scale = baseScale * zoom;

  const clampOffset = (next: { x: number; y: number }) => {
    if (!image) return next;
    const w = image.width * scale;
    const h = image.height * scale;
    const maxX = Math.max(0, (w - preview) / 2);
    const maxY = Math.max(0, (h - preview) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, next.x)), y: Math.min(maxY, Math.max(-maxY, next.y)) };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, preview, preview);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, (preview - w) / 2 + offset.x, (preview - h) / 2 + offset.y, w, h);
  }, [image, scale, offset]);

  useEffect(() => { setOffset(current => clampOffset(current)); }, [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = () => {
    if (!image) return;
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    const ratio = size / preview;
    const w = image.width * scale * ratio;
    const h = image.height * scale * ratio;
    ctx.drawImage(image, ((preview - image.width * scale) / 2 + offset.x) * ratio, ((preview - image.height * scale) / 2 + offset.y) * ratio, w, h);
    out.toBlob(blob => {
      if (!blob) return;
      onCropped(new File([blob], `avatar-${Date.now()}.webp`, { type: "image/webp" }));
    }, "image/webp", 0.9);
  };

  if (!file) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Crop profile photo">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#101510] p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-lime-300">Profile photo</p>
            <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.03em]">Crop your photo</h3>
          </div>
          <button type="button" onClick={onCancel} aria-label="Cancel" className="grid h-9 w-9 place-items-center rounded-xl text-white/50 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 flex justify-center">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black" style={{ width: preview, height: preview }}>
            <canvas
              ref={canvasRef}
              width={preview}
              height={preview}
              className="cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); setDragging({ x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y }); }}
              onPointerMove={event => { if (dragging) setOffset(clampOffset({ x: dragging.ox + (event.clientX - dragging.x), y: dragging.oy + (event.clientY - dragging.y) })); }}
              onPointerUp={() => setDragging(null)}
              onPointerCancel={() => setDragging(null)}
            />
            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-lime-300/50" />
            <div className="pointer-events-none absolute inset-0 rounded-full ring-[999px] ring-black/45" />
          </div>
        </div>
        <label className="mt-4 flex items-center gap-3 text-xs text-white/60">
          <ZoomIn className="h-4 w-4 text-white/40" />
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={event => setZoom(Number(event.target.value))} className="w-full accent-lime-300" aria-label="Zoom" />
        </label>
        <p className="mt-2 text-[11px] text-white/35">Drag to reposition. The circle shows how the photo appears across the arena.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} className="text-white/60 hover:text-white">Cancel</Button>
          <Button type="button" onClick={confirm} disabled={!image} className="bg-lime-300 text-black hover:bg-lime-200"><Check className="mr-2 h-4 w-4" /> Use photo</Button>
        </div>
      </div>
    </div>
  );
}
