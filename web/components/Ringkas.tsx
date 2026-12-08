"use client";

// Kartu angka dan bar komposisi nada, dipakai halaman pantau ulasan dan cek massal.

import { CLASS_HEX, INK, LABEL_ID, LABELS, pct, type Label } from "@/lib/fmt";
import { useWidth } from "@/lib/useWidth";

export function Stat({ k, v, s, dot }: { k: string; v: string; s: string; dot?: string }) {
  return (
    <div className="poster rounded-xl border-2 border-aspal bg-white p-4">
      <p className="kicker kicker-garis flex items-center gap-2 text-abu">
        {dot && <span className="h-2.5 w-2.5 rounded-full" style={{ background: dot }} aria-hidden />}
        {k}
      </p>
      <p className="display mt-3 text-4xl sm:text-5xl">
        <span className="angka">{v}</span>
      </p>
      <p className="mt-1 text-xs text-abu">{s}</p>
    </div>
  );
}

export function StackBar({ counts }: { counts: Record<Label, number> }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const total = LABELS.reduce((s, l) => s + counts[l], 0) || 1;
  const H = 36;
  const gapPx = 2;
  const parts = LABELS.filter((l) => counts[l] > 0);
  const usable = width - gapPx * (parts.length - 1);
  const widths = parts.map((l) => (counts[l] / total) * usable);
  const offsets = widths.map((_, i) => widths.slice(0, i).reduce((s, w) => s + w, 0) + gapPx * i);
  return (
    <div ref={ref} className="mt-4">
      <svg viewBox={`0 0 ${width} ${H}`} width={width} height={H} role="img" aria-label="Komposisi negatif, netral, positif">
        {parts.map((l, i) => {
          const x = offsets[i];
          const w = widths[i];
          const r = Math.min(4, w / 2);
          const first = i === 0;
          const lastPart = i === parts.length - 1;
          const d = `M${x + (first ? r : 0)},0H${x + w - (lastPart ? r : 0)}${lastPart ? `Q${x + w},0 ${x + w},${r}V${H - r}Q${x + w},${H} ${x + w - r},${H}` : `V${H}`}H${x + (first ? r : 0)}${first ? `Q${x},${H} ${x},${H - r}V${r}Q${x},0 ${x + r},0` : `V0`}Z`;
          return (
            <g key={l}>
              <path d={d} fill={CLASS_HEX[l]} />
              {w > 54 && (
                <text
                  x={x + w / 2}
                  y={H / 2 + 4}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill={l === "neutral" ? INK.primary : INK.surface}
                  fontFamily="Plus Jakarta Sans, Arial, sans-serif"
                >
                  {pct(counts[l] / total, 0)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {LABELS.map((l) => (
          <span key={l} className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: CLASS_HEX[l] }} aria-hidden />
            {LABEL_ID[l]} {pct(counts[l] / total)}
          </span>
        ))}
      </div>
    </div>
  );
}
