import type { ReactNode } from 'react';

/** Pure-SVG charts — no chart library, no fabricated data. */

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({ slices, size = 148, centerLabel, centerValue }: {
  slices: DonutSlice[]; size?: number; centerLabel?: string; centerValue?: string;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 140 140" width={size} height={size} role="img"
        aria-label={slices.map(s => `${s.label}: ${s.value}`).join(', ') || 'No data'}>
        <circle cx="70" cy="70" r={radius} fill="none" strokeWidth="18"
          stroke="var(--bg-sunken)" />
        {total > 0 && slices.map(slice => {
          const fraction = slice.value / total;
          const dash = fraction * circumference;
          const element = (
            <circle key={slice.label} cx="70" cy="70" r={radius} fill="none"
              strokeWidth="18" stroke={slice.color}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)" />
          );
          offset += dash;
          return element;
        })}
        <text x="70" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--fg)">
          {centerValue ?? String(total)}
        </text>
        <text x="70" y="86" textAnchor="middle" fontSize="9" fill="var(--fg-muted)">
          {centerLabel ?? ''}
        </text>
      </svg>
      <ul className="min-w-0 space-y-1.5 text-xs">
        {slices.filter(s => s.value > 0).map(slice => (
          <li key={slice.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: slice.color }} aria-hidden="true" />
            <span className="truncate" style={{ color: 'var(--fg-muted)' }}>{slice.label}</span>
            <strong className="ml-auto" style={{ color: 'var(--fg)' }}>{slice.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HBarChart({ rows, max, format }: {
  rows: Array<{ label: string; value: number; hint?: string }>;
  max?: number; format?: (value: number) => string;
}) {
  const ceiling = Math.max(max ?? 0, ...rows.map(r => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map(row => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
            <span className="truncate font-medium" style={{ color: 'var(--fg)' }}>{row.label}</span>
            <span style={{ color: 'var(--fg-muted)' }}>{format ? format(row.value) : row.value}{row.hint ? ` · ${row.hint}` : ''}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full" style={{ background: 'var(--bg-sunken)' }}>
            <div className="h-2 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, (row.value / ceiling) * 100)}%`, background: 'var(--brand)' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StackedBar({ segments, totalLabel }: {
  segments: Array<{ label: string; value: number; color: string }>;
  totalLabel: string;
}) {
  const total = Math.max(1, segments.reduce((sum, s) => sum + s.value, 0));
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full" role="img"
        aria-label={`${totalLabel}: ${segments.map(s => `${s.label} ${s.value}`).join(', ')}`}
        style={{ background: 'var(--bg-sunken)' }}>
        {segments.map(segment => (
          <div key={segment.label} title={`${segment.label}: ${segment.value}`}
            style={{ width: `${(segment.value / total) * 100}%`, background: segment.color }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
        {segments.map(segment => (
          <span key={segment.label} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: segment.color }} aria-hidden="true" />
            {segment.label} <strong style={{ color: 'var(--fg)' }}>{segment.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export function StatTile({ label, value, hint, tone = 'brand', icon }: {
  label: string; value: string | number; hint?: string;
  tone?: 'brand' | 'ok' | 'warn' | 'danger'; icon?: ReactNode;
}) {
  const color = tone === 'ok' ? 'var(--ok)' : tone === 'warn' ? 'var(--warn)' : tone === 'danger' ? 'var(--danger)' : 'var(--brand)';
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>{label}</span>
        <span style={{ color }} aria-hidden="true">{icon}</span>
      </div>
      <div className="mt-1.5 text-2xl font-bold" style={{ color: 'var(--fg)' }}>{value}</div>
      {hint && <p className="mt-0.5 text-[11px]" style={{ color: 'var(--fg-faint)' }}>{hint}</p>}
    </div>
  );
}

