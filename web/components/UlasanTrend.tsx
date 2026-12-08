"use client";

import { useRef, useState } from "react";
import { ChartFooter, TABLE_CLASS, Tooltip } from "@/components/ChartTools";
import { CLASS_HEX, INK, LABEL_ID, LABELS, nf, pct } from "@/lib/fmt";
import { fmtDate } from "@/lib/ulasan/tanggal";
import type { TrendRow } from "@/lib/ulasan/analysis";
import { useWidth } from "@/lib/useWidth";

const FONT = "Plus Jakarta Sans, Arial, sans-serif";

/** Jarak garis bantu yang enak dibaca (1, 2, 5, 10, 20, 50, ...) dengan paling banyak 4 garis di atas nol. */
function niceStep(max: number): number {
  for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) if (max / (m * p) <= 4) return m * p;
}

/** Batang bertumpuk jumlah ulasan per nada per hari (atau per minggu). Periode kosong tetap diberi tempat. */
export default function UlasanTrend({ rows, weekly, filename }: { rows: TrendRow[]; weekly: boolean; filename: string }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const M = { l: 44, r: 12, t: 26, b: 34 };
  const plotH = 220;
  const H = M.t + plotH + M.b;
  const plotW = width - M.l - M.r;
  const band = plotW / rows.length;
  const total = (r: TrendRow) => r.negative + r.neutral + r.positive;
  const maxN = Math.max(1, ...rows.map(total));
  const step = niceStep(maxN);
  const ticks = Array.from({ length: Math.floor(maxN / step) + 1 }, (_, i) => i * step);
  const top = Math.max(maxN, ticks[ticks.length - 1]);
  const y = (v: number) => M.t + plotH * (1 - v / top);
  const barW = Math.max(2, Math.min(28, band * 0.72));
  const cx = (i: number) => M.l + band * (i + 0.5);
  // label sumbu x secukupnya supaya tidak bertumpuk
  const every = Math.max(1, Math.ceil(44 / band));
  const h = hover !== null ? rows[hover] : null;

  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {LABELS.map((l) => (
          <span key={l} className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: CLASS_HEX[l] }} aria-hidden />
            {LABEL_ID[l]}
          </span>
        ))}
      </div>
      <div ref={wrapRef} className="relative mt-3" onMouseLeave={() => setHover(null)}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${H}`}
          width={width}
          height={H}
          role="img"
          aria-label={`Jumlah ulasan per nada per ${weekly ? "minggu" : "hari"}`}
          data-testid="grafik-tren"
        >
          <rect x={0} y={0} width={width} height={H} fill={INK.surface} />
          <text x={M.l} y={14} fontFamily={FONT} fontSize={12} fill={INK.muted}>
            Jumlah ulasan per {weekly ? "minggu (mulai Senin)" : "hari"}
          </text>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.l} x2={width - M.r} y1={y(v)} y2={y(v)} stroke={INK.grid} strokeWidth={1} />
              <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontFamily={FONT} fontSize={11} fill={INK.muted}>
                {nf.format(v)}
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            let base = y(0);
            return (
              <g key={r.period} opacity={hover === null || hover === i ? 1 : 0.55}>
                {LABELS.map((l) => {
                  if (!r[l]) return null;
                  const hgt = (plotH * r[l]) / top;
                  base -= hgt;
                  return <rect key={l} x={cx(i) - barW / 2} y={base} width={barW} height={Math.max(0.5, hgt - (hgt > 3 ? 1 : 0))} fill={CLASS_HEX[l]} />;
                })}
              </g>
            );
          })}
          {rows.map((r, i) =>
            i % every === 0 ? (
              <text key={`x${r.period}`} x={cx(i)} y={H - M.b + 18} textAnchor="middle" fontFamily={FONT} fontSize={11} fill={INK.muted}>
                {r.label}
              </text>
            ) : null,
          )}
          {rows.map((r, i) => (
            <rect
              key={`hit${r.period}`}
              x={cx(i) - band / 2}
              y={M.t}
              width={band}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onClick={() => setHover(i)}
            />
          ))}
        </svg>
        {h && hover !== null && (
          <Tooltip x={cx(hover)} y={y(total(h))} width={width}>
            <p className="font-semibold">{weekly ? `Minggu ${fmtDate(h.period)}` : fmtDate(h.period)}</p>
            {LABELS.map((l) => (
              <p key={l}>
                {LABEL_ID[l]} {nf.format(h[l])}
                {total(h) ? ` (${pct(h[l] / total(h), 0)})` : ""}
              </p>
            ))}
            <p className="text-abu">{nf.format(total(h))} ulasan</p>
          </Tooltip>
        )}
      </div>
      <ChartFooter
        svgRef={svgRef}
        filename={filename}
        table={
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th>{weekly ? "Minggu mulai" : "Tanggal"}</th>
                <th className="text-right">Negatif</th>
                <th className="text-right">Netral</th>
                <th className="text-right">Positif</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {rows.map((r) => (
                <tr key={r.period}>
                  <td>{fmtDate(r.period)}</td>
                  <td className="text-right">{nf.format(r.negative)}</td>
                  <td className="text-right">{nf.format(r.neutral)}</td>
                  <td className="text-right">{nf.format(r.positive)}</td>
                  <td className="text-right">{nf.format(total(r))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />
    </div>
  );
}
