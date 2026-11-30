import { FlaskConical, Leaf, Zap } from 'lucide-react';

const ICONS = { zap: Zap, 'flask-conical': FlaskConical, leaf: Leaf };

export default function SubjectIcon({ name, size = 20, color, className = '' }) {
  const Icon = ICONS[name] || FlaskConical;
  return (
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${className}`} style={{ background: color || '#2563eb' }}>
      <Icon size={size} aria-hidden="true" />
    </span>
  );
}
