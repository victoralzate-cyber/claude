import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';

/** Draw-to-sign canvas (mouse, touch, pen). Calls onChange with a PNG data URL, or null when cleared. */
export function SignaturePad({ onChange, clearLabel = 'Borrar', hint = 'Firma aquí con tu dedo o el mouse' }: { onChange: (png: string | null) => void; clearLabel?: string; hint?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const strokes = useRef(0);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = ref.current!;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const resize = () => {
      const r = c.getBoundingClientRect();
      c.width = r.width * ratio; c.height = r.height * ratio;
      const ctx = c.getContext('2d')!;
      ctx.scale(ratio, ratio); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.4; ctx.strokeStyle = '#03002e';
      strokes.current = 0; setEmpty(true); onChange(null);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = (e: React.PointerEvent) => { e.preventDefault(); ref.current!.setPointerCapture(e.pointerId); drawing.current = true; const [x, y] = pos(e); const ctx = ref.current!.getContext('2d')!; ctx.beginPath(); ctx.moveTo(x, y); };
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; const [x, y] = pos(e); const ctx = ref.current!.getContext('2d')!; ctx.lineTo(x, y); ctx.stroke(); strokes.current++; };
  const up = () => {
    if (!drawing.current) return; drawing.current = false;
    if (strokes.current > 8) { setEmpty(false); onChange(ref.current!.toDataURL('image/png')); }
  };
  const clear = () => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); strokes.current = 0; setEmpty(true); onChange(null); };

  return (
    <div>
      <div className="relative rounded-xl border-2 border-dashed border-stone-300 bg-white">
        <canvas ref={ref} className="block h-40 w-full cursor-crosshair touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} aria-label={hint} />
        {empty && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-stone-400">{hint}</span>}
        <span className="pointer-events-none absolute right-6 bottom-8 left-6 border-b border-stone-300" />
      </div>
      <button type="button" onClick={clear} className="mt-2 flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><Eraser className="size-4" />{clearLabel}</button>
    </div>
  );
}
