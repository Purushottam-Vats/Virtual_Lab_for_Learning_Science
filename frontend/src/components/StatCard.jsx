export default function StatCard({ label, value, hint, tone = 'default' }) {
  const tones = { default: 'text-slate-900', warn: 'text-amber-600', good: 'text-lab-600', bad: 'text-red-600' };
  return (
    <div className="card p-5">
      <p className={`text-3xl font-semibold ${tones[tone]}`}>{value}</p>
      <p className="mt-1 text-sm text-slate-600">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
