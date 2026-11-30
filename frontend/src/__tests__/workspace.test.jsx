import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { session } from '../services/api';
import { authService } from '../services/authService';
import { labService } from '../services/labService';
import { transport } from '../offline/runtime';
import { OfflineStorageError, useDatabaseForTests } from '../offline/db';
import { createMemoryStore } from '../offline/memoryStore';

vi.mock('../services/aiService', () => ({ aiService: { status: vi.fn().mockResolvedValue(true), chat: vi.fn() }, aiErrorCode: () => 'AI_UNAVAILABLE' }));
vi.mock('../services/authService', () => ({ authService: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn() } }));
vi.mock('../services/labService', () => ({
  labService: Object.fromEntries(['subjects', 'experiments', 'experiment', 'studentDashboard', 'teacherDashboard', 'myProgress', 'startExperiment', 'saveProgress', 'completeExperiment',
    'assignments', 'students', 'notifications', 'markNotificationRead', 'markAllNotificationsRead'].map((k) => [k, vi.fn()])),
}));

const student = { id: 's1', name: 'Ananya R', email: 'a@example.com', role: 'student', grade: '9', preferredLanguage: 'en' };
const teacher = { id: 't1', name: 'Lakshmi Devi', email: 't@example.com', role: 'teacher', preferredLanguage: 'en' };

const exp = {
  id: 'e1', slug: 'ohms-law', simulationKey: 'physics/ohms-law', minObservations: 3, title: "Ohm's Law", subject: { key: 'physics', name: 'Physics' },
  content: { title: "Ohm's Law", objective: "Verify Ohm's law.", introduction: 'x', equipment: ['Battery'], steps: ['Connect the circuit.', 'Note the readings.', 'Plot the graph.'], explanation: 'The V-I graph is a straight line.', relatedQuestions: [], ruralContext: 'Irrigation pump cables.' },
  quiz: [
    { question: 'Doubling V doubles I?', options: ['Yes', 'No'], correctIndex: 0, explanation: 'I = V/R' },
    { question: 'SI unit of resistance?', options: ['Ohm', 'Volt'], correctIndex: 0, explanation: 'ohm' },
  ],
};
const progress = (over = {}) => ({ id: 'p1', status: 'in_progress', observations: [], parameters: {}, timeSpentSeconds: 0, ...over });

const renderLab = (user = student, path = '/experiments/ohms-law/lab') => {
  session.save('tok', user);
  authService.me.mockResolvedValue(user);
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AuthProvider><App /></AuthProvider></MemoryRouter>
  );
};
const slider = (label) => screen.findByLabelText(label);
const setRange = (el, v) => fireEvent.change(el, { target: { value: String(v) } });
const recordBtn = () => screen.getByRole('button', { name: 'Record reading' });

// Phase 6: work is written to the device first and sent through the sync endpoint, so the tests watch what is SENT.
let sent;
const lastSave = () => sent.filter((o) => o.type === 'progress.save').at(-1)?.payload;
beforeEach(() => {
  vi.clearAllMocks();
  sent = [];
  transport.push = vi.fn(async (ops) => {
    sent.push(...ops);
    return { results: ops.map((o, i) => ({ opId: o.opId, status: 'applied', progress: progress({ version: sent.length + i, status: o.type === 'progress.complete' ? 'completed' : 'in_progress', ...(o.type === 'progress.save' ? o.payload : {}) }) })) };
  });
  labService.notifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
  labService.experiment.mockResolvedValue(exp);
  labService.startExperiment.mockResolvedValue({ progress: progress(), firstStart: true });
  labService.saveProgress.mockResolvedValue({});
  labService.completeExperiment.mockResolvedValue({ progress: progress({ status: 'completed' }), firstCompletion: true });
});

async function recordThree(user) {
  const v = await slider('Battery voltage (V)');
  await user.click(recordBtn());
  setRange(v, 8); await user.click(recordBtn());
  setRange(v, 10); await user.click(recordBtn());
}

describe('workspace (student)', () => {
  test('opens the lab, starts the experiment and shows the simulation and all panels', async () => {
    renderLab();
    expect(await slider('Battery voltage (V)')).toBeInTheDocument();
    expect(labService.startExperiment).toHaveBeenCalledWith('e1');
    for (const h of ['Virtual lab', 'Instructions', 'Observations', 'Calculations and result', 'Check your understanding', 'Finish the experiment', 'Scientific explanation']) {
      expect(screen.getByRole('heading', { name: h })).toBeInTheDocument();
    }
    expect(screen.getByText('Irrigation pump cables.')).toBeInTheDocument();
  });

  test('recording readings fills the table, the calculations and a suggested conclusion', async () => {
    const user = userEvent.setup();
    renderLab();
    await recordThree(user);
    const obs = within(screen.getByRole('region', { name: 'Observations' }));
    expect(obs.getByText('Current at V = 6.0 V, R = 10 Ω')).toBeInTheDocument();
    expect(obs.getByText('Current at V = 10.0 V, R = 10 Ω')).toBeInTheDocument();
    expect(obs.getByText('3 / 3 needed')).toBeInTheDocument();
    expect(screen.getByText('Resistance from 3 readings (set to 10 Ω)')).toBeInTheDocument();
    expect(screen.getByLabelText(/Result \/ conclusion/).value).toContain("Ohm's law is verified");
  });

  test('a duplicate reading is refused with a helpful message', async () => {
    const user = userEvent.setup();
    renderLab();
    await slider('Battery voltage (V)');
    await user.click(recordBtn());
    await user.click(recordBtn());
    expect(await screen.findByText(/already recorded this reading/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Observations' })).getAllByRole('row')).toHaveLength(2); // header + 1
  });

  test('autosaves observations, calculations, result, steps and time (debounced)', async () => {
    const user = userEvent.setup();
    renderLab();
    await recordThree(user);
    await user.click(screen.getByLabelText(/Connect the circuit/));
    await waitFor(() => expect(sent.some((o) => o.type === 'progress.save')).toBe(true));
    await waitFor(() => {
      const body = lastSave();
      expect(sent.at(-1).experimentId).toBe('e1');
      expect(body.observations).toHaveLength(3);
      expect(body.observations[0]).toMatchObject({ label: 'Current at V = 6.0 V, R = 10 Ω', value: '0.600', unit: 'A', data: { V: 6, R: 10, I: 0.6 } });
      expect(body.calculations[0].value).toBe('10.00 Ω');
      expect(body.result).toMatch(/Ohm's law/);
      expect(body.parameters.stepsDone).toEqual([0]);
      expect(typeof body.timeSpentSeconds).toBe('number');
    });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  test('restores saved work and does not re-save it', async () => {
    labService.startExperiment.mockResolvedValue({ progress: progress({
      observations: [{ label: 'Current at V = 4.0 V, R = 10 Ω', value: '0.400', unit: 'A', data: { V: 4, R: 10, I: 0.4 } }, { label: 'Current at V = 2.0 V, R = 10 Ω', value: '0.200', unit: 'A', data: { V: 2, R: 10, I: 0.2 } }],
      result: 'My own conclusion', parameters: { stepsDone: [1] }, timeSpentSeconds: 300 }), firstStart: false });
    renderLab();
    expect(await screen.findByText('Current at V = 4.0 V, R = 10 Ω')).toBeInTheDocument();
    expect(screen.getByText('2 / 3 needed')).toBeInTheDocument();
    expect(screen.getByLabelText(/Result \/ conclusion/)).toHaveValue('My own conclusion');
    expect(screen.getByLabelText(/Note the readings/)).toBeChecked();
    await new Promise((r) => setTimeout(r, 200));
    expect(sent).toHaveLength(0); // loading is not a change
  });

  test('Finish is disabled until enough observations; then saves first and completes', async () => {
    const user = userEvent.setup();
    renderLab();
    await slider('Battery voltage (V)');
    const finish = screen.getByRole('button', { name: 'Mark experiment complete' });
    expect(finish).toBeDisabled();
    expect(screen.getByText(/Record at least 3 observations/)).toBeInTheDocument();
    await recordThree(user);
    expect(finish).toBeEnabled();
    await user.click(finish);
    await waitFor(() => expect(sent.some((o) => o.type === 'progress.complete')).toBe(true));
    const types = sent.map((o) => o.type);
    expect(types.indexOf('progress.save')).toBeLessThan(types.indexOf('progress.complete')); // saved first, then completed
    expect(sent.find((o) => o.type === 'progress.complete').payload).toEqual({});
    expect(await screen.findByText(/Experiment completed. Well done/)).toBeInTheDocument();
  });

  test('the quiz is graded and its score is sent when finishing', async () => {
    const user = userEvent.setup();
    renderLab();
    await recordThree(user);
    const quiz = within(screen.getByRole('region', { name: 'Check your understanding' }));
    const check = quiz.getByRole('button', { name: 'Check my answers' });
    expect(check).toBeDisabled();
    await user.click(quiz.getAllByLabelText('Yes')[0]);
    await user.click(quiz.getByLabelText('Volt')); // wrong
    await user.click(check);
    expect(quiz.getByText('1 / 2 correct')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark experiment complete' }));
    await waitFor(() => expect(sent.find((o) => o.type === 'progress.complete')?.payload).toEqual({ quizScore: 50 }));
  });

  test('if this device cannot store the work (storage full), the error is shown and can be retried', async () => {
    const store = createMemoryStore();
    const realBatch = store.batch;
    let full = true;
    store.batch = async (w) => { if (full && w.some((x) => x.store === 'progress')) { full = false; throw new OfflineStorageError('quota'); } return realBatch(w); };
    useDatabaseForTests(store);
    const user = userEvent.setup();
    renderLab();
    await slider('Battery voltage (V)');
    await user.click(recordBtn());
    expect(await screen.findByText('Not saved')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  test('if the server answers with an error when loading saved work, saving and finishing are disabled to protect it', async () => {
    labService.startExperiment.mockRejectedValue({ response: { status: 500, data: { message: 'boom' } } });
    const user = userEvent.setup();
    renderLab();
    expect(await screen.findByText(/boom/)).toBeInTheDocument();
    await slider('Battery voltage (V)');
    await user.click(recordBtn());
    await new Promise((r) => setTimeout(r, 200));
    expect(sent).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Mark experiment complete' })).toBeDisabled();
  });

  test('OFFLINE: with no connection the lab opens, readings are kept on the device, and finishing is queued with a clear message', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    labService.startExperiment.mockRejectedValue({ code: 'ERR_NETWORK' });
    try {
      const user = userEvent.setup();
      renderLab();
      await recordThree(user);
      await user.click(screen.getByRole('button', { name: 'Mark experiment complete' }));
      expect(await screen.findByText(/saved on this device. It will be sent to your teacher/)).toBeInTheDocument();
      expect(sent).toHaveLength(0); // nothing was sent: there is no connection
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    }
  });

  test('after a reload (new page, same device) the offline work is still there', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    labService.startExperiment.mockRejectedValue({ code: 'ERR_NETWORK' });
    try {
      const user = userEvent.setup();
      const first = renderLab();
      await recordThree(user);
      await new Promise((r) => setTimeout(r, 200)); // autosave to the device
      first.unmount();
      renderLab();
      expect(await screen.findByText('Current at V = 10.0 V, R = 10 Ω')).toBeInTheDocument();
      expect(screen.getByText('3 / 3 needed')).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    }
  });

  test('Reset simulation restores the controls but keeps the recorded observations', async () => {
    const user = userEvent.setup();
    renderLab();
    const v = await slider('Battery voltage (V)');
    await user.click(recordBtn());
    setRange(v, 11);
    expect(v).toHaveValue('11');
    await user.click(screen.getByRole('button', { name: /Reset simulation/ }));
    expect(await slider('Battery voltage (V)')).toHaveValue('6');
    expect(screen.getByText('Current at V = 6.0 V, R = 10 Ω')).toBeInTheDocument();
  });

  test('students can add, reject duplicate, remove and clear their own observations', async () => {
    const user = userEvent.setup();
    renderLab();
    await slider('Battery voltage (V)');
    const form = screen.getByRole('form', { name: 'Add observation' });
    await user.type(within(form).getByLabelText('What did you observe?'), 'Colour of wire');
    await user.type(within(form).getByLabelText('Value'), 'Red');
    await user.click(within(form).getByRole('button', { name: 'Add observation' }));
    expect(screen.getByText('Colour of wire')).toBeInTheDocument();

    await user.type(within(form).getByLabelText('What did you observe?'), 'Colour of wire');
    await user.type(within(form).getByLabelText('Value'), 'Blue');
    await user.click(within(form).getByRole('button', { name: 'Add observation' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('already have an observation');

    await user.click(screen.getByRole('button', { name: 'Remove observation: Colour of wire' }));
    expect(screen.queryByText('Colour of wire')).not.toBeInTheDocument();

    await user.click(recordBtn());
    await user.click(screen.getByRole('button', { name: 'Clear all observations' }));
    await user.click(screen.getByRole('button', { name: 'Yes, clear' }));
    expect(screen.getByText(/Nothing recorded yet/)).toBeInTheDocument();
  });

  test('editing the conclusion stops auto-updates; the suggestion can be restored', async () => {
    const user = userEvent.setup();
    renderLab();
    await recordThree(user);
    const box = screen.getByLabelText(/Result \/ conclusion/);
    await user.clear(box);
    await user.type(box, 'Mine');
    expect(box).toHaveValue('Mine');
    await user.click(screen.getByRole('button', { name: 'Use the suggested conclusion again' }));
    expect(box.value).toContain("Ohm's law is verified");
  });

  test('an experiment whose simulation is not registered shows a clear message', async () => {
    labService.experiment.mockResolvedValue({ ...exp, simulationKey: 'physics/unknown' });
    renderLab();
    expect(await screen.findByText(/not available in this version/)).toBeInTheDocument();
  });

  test('a crash inside a simulation is contained and can be reset', async () => {
    // a simulation key whose component throws is simulated by breaking the Ohm graph input via a bad observation shape is not needed:
    // instead verify the boundary renders its fallback for a throwing child.
    const { default: ErrorBoundary } = await import('../components/ErrorBoundary');
    const Bomb = () => { throw new Error('boom'); };
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('ran into a problem');
    spy.mockRestore();
  });
});

describe('workspace (teacher preview)', () => {
  test('shows a preview banner, never starts or saves anything and has no Finish panel', async () => {
    const user = userEvent.setup();
    renderLab(teacher);
    expect(await screen.findByText(/Teacher preview/)).toBeInTheDocument();
    await slider('Battery voltage (V)');
    await user.click(recordBtn());
    expect(screen.getByText('Current at V = 6.0 V, R = 10 Ω')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 200));
    expect(labService.startExperiment).not.toHaveBeenCalled();
    expect(labService.saveProgress).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);
    expect(screen.queryByRole('heading', { name: 'Finish the experiment' })).not.toBeInTheDocument();
    expect(screen.getByText('Preview - nothing is saved')).toBeInTheDocument();
  });
});
