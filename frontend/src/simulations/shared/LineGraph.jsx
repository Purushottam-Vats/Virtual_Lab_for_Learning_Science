// Small dependency-free SVG scatter/line graph used by several simulations.
const M = { l: 48, r: 14, t: 14, b: 40 };

function ticks(max, n = 5) {
  return Array.from({ length: n + 1 }, (_, i) => (max * i) / n);
}

export default function LineGraph({
  title, xLabel, yLabel, xMax, yMax, points = [], lines = [], live = null, xDecimals = 1, yDecimals = 1, width = 380, height = 260,
}) {
  const w = width - M.l - M.r;
  const h = height - M.t - M.b;
  const sx = (x) => M.l + (x / xMax) * w;
  const sy = (y) => M.t + h - (y / yMax) * h;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={`${title}. ${points.length} recorded point${points.length === 1 ? '' : 's'}.`}>
      <rect x="0" y="0" width={width} height={height} rx="12" fill="#ffffff" />
      {ticks(xMax).map((t) => (
        <g key={`x${t}`}>
          <line x1={sx(t)} x2={sx(t)} y1={M.t} y2={M.t + h} stroke="#eef2f7" />
          <text x={sx(t)} y={M.t + h + 14} fontSize="10" textAnchor="middle" fill="#64748b">{t.toFixed(xDecimals)}</text>
        </g>
      ))}
      {ticks(yMax).map((t) => (
        <g key={`y${t}`}>
          <line x1={M.l} x2={M.l + w} y1={sy(t)} y2={sy(t)} stroke="#eef2f7" />
          <text x={M.l - 6} y={sy(t) + 3} fontSize="10" textAnchor="end" fill="#64748b">{t.toFixed(yDecimals)}</text>
        </g>
      ))}
      <line x1={M.l} x2={M.l + w} y1={M.t + h} y2={M.t + h} stroke="#94a3b8" />
      <line x1={M.l} x2={M.l} y1={M.t} y2={M.t + h} stroke="#94a3b8" />
      <text x={M.l + w / 2} y={height - 6} fontSize="11" textAnchor="middle" fill="#334155">{xLabel}</text>
      <text x="12" y={M.t + h / 2} fontSize="11" textAnchor="middle" fill="#334155" transform={`rotate(-90 12 ${M.t + h / 2})`}>{yLabel}</text>
      {lines.map((l, i) => (
        <line key={i} x1={sx(l.x1)} y1={sy(l.y1)} x2={sx(l.x2)} y2={sy(l.y2)} stroke={l.color || '#2563eb'} strokeWidth="2" strokeDasharray={l.dashed ? '5 4' : undefined} />
      ))}
      {points.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="4.5" fill={p.color || '#0d9488'} stroke="#fff" strokeWidth="1.5" />)}
      {live && <circle cx={sx(live.x)} cy={sy(live.y)} r="7" fill="none" stroke="#f59e0b" strokeWidth="2" />}
    </svg>
  );
}
