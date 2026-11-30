import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bot, CheckCircle2, FileText, Lightbulb, RotateCcw, Sprout } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import ErrorBoundary from '../components/ErrorBoundary';
import AssistantChat from '../components/AssistantChat';
import ReadAloud from '../components/ReadAloud';
import Spinner from '../components/Spinner';
import { InstructionsPanel, ObservationsPanel, Panel, QuizPanel, ResultsPanel, SaveStatus } from '../components/workspace/Panels';
import { useAuth } from '../context/AuthContext';
import useAsync from '../hooks/useAsync';
import useAutosave from '../hooks/useAutosave';
import { useI18n } from '../context/I18nContext';
import useContentLang from '../hooks/useContentLang';
import { getErrorMessage } from '../services/api';
import { labService } from '../services/labService';
import * as repo from '../offline/repository';
import { registerFlush } from '../offline/flushRegistry';
import { getSimulation } from '../simulations/registry';

const MAX_OBSERVATIONS = 60; // same limit as the server

const clean = (o) => ({ label: o.label, value: o.value, unit: o.unit || '', ...(o.data ? { data: o.data } : {}), ...(o.recordedAt ? { recordedAt: o.recordedAt } : {}) });

export default function Workspace() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [lang] = useContentLang();
  const [creating, setCreating] = useState(false);
  const isStudent = user.role === 'student';

  const expState = useAsync(() => labService.experiment(slug, lang), [slug, lang]);
  const exp = expState.data;

  const [hydrated, setHydrated] = useState(!isStudent);
  const [loadError, setLoadError] = useState('');
  const [observations, setObservations] = useState([]);
  const [result, setResult] = useState('');
  const [resultEdited, setResultEdited] = useState(false);
  const [stepsDone, setStepsDone] = useState(() => new Set());
  const [resetKey, setResetKey] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [quizScore, setQuizScore] = useState(null);
  const [finishing, setFinishing] = useState(false);
  const [finishMsg, setFinishMsg] = useState({ type: '', text: '' });
  const [conflicts, setConflicts] = useState([]);
  const obsRef = useRef([]);
  const seconds = useRef(0);
  const started = useRef(false);

  const setObs = useCallback((next) => { obsRef.current = next; setObservations(next); }, []);

  // Restore the student's work. Offline-first: the copy on this device and the server's copy are reconciled (offline/repository.js);
  // with no connection the experiment simply opens from the device. This also starts the experiment on the server when online.
  useEffect(() => {
    if (!isStudent || !exp || started.current) return;
    started.current = true;
    repo.openProgress(user, exp)
      .then(({ local }) => {
        const d = local.doc;
        setObs((d.observations || []).map(clean));
        if (d.result) { setResult(d.result); setResultEdited(true); }
        setStepsDone(new Set(d.parameters?.stepsDone || []));
        seconds.current = d.timeSpentSeconds || 0;
        setCompleted(d.status === 'completed');
        if (typeof d.quizScore === 'number') setQuizScore(d.quizScore);
        setConflicts(local.conflicts || []);
        setHydrated(true);
      })
      .catch((err) => { setLoadError(getErrorMessage(err)); setHydrated(true); });
  }, [isStudent, exp, setObs, user]);

  // time on task (counts only while the tab is visible)
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') seconds.current += 1; }, 1000);
    return () => clearInterval(id);
  }, []);

  const sim = exp ? getSimulation(exp.simulationKey) : null;
  const analysis = useMemo(() => (sim ? sim.analyse(observations) : { calculations: [], result: '' }), [sim, observations]);
  const min = exp?.minObservations ?? 3;

  // keep the conclusion in step with the data until the student writes their own
  useEffect(() => { if (!resultEdited) setResult(analysis.result); }, [analysis.result, resultEdited]);

  const record = useCallback((obs) => {
    if (obsRef.current.length >= MAX_OBSERVATIONS) return { ok: false, reason: 'limit' };
    if (obsRef.current.some((o) => o.label === obs.label)) return { ok: false, reason: 'duplicate' };
    setObs([...obsRef.current, { ...obs, unit: obs.unit ?? '', recordedAt: new Date().toISOString() }]);
    return { ok: true };
  }, [setObs]);
  const remove = (label) => setObs(obsRef.current.filter((o) => o.label !== label));
  const toggleStep = (i) => setStepsDone((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });

  const payload = useMemo(() => ({
    observations: observations.map(clean),
    calculations: analysis.calculations,
    result,
    parameters: { stepsDone: [...stepsDone].sort((a, b) => a - b) },
  }), [observations, analysis.calculations, result, stepsDone]);

  const autosaveOn = isStudent && hydrated && !loadError && !!exp;
  const { status, flush } = useAutosave({
    enabled: autosaveOn,
    payload,
    // written to this device FIRST (and queued for the server), so a dead connection never loses work
    save: (body) => repo.saveProgress(user, exp, { ...body, timeSpentSeconds: Math.min(86400, seconds.current) }),
  });
  useEffect(() => (autosaveOn ? registerFlush(flush) : undefined), [autosaveOn, flush]);

  const finish = async () => {
    setFinishing(true);
    setFinishMsg({ type: '', text: '' });
    try {
      if (!(await flush())) throw new Error('save');
      const res = await repo.completeProgress(user, exp, { quizScore: quizScore === null ? undefined : quizScore, min });
      if (res.rejected) {
        setCompleted(false);
        setFinishMsg({ type: 'error', text: res.rejected.message });
        return;
      }
      setCompleted(true);
      setFinishMsg({
        type: 'success',
        text: res.pending
          ? t('ws.completedOffline', 'Experiment completed and saved on this device. It will be sent to your teacher as soon as you are back online.')
          : t('ws.completedMsg', 'Experiment completed. Well done! Your teacher can now see your observations.'),
      });
    } catch (err) {
      setFinishMsg({ type: 'error', text: err.message === 'save' ? t('ws.saveFailed', 'Your work could not be saved. Check your connection and try again.') : getErrorMessage(err) });
    } finally {
      setFinishing(false);
    }
  };

  const createRecord = async () => {
    setCreating(true);
    try {
      const rec = await repo.ensureRecord(user, exp, lang);
      navigate(`/records/${rec.id}`);
    } catch (err) {
      setFinishMsg({ type: 'error', text: getErrorMessage(err) });
      setCreating(false);
    }
  };

  const api = useMemo(() => ({ record, observations, readOnly: !isStudent }), [record, observations, isStudent]);

  if (expState.loading && !exp) return <Spinner />;
  if (expState.error) return <div className="space-y-4"><Alert>{expState.error}</Alert><Link to="/experiments" className="btn-secondary">{t('details.backLibrary', 'Back to the library')}</Link></div>;
  if (!exp) return null;
  const c = exp.content;
  const Sim = sim?.component;
  const enough = observations.length >= min;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-sm text-slate-500"><Link to={`/experiments/${exp.slug}`} className="inline-flex items-center gap-1 hover:underline"><ArrowLeft size={14} aria-hidden="true" /> {c.title}</Link> / {t('ws.lab', 'Lab')}</p>
          <h1 className="text-2xl font-semibold text-slate-900">{c.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{c.objective}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SaveStatus status={status} readOnly={!isStudent} onRetry={flush} />
        </div>
      </div>

      {!isStudent && <Alert type="success">{t('ws.teacherPreview', 'Teacher preview: you can try the simulation, but nothing is saved or reported.')}</Alert>}
      {loadError && <Alert>{t('ws.loadFailed', 'We could not load your saved work ({error}). To protect what you saved earlier, changes in this session will not be saved. Reload the page when you are online.', { error: loadError })}</Alert>}
      {conflicts.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-800" role="status">
          <span>{t('ws.conflictNote', 'Your result text was also changed on another device, and the newer version was kept. Your other text is not lost: "{text}"', { text: String(conflicts[conflicts.length - 1].clientValue ?? '').slice(0, 200) })}</span>
          <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => { repo.dismissProgressConflicts(user, exp.id); setConflicts([]); }}>{t('common.dismiss', 'Dismiss')}</button>
        </div>
      )}
      {completed && <Alert type="success">{t('ws.alreadyDone', 'You have completed this experiment. You can keep exploring, or improve your quiz score.')}</Alert>}

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <section className="card p-5" aria-label={t('ws.simulation', 'Simulation')}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">{t('ws.virtualLab', 'Virtual lab')}</h2>
              <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => setResetKey((k) => k + 1)}><RotateCcw size={14} aria-hidden="true" /> {t('ws.reset', 'Reset simulation')}</button>
            </div>
            {!hydrated ? <Spinner label={t('ws.loadingWork', 'Loading your saved work...')} /> : !Sim ? (
              <Alert>{t('ws.noSim', 'The simulation for this experiment ("{key}") is not available in this version of the app.', { key: exp.simulationKey })}</Alert>
            ) : (
              <ErrorBoundary key={resetKey} onReset={() => setResetKey((k) => k + 1)}>
                <Suspense fallback={<Spinner label={t('ws.loadingSim', 'Loading simulation...')} />}>
                  <Sim api={api} key={resetKey} />
                </Suspense>
              </ErrorBoundary>
            )}
          </section>

          <Panel id="ws-explain" title={t('details.explanation', 'Scientific explanation')} right={<span className="flex items-center gap-2"><ReadAloud id="ws-explain" items={[c.explanation]} label={t('details.listenExplain', 'Listen to the explanation')} /><Lightbulb size={18} className="text-lab-600" aria-hidden="true" /></span>}>
            <p className="leading-relaxed text-slate-700">{c.explanation}</p>
            {c.ruralContext && (
              <div className="mt-4 rounded-xl bg-lab-50 p-4 text-sm text-slate-700">
                <p className="mb-1 flex items-center gap-2 font-semibold text-lab-700"><Sprout size={16} aria-hidden="true" /> {t('details.rural', 'Science around you')}</p>
                {c.ruralContext}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6 xl:col-span-2">
          <InstructionsPanel steps={c.steps} done={stepsDone} onToggle={toggleStep} />
          <ObservationsPanel observations={observations} min={min} onRemove={remove} onClear={() => setObs([])} onAdd={record} readOnly={!isStudent} />
          <ResultsPanel calculations={analysis.calculations} result={result} suggestion={analysis.result} edited={resultEdited}
            onChange={(v) => { setResult(v); setResultEdited(true); }} onUseSuggestion={() => { setResult(analysis.result); setResultEdited(false); }} />
          <Panel id="ws-tutor" title={t('ws.tutor', 'Ask the AI tutor')} right={<Bot size={18} className="text-lab-600" aria-hidden="true" />}>
            <AssistantChat compact slug={exp.slug} content={c} observations={observations} calculations={analysis.calculations} />
          </Panel>
          {exp.quiz?.length > 0 && <QuizPanel quiz={exp.quiz} onScore={setQuizScore} disabled={false} />}

          {isStudent && (
            <Panel id="ws-finish" title={t('ws.finish', 'Finish the experiment')}>
              <p className="text-sm text-slate-600">
                {enough ? t('ws.enough', 'You have enough observations. Review your result, take the quiz if you like, then finish.') : t('ws.needMore', 'Record at least {min} observations to finish (you have {n}).', { min, n: observations.length })}
              </p>
              <Alert type={finishMsg.type === 'success' ? 'success' : 'error'}>{finishMsg.text}</Alert>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" disabled={!enough || finishing || !!loadError} onClick={finish}>
                  <CheckCircle2 size={16} aria-hidden="true" /> {finishing ? t('ws.finishing', 'Finishing...') : completed ? t('ws.update', 'Update my result') : t('ws.complete', 'Mark experiment complete')}
                </button>
                {completed && <button type="button" className="btn-secondary" disabled={creating} onClick={createRecord}><FileText size={16} aria-hidden="true" /> {creating ? t('records.creating', 'Creating...') : t('records.create', 'Create practical record')}</button>}
                <Link to="/assignments" className="btn-secondary">{t('ws.toAssignments', 'Go to assignments')}</Link>
              </div>
              {quizScore !== null && <p className="mt-2 text-xs text-slate-500">{t('ws.quizSaved', 'Quiz score that will be saved: {n}%', { n: quizScore })}</p>}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
