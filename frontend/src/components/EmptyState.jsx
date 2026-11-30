export default function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
      {Icon && <Icon size={28} className="text-slate-400" aria-hidden="true" />}
      <p className="font-medium text-slate-800">{title}</p>
      {children && <p className="max-w-sm text-sm text-slate-500">{children}</p>}
    </div>
  );
}
