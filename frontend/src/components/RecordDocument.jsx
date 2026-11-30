import { translate } from '../translations';
import { formatDate } from '../utils/validation';

// The formatted, printable record. Headings use the RECORD's language (not the app's), so a Kannada record prints in Kannada.
export default function RecordDocument({ record, className = '' }) {
  const t = (key, fallback) => translate(record.language, key, fallback);
  const s = record.sections || {};
  const info = record.studentInfo || {};
  const Section = ({ n, title, children }) => (
    <section className="break-inside-avoid">
      <h2 className="mt-5 border-b border-blue-200 pb-1 text-base font-semibold text-blue-800">{n}. {title}</h2>
      <div className="mt-2 text-sm leading-relaxed text-slate-800">{children}</div>
    </section>
  );
  const Text = ({ value }) => <p className="whitespace-pre-line">{value || '-'}</p>;

  return (
    <article lang={record.language} className={`bg-white p-6 text-slate-900 sm:p-8 print:p-0 ${className}`} aria-label={record.title}>
      <p className="text-xs font-semibold tracking-widest text-slate-500">{t('recdoc.heading', 'PRACTICAL RECORD')}</p>
      <h2 className="mt-1 text-2xl font-bold">{record.title}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 border-y border-slate-200 py-3 text-sm">
        <div className="flex gap-2"><dt className="font-semibold">{t('recdoc.name', 'Name')}:</dt><dd>{info.name || '-'}</dd></div>
        <div className="flex gap-2"><dt className="font-semibold">{t('recdoc.class', 'Class')}:</dt><dd>{info.grade ? `${info.grade}${info.section || ''}` : '-'}</dd></div>
        <div className="flex gap-2"><dt className="font-semibold">{t('recdoc.school', 'School')}:</dt><dd>{info.school || '-'}</dd></div>
        <div className="flex gap-2"><dt className="font-semibold">{t('recdoc.date', 'Date performed')}:</dt><dd>{formatDate(record.performedOn)}</dd></div>
      </dl>

      <Section n={1} title={t('rec.objective', 'Objective')}><Text value={s.objective} /></Section>
      <Section n={2} title={t('rec.introduction', 'Introduction')}><Text value={s.introduction} /></Section>
      <Section n={3} title={t('rec.equipment', 'Required equipment')}>
        {(s.equipment || []).length ? <ul className="list-disc space-y-0.5 pl-5">{s.equipment.map((e, i) => <li key={i}>{e}</li>)}</ul> : '-'}
      </Section>
      <Section n={4} title={t('rec.procedure', 'Procedure')}>
        {(s.procedure || []).length ? <ol className="list-decimal space-y-1 pl-5">{s.procedure.map((p, i) => <li key={i}>{p}</li>)}</ol> : '-'}
      </Section>
      <Section n={5} title={t('rec.observations', 'Observations')}>
        {(s.observations || []).length ? (
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr className="bg-slate-100">{['#', t('recdoc.observation', 'Observation'), t('recdoc.value', 'Value'), t('recdoc.unit', 'Unit')].map((h) => <th key={h} className="border border-slate-300 px-2 py-1 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{s.observations.map((o, i) => <tr key={i}><td className="border border-slate-300 px-2 py-1">{i + 1}</td><td className="border border-slate-300 px-2 py-1">{o.label}</td><td className="border border-slate-300 px-2 py-1">{o.value}</td><td className="border border-slate-300 px-2 py-1">{o.unit}</td></tr>)}</tbody>
          </table>
        ) : '-'}
      </Section>
      <Section n={6} title={t('rec.calculations', 'Calculations')}><Text value={s.calculations} /></Section>
      <Section n={7} title={t('rec.result', 'Result')}><Text value={s.result} /></Section>
      <Section n={8} title={t('rec.conclusion', 'Conclusion')}><Text value={s.conclusion} /></Section>

      {record.teacherReview && (record.teacherReview.comment || record.teacherReview.marks != null) && (
        <Section n={9} title={t('recdoc.feedback', 'Teacher feedback')}>
          {record.teacherReview.marks != null && <p className="font-semibold">{t('recdoc.marks', 'Marks')}: {record.teacherReview.marks}</p>}
          <Text value={record.teacherReview.comment} />
        </Section>
      )}
      <div className="mt-14 flex justify-between text-xs text-slate-600">
        <span className="w-48 border-t border-slate-500 pt-1">{t('recdoc.studentSign', 'Student signature')}</span>
        <span className="w-48 border-t border-slate-500 pt-1 text-right">{t('recdoc.teacherSign', 'Teacher signature')}</span>
      </div>
    </article>
  );
}
