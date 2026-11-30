import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Printer, RefreshCw, Save, Send, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import Modal from '../components/Modal';
import RecordDocument from '../components/RecordDocument';
import RecordStatus from '../components/RecordStatus';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import useAsync from '../hooks/useAsync';
import { getErrorMessage } from '../services/api';
import { labService } from '../services/labService';
import * as repo from '../offline/repository';
import { registerFlush } from '../offline/flushRegistry';
import useSyncState from '../offline/useSyncState';
import useOnlineStatus from '../hooks/useOnlineStatus';
import useAutosave from '../hooks/useAutosave';
import { SaveStatus } from '../components/workspace/Panels';
import { LANGS } from '../translations';
import { downloadRecordPdf } from '../utils/recordPdf';

const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const toForm = (r) => ({
  title: r.title,
  performedOn: r.performedOn ? new Date(r.performedOn).toISOString().slice(0, 10) : '',
  objective: r.sections.objective || '', introduction: r.sections.introduction || '',
  equipment: (r.sections.equipment || []).join('\n'), procedure: (r.sections.procedure || []).join('\n'),
  observations: (r.sections.observations || []).map((o) => ({ label: o.label, value: o.value, unit: o.unit || '' })),
  calculations: r.sections.calculations || '', result: r.sections.result || '', conclusion: r.sections.conclusion || '',
});

export default function RecordView() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t } = useI18n();
  const online = useOnlineStatus();
  const sync = useSyncState();
  // Students read and write through the device copy (works offline); teachers read from the server.
  const { data: loaded, loading, error, reload } = useAsync(() => (user.role === 'student' ? repo.getRecord(user, id) : labService.record(id)), [id]);
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState('');
  const [dialog, setDialog] = useState(null); // 'submit' | 'lab' | 'content'
  const [contentLang, setContentLang] = useState('en');
  const [review, setReview] = useState({ feedback: '', marks: '' });

  useEffect(() => { if (loaded) { setRecord(loaded); setForm(toForm(loaded)); setDirty(false); setContentLang(loaded.language); } }, [loaded]);

  const isStudent = user.role === 'student';
  const editable = isStudent && record?.status === 'draft';
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setDirty(true); };
  const setRow = (i, k, v) => { setForm((f) => ({ ...f, observations: f.observations.map((o, j) => (j === i ? { ...o, [k]: v } : o)) })); setDirty(true); };

  const payload = useMemo(() => form && ({
    title: form.title.trim(),
    performedOn: form.performedOn || undefined,
    sections: {
      objective: form.objective.trim(), introduction: form.introduction.trim(), equipment: lines(form.equipment), procedure: lines(form.procedure),
      observations: form.observations.filter((o) => o.label.trim() || o.value.trim()).map((o) => ({ label: o.label.trim(), value: o.value.trim(), unit: o.unit.trim() })),
      calculations: form.calculations.trim(), result: form.result.trim(), conclusion: form.conclusion.trim(),
    },
  }), [form]);

  const run = async (name, fn) => {
    setBusy(name);
    setMsg({ type: '', text: '' });
    try { await fn(); return true; } catch (err) { setMsg({ type: 'error', text: getErrorMessage(err) }); return false; } finally { setBusy(''); }
  };

  const save = async () => {
    if (!payload.title) { setMsg({ type: 'error', text: t('rec.needTitle', 'Give your record a title') }); return false; }
    if (payload.sections.observations.some((o) => !o.label)) { setMsg({ type: 'error', text: t('rec.needLabel', 'Every observation needs a name') }); return false; }
    return run('save', async () => {
      const updated = await repo.saveRecord(user, id, payload); // written to this device first, then sent when online
      setRecord(updated); setForm(toForm(updated)); setDirty(false);
      setMsg({ type: 'success', text: online ? t('rec.saved', 'Record saved.') : t('rec.savedDevice', 'Record saved on this device. It will be sent to the server when you are back online.') });
    });
  };

  // Typing is also saved to this device automatically (only while the form is valid; the Save button explains any problem).
  const valid = !!payload && !!payload.title && !payload.sections.observations.some((o) => !o.label);
  const { status: saveStatus, flush } = useAutosave({
    enabled: editable && !!payload,
    payload,
    save: async (body) => { if (valid) { const updated = await repo.saveRecord(user, id, body); setRecord(updated); setDirty(false); } },
  });
  useEffect(() => (editable ? registerFlush(async () => (valid ? flush() : false)) : undefined), [editable, valid, flush]);

  // After a background sync, refresh the notes about this record (conflicts, "not applied") without touching what is being typed.
  useEffect(() => {
    if (user.role !== 'student' || !record) return;
    repo.peekRecord(user, id).then((fresh) => { if (fresh) setRecord((r) => (r ? { ...r, id: fresh.id, version: fresh.version, status: fresh.status, local: fresh.local } : r)); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.lastSyncedAt]);

  const submit = async () => {
    setDialog(null);
    if (!(await save())) return;
    await run('submit', async () => {
      const res = await repo.submitRecord(user, id); // needs a connection: the server must hold your latest copy
      setRecord(res.record); setForm(toForm(res.record));
      setMsg({ type: 'success', text: res.assignmentSubmitted ? t('rec.submittedAssign', 'Submitted! Your teacher can now review it, and your assignment is handed in.') : t('rec.submitted', 'Submitted! Your teacher can now read it.') });
    });
  };

  const refresh = (source) => {
    setDialog(null);
    return run('refresh', async () => {
      const updated = await repo.refreshRecord(user, id, source === 'lab' ? { source } : { source, language: contentLang });
      setRecord(updated); setForm(toForm(updated)); setDirty(false);
      setMsg({ type: 'success', text: t('rec.refreshed', 'Updated from the experiment.') });
    });
  };

  const download = () => run('pdf', async () => {
    await downloadRecordPdf(record);
    labService.recordDownloaded(id).catch(() => {});
  });
  const print = () => { window.print(); labService.recordDownloaded(id).catch(() => {}); };

  const sendReview = () => {
    if (!review.feedback.trim()) { setMsg({ type: 'error', text: t('rec.needFeedback', 'Write some feedback for the student') }); return undefined; }
    const marks = review.marks === '' ? undefined : Number(review.marks);
    if (marks !== undefined && (Number.isNaN(marks) || marks < 0 || marks > 100)) { setMsg({ type: 'error', text: t('rec.marksRange', 'Marks must be between 0 and 100') }); return undefined; }
    return run('review', async () => {
      await labService.reviewAssignment(record.assignment, { feedback: review.feedback.trim(), marks });
      reload();
      setMsg({ type: 'success', text: t('rec.reviewed', 'Review saved.') });
    });
  };

  if (loading && !record) return <Spinner />;
  if (error) return <div className="space-y-4"><Alert>{error}</Alert><Link to={isStudent ? '/records' : '/teacher/students'} className="btn-secondary">{t('common.back', 'Back')}</Link></div>;
  if (!record || !form) return null;
  const isEnglish = record.language === 'en';

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <p className="mb-1 text-sm text-slate-500"><Link to={isStudent ? '/records' : '/teacher/students'} className="hover:underline">{isStudent ? t('nav.records', 'Practical records') : t('nav.students', 'Students')}</Link> / {record.title}</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-slate-900">{record.title}</h1>
          <RecordStatus status={record.status} />
        </div>
      </div>

      <div className="space-y-3 print:hidden">
        <Alert type={msg.type === 'success' ? 'success' : 'error'}>{msg.text}</Alert>
        {isStudent && record.local?.localOnly && <Alert type="success">{t('rec.localOnly', 'This record was created on this device. It will be added to your account as soon as you are online.')}</Alert>}
        {isStudent && record.local?.rejected && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
            <span>{t('rec.notApplied', 'The changes you made offline were not applied, because this record was already submitted. Your text is still shown here.')}</span>
            <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => { repo.dismissRecordRejection(user, id); setRecord((r) => ({ ...r, local: { ...r.local, rejected: null } })); }}>{t('common.dismiss', 'Dismiss')}</button>
          </div>
        )}
        {isStudent && (record.local?.conflicts || []).map((c) => (
          <div key={c.id} className="space-y-2 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-900" role="status">
            <p>{c.kind === 'server_newer'
              ? t('rec.conflictServer', 'The "{part}" part was changed on another device at the same time, and that newer version was kept. Your own text is shown below so that you can copy anything you need.', { part: c.section })
              : t('rec.conflictClient', 'The "{part}" part was also changed on another device. Your newer text was kept. The other text is shown below in case you need it.', { part: c.section })}</p>
            <textarea readOnly rows={3} className="input" aria-label={t('rec.conflictText', 'Text that was not used')} value={String(c.clientValue ?? c.serverValue ?? '')} />
            <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => { repo.dismissRecordConflict(user, id, c.id); setRecord((r) => ({ ...r, local: { ...r.local, conflicts: r.local.conflicts.filter((x) => x.id !== c.id) } })); }}>{t('common.dismiss', 'Dismiss')}</button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {isEnglish && <button type="button" className="btn-secondary" onClick={download} disabled={busy === 'pdf'}><Download size={16} aria-hidden="true" /> {busy === 'pdf' ? t('rec.preparing', 'Preparing...') : t('rec.download', 'Download PDF')}</button>}
          <button type="button" className="btn-secondary" onClick={print}><Printer size={16} aria-hidden="true" /> {t('rec.print', 'Print / Save as PDF')}</button>
        </div>
        {!isEnglish && <p className="text-xs text-slate-500">{t('rec.printNote', 'For Kannada and Hindi records, choose Print and then "Save as PDF" so that the letters are drawn correctly.')}</p>}
      </div>

      {editable ? (
        <>
          <form className="card space-y-5 p-6 print:hidden" onSubmit={(e) => { e.preventDefault(); save(); }} aria-label={t('rec.editForm', 'Edit practical record')} noValidate>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2"><label htmlFor="rc-title" className="label">{t('rec.title', 'Title')}</label><input id="rc-title" className="input" maxLength={150} value={form.title} onChange={set('title')} /></div>
              <div><label htmlFor="rc-date" className="label">{t('rec.date', 'Date performed')}</label><input id="rc-date" type="date" className="input" value={form.performedOn} onChange={set('performedOn')} /></div>
            </div>
            <div><label htmlFor="rc-obj" className="label">{t('rec.objective', 'Objective')}</label><textarea id="rc-obj" rows={2} className="input" maxLength={2000} value={form.objective} onChange={set('objective')} /></div>
            <div><label htmlFor="rc-intro" className="label">{t('rec.introduction', 'Introduction')}</label><textarea id="rc-intro" rows={4} className="input" maxLength={4000} value={form.introduction} onChange={set('introduction')} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="rc-eq" className="label">{t('rec.equipment', 'Required equipment')} <span className="font-normal text-slate-400">{t('rec.onePerLine', '(one per line)')}</span></label><textarea id="rc-eq" rows={5} className="input" value={form.equipment} onChange={set('equipment')} /></div>
              <div><label htmlFor="rc-proc" className="label">{t('rec.procedure', 'Procedure')} <span className="font-normal text-slate-400">{t('rec.onePerLine', '(one per line)')}</span></label><textarea id="rc-proc" rows={5} className="input" value={form.procedure} onChange={set('procedure')} /></div>
            </div>

            <fieldset>
              <legend className="label">{t('rec.observations', 'Observations')}</legend>
              <div className="space-y-2">
                {form.observations.map((o, i) => (
                  <div key={i} className="grid grid-cols-[1fr_7rem_5rem_auto] items-center gap-2">
                    <input className="input" aria-label={t('rec.obsName', 'Observation {n}', { n: i + 1 })} value={o.label} maxLength={100} onChange={(e) => setRow(i, 'label', e.target.value)} />
                    <input className="input" aria-label={t('rec.obsValue', 'Value {n}', { n: i + 1 })} value={o.value} maxLength={200} onChange={(e) => setRow(i, 'value', e.target.value)} />
                    <input className="input" aria-label={t('rec.obsUnit', 'Unit {n}', { n: i + 1 })} value={o.unit} maxLength={20} onChange={(e) => setRow(i, 'unit', e.target.value)} />
                    <button type="button" className="rounded p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('rec.removeRow', 'Remove observation {n}', { n: i + 1 })} onClick={() => { setForm((f) => ({ ...f, observations: f.observations.filter((_, j) => j !== i) })); setDirty(true); }}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                ))}
              </div>
              <button type="button" className="btn-secondary mt-2 !py-1.5 text-xs" onClick={() => { setForm((f) => ({ ...f, observations: [...f.observations, { label: '', value: '', unit: '' }] })); setDirty(true); }}><Plus size={14} aria-hidden="true" /> {t('rec.addRow', 'Add a row')}</button>
            </fieldset>

            <div><label htmlFor="rc-calc" className="label">{t('rec.calculations', 'Calculations')}</label><textarea id="rc-calc" rows={3} className="input" maxLength={4000} value={form.calculations} onChange={set('calculations')} /></div>
            <div><label htmlFor="rc-res" className="label">{t('rec.result', 'Result')}</label><textarea id="rc-res" rows={3} className="input" maxLength={2000} value={form.result} onChange={set('result')} /></div>
            <div>
              <label htmlFor="rc-conc" className="label">{t('rec.conclusion', 'Conclusion')} <span className="font-normal text-slate-400">{t('rec.writeOwn', '(write this in your own words)')}</span></label>
              <textarea id="rc-conc" rows={4} className="input" maxLength={3000} value={form.conclusion} onChange={set('conclusion')} />
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <button type="submit" className="btn-secondary" disabled={busy === 'save'}><Save size={16} aria-hidden="true" /> {busy === 'save' ? t('rec.saving', 'Saving...') : t('rec.save', 'Save changes')}</button>
              <button type="button" className="btn-primary" disabled={!!busy || !online} onClick={() => setDialog('submit')}><Send size={16} aria-hidden="true" /> {t('rec.submit', 'Submit to my teacher')}</button>
              <SaveStatus status={saveStatus} onRetry={flush} />
              {dirty && <span className="text-xs text-amber-700">{t('rec.unsaved', 'You have unsaved changes')}</span>}
              {!online && <span className="text-xs text-amber-700">{t('rec.submitOffline', 'Submitting needs an internet connection. Your record is saved on this device and will be here when you connect.')}</span>}
            </div>
          </form>

          <div className="card space-y-3 p-5 print:hidden">
            <h2 className="font-semibold text-slate-900">{t('rec.update', 'Update from the experiment')}</h2>
            {!online && <p className="text-xs text-slate-500">{t('rec.updateOffline', 'These buttons need an internet connection.')}</p>}
            <div className="flex flex-wrap items-end gap-3">
              <button type="button" className="btn-secondary !py-2" disabled={!online} onClick={() => setDialog('lab')}><RefreshCw size={16} aria-hidden="true" /> {t('rec.reloadLab', 'Reload my lab observations')}</button>
              <div>
                <label htmlFor="rc-lang" className="label">{t('rec.textLang', 'Language of the experiment text')}</label>
                <select id="rc-lang" className="input !py-2" value={contentLang} onChange={(e) => setContentLang(e.target.value)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
              </div>
              <button type="button" className="btn-secondary !py-2" disabled={!online} onClick={() => setDialog('content')}>{t('rec.reloadText', 'Reload the experiment text')}</button>
            </div>
          </div>
          <RecordDocument record={record} className="hidden print:block" />
        </>
      ) : (
        <div className="card print:border-0 print:shadow-none"><RecordDocument record={record} /></div>
      )}

      {!isStudent && record.status === 'submitted' && (
        <section className="card space-y-3 p-5 print:hidden" aria-label={t('rec.reviewTitle', 'Review this record')}>
          <h2 className="font-semibold text-slate-900">{t('rec.reviewTitle', 'Review this record')}</h2>
          {!record.assignment && <Alert>{t('rec.noAssignment', 'This record is not linked to one of your assignments, so it cannot be reviewed here.')}</Alert>}
          {record.assignment && (
            <>
              <div><label htmlFor="rv-fb" className="label">{t('rec.feedback', 'Feedback')}</label><textarea id="rv-fb" rows={3} maxLength={1000} className="input" value={review.feedback} onChange={(e) => setReview((r) => ({ ...r, feedback: e.target.value }))} /></div>
              <div className="max-w-xs"><label htmlFor="rv-marks" className="label">{t('rec.marksLabel', 'Marks (0-100, optional)')}</label><input id="rv-marks" type="number" min="0" max="100" className="input" value={review.marks} onChange={(e) => setReview((r) => ({ ...r, marks: e.target.value }))} /></div>
              <button type="button" className="btn-primary" disabled={busy === 'review'} onClick={sendReview}>{t('rec.saveReview', 'Save review')}</button>
            </>
          )}
        </section>
      )}

      {dialog === 'submit' && (
        <Modal title={t('rec.submitQ', 'Submit your practical record?')} onClose={() => setDialog(null)}
          footer={<><button type="button" className="btn-secondary" onClick={() => setDialog(null)}>{t('common.cancel', 'Cancel')}</button><button type="button" className="btn-primary" onClick={submit}>{t('rec.submitYes', 'Submit')}</button></>}>
          <p className="text-sm text-slate-600">{t('rec.submitHelp', 'After you submit, you cannot change the record. Make sure your conclusion is written in your own words.')}</p>
        </Modal>
      )}
      {dialog === 'lab' && (
        <Modal title={t('rec.reloadLabQ', 'Reload your lab observations?')} onClose={() => setDialog(null)}
          footer={<><button type="button" className="btn-secondary" onClick={() => setDialog(null)}>{t('common.cancel', 'Cancel')}</button><button type="button" className="btn-primary" onClick={() => refresh('lab')}>{t('rec.reload', 'Reload')}</button></>}>
          <p className="text-sm text-slate-600">{t('rec.reloadLabHelp', 'This replaces the observations, calculations and result in this record with the ones saved in the lab. Your conclusion is not changed.')}</p>
        </Modal>
      )}
      {dialog === 'content' && (
        <Modal title={t('rec.reloadTextQ', 'Reload the experiment text?')} onClose={() => setDialog(null)}
          footer={<><button type="button" className="btn-secondary" onClick={() => setDialog(null)}>{t('common.cancel', 'Cancel')}</button><button type="button" className="btn-primary" onClick={() => refresh('content')}>{t('rec.reload', 'Reload')}</button></>}>
          <p className="text-sm text-slate-600">{t('rec.reloadTextHelp', 'This replaces the title, objective, introduction, equipment and procedure with the standard text. Your observations and conclusion are not changed.')}</p>
        </Modal>
      )}
    </div>
  );
}
