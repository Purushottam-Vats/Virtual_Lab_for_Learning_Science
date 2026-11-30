import { Check, Wifi } from 'lucide-react';
import { useT } from '../context/I18nContext';

// Plain-language list of what works without internet, shown inside the connection panel.
export default function OfflineHelp() {
  const t = useT();
  const works = [
    t('offhelp.w1', 'Open experiments you have already opened, and use the simulations'),
    t('offhelp.w2', 'Record observations and finish an experiment'),
    t('offhelp.w3', 'Write and edit your practical record'),
    t('offhelp.w4', 'Ask the AI tutor: you get saved hints'),
  ];
  const needs = [
    t('offhelp.n1', 'Logging in or creating an account'),
    t('offhelp.n2', 'Submitting a practical record to your teacher'),
    t('offhelp.n3', 'The dashboard, assignments, and your teacher\'s feedback'),
    t('offhelp.n4', 'Opening an experiment for the very first time'),
  ];
  return (
    <div className="space-y-3 text-xs text-slate-600">
      <div>
        <p className="mb-1 font-semibold text-slate-800">{t('offhelp.works', 'Works without internet')}</p>
        <ul className="space-y-1">{works.map((w) => <li key={w} className="flex gap-1.5"><Check size={14} className="mt-0.5 shrink-0 text-lab-600" aria-hidden="true" />{w}</li>)}</ul>
      </div>
      <div>
        <p className="mb-1 font-semibold text-slate-800">{t('offhelp.needs', 'Needs internet')}</p>
        <ul className="space-y-1">{needs.map((w) => <li key={w} className="flex gap-1.5"><Wifi size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />{w}</li>)}</ul>
      </div>
      <p>{t('offhelp.auto', 'Everything you do offline is saved on this device and sent automatically when the internet comes back.')}</p>
    </div>
  );
}
