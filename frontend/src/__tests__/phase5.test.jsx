import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi, beforeEach } from 'vitest';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { I18nProvider } from '../context/I18nContext';
import { session } from '../services/api';
import { authService } from '../services/authService';
import { labService } from '../services/labService';
import { transport } from '../offline/runtime';
import { DICTIONARIES, translate } from '../translations';
import { buildRecordPdf, pdfSafe, recordFileName } from '../utils/recordPdf';
import { chunkText, pickVoice } from '../utils/speech';

vi.mock('../services/authService', () => ({ authService: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn() } }));
vi.mock('../services/aiService', () => ({ aiService: { status: vi.fn().mockResolvedValue(true), chat: vi.fn() }, aiErrorCode: () => 'AI_UNAVAILABLE' }));
vi.mock('../services/labService', () => ({
  labService: Object.fromEntries(['notifications', 'records', 'record', 'generateRecord', 'updateRecord', 'refreshRecord', 'submitRecord', 'recordDownloaded', 'myProgress', 'reviewAssignment'].map((k) => [k, vi.fn()])),
}));

describe('translations', () => {
  const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  test('Kannada and Hindi have every English key and every {placeholder}', () => {
    const { en, kn, hi } = DICTIONARIES;
    expect(Object.keys(kn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en)) { expect(ph(kn[k])).toEqual(ph(en[k])); expect(ph(hi[k])).toEqual(ph(en[k])); }
  });
  test('falls back to English, then the default text', () => {
    expect(translate('kn', 'nav.dashboard', 'Dashboard')).toBe('ಡ್ಯಾಶ್‌ಬೋರ್ಡ್');
    expect(translate('kn', 'no.such', 'Default')).toBe('Default');
    expect(translate('hi', 'dash.hello', 'Hello, {name}', { name: 'Ananya' })).toBe('नमस्ते, Ananya');
  });
});

describe('speech helpers', () => {
  test('chunkText splits sentences and long text', () => {
    expect(chunkText('One. Two!  Three?')).toEqual(['One.', 'Two!', 'Three?']);
    expect(chunkText('पहला वाक्य। दूसरा वाक्य।')).toEqual(['पहला वाक्य।', 'दूसरा वाक्य।']);
    expect(chunkText(Array(80).fill('word').join(' ') + '.', 100).every((p) => p.length <= 100)).toBe(true);
  });
  test('pickVoice prefers the exact region, then the language, else nothing', () => {
    const v = [{ lang: 'en-US' }, { lang: 'kn-IN', name: 'K' }, { lang: 'hi_IN', name: 'H' }];
    expect(pickVoice(v, 'kn-IN').name).toBe('K');
    expect(pickVoice(v, 'hi-IN').name).toBe('H');
    expect(pickVoice([{ lang: 'en-US' }], 'kn-IN')).toBeNull();
  });
});

describe('PDF generator (real jsPDF)', () => {
  const record = (over = {}) => ({
    title: "Ohm's Law", language: 'en', performedOn: '2026-11-10', studentInfo: { name: 'Ananya R', school: 'GHS', grade: '9', section: 'A' },
    sections: { objective: "To verify Ohm's law.", introduction: 'V = I × R', equipment: ['Battery'], procedure: ['Connect.'],
      observations: [{ label: 'Current at R = 10 Ω', value: '0.600', unit: 'A' }], calculations: 'R: 10 Ω', result: 'R is constant', conclusion: 'Current is proportional to voltage.' }, ...over,
  });
  test('symbols the PDF font cannot draw become readable text', () => {
    expect(pdfSafe('R = 10 Ω ∠i π H⁺ → ≈')).toBe('R = 10 ohm angle i pi H+ -> ~');
    expect(recordFileName({ title: "Ohm's Law" })).toBe('ohm-s-law.pdf');
  });
  test('contains every section and flows onto more pages with page numbers', async () => {
    const doc = await buildRecordPdf(record());
    const text = doc.output();
    for (const s of ['PRACTICAL RECORD', '1. Objective', '5. Observations', '8. Conclusion', 'Student signature', 'R = 10 ohm']) expect(text).toContain(s);
    const many = Array.from({ length: 55 }, (_, i) => ({ label: `Observation number ${i + 1} with a fairly long description`, value: String(i), unit: 'cm' }));
    const long = await buildRecordPdf(record({ sections: { ...record().sections, observations: many } }));
    const pages = long.getNumberOfPages();
    expect(pages).toBeGreaterThanOrEqual(2);
    expect(long.output()).toContain(`Page ${pages} of ${pages}`);
  });
});

describe('practical records pages', () => {
  const student = { id: 's1', name: 'Ananya R', role: 'student', grade: '9', preferredLanguage: 'en' };
  const rec = (over = {}) => ({ id: 'r1', title: "Ohm's Law", language: 'en', status: 'draft', performedOn: '2026-11-10T00:00:00.000Z', assignment: 'a1', studentInfo: { name: 'Ananya R' }, experiment: { id: 'e1', slug: 'ohms-law' },
    sections: { objective: 'Verify.', introduction: 'V = IR.', equipment: ['Battery', 'Resistor'], procedure: ['Connect.'], observations: [{ label: 'Current', value: '0.6', unit: 'A' }], calculations: '', result: '', conclusion: '' }, ...over });
  const open = (path, user = student) => {
    session.save('tok', user);
    authService.me.mockResolvedValue(user);
    return render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AuthProvider><I18nProvider><App /></I18nProvider></AuthProvider></MemoryRouter>);
  };
  beforeEach(() => {
    vi.clearAllMocks();
    window.print = vi.fn();
    authService.updateProfile.mockResolvedValue(student);
    labService.notifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
    labService.record.mockResolvedValue(rec());
    labService.recordDownloaded.mockResolvedValue({});
  });

  test('lists records and offers to create one for a finished experiment, then opens it', async () => {
    labService.records.mockResolvedValue([{ id: 'r1', title: "Ohm's Law", status: 'reviewed', performedOn: '2026-11-10', experiment: { id: 'e1', slug: 'ohms-law' }, marks: 18 }]);
    labService.myProgress.mockResolvedValue([{ id: 'p2', status: 'completed', experiment: { id: 'e2', slug: 'simple-pendulum', title: 'Simple Pendulum', subject: { name: 'Physics' } } }]);
    labService.generateRecord.mockResolvedValue({ created: true, record: rec({ id: 'r2', title: 'Simple Pendulum' }) });
    labService.record.mockResolvedValue(rec({ id: 'r2', title: 'Simple Pendulum' }));
    const user = userEvent.setup();
    open('/records');
    expect(await screen.findByText(/18 marks/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Create practical record' }));
    expect(labService.generateRecord).toHaveBeenCalledWith('e2', 'en');
    expect(await screen.findByRole('heading', { name: 'Simple Pendulum', level: 1 })).toBeInTheDocument();
  });

  // Phase 6: edits are written to the device and sent through the sync endpoint; submitting first makes sure the server holds them.
  const syncEcho = (sent) => vi.fn(async (ops) => {
    sent.push(...ops);
    return { results: ops.map((o) => ({ opId: o.opId, status: 'applied', record: rec({ version: 2, sections: { ...rec().sections, ...(o.payload.sections || {}) } }) })) };
  });

  test('editing sends only what changed, as lists; submitting asks first, sends everything first, then locks the record', async () => {
    const sent = [];
    transport.push = syncEcho(sent);
    labService.submitRecord.mockResolvedValue({ record: rec({ status: 'submitted' }), assignmentSubmitted: true });
    const user = userEvent.setup();
    open('/records/r1');
    const objective = await screen.findByLabelText('Objective');
    await user.type(objective, ' edited');
    await user.type(screen.getByLabelText('Conclusion (write this in your own words)'), 'Current rises with voltage.');
    await user.click(screen.getByRole('button', { name: 'Submit to my teacher' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('you cannot change the record');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(labService.submitRecord).toHaveBeenCalledWith('r1', { baseVersion: 2 }));
    const edits = sent.filter((o) => o.type === 'record.update').map((o) => o.payload.sections);
    expect(Object.assign({}, ...edits)).toMatchObject({ objective: 'Verify. edited', conclusion: 'Current rises with voltage.' });
    expect(edits.every((e) => e.equipment === undefined)).toBe(true); // unchanged parts are not sent
    expect(await screen.findByText(/your assignment is handed in/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Edit practical record' })).not.toBeInTheDocument();
  });

  test('OFFLINE: a record opened before can still be edited; Submit is disabled and explains why', async () => {
    const sent = [];
    transport.push = syncEcho(sent);
    const user = userEvent.setup();
    const first = open('/records/r1');
    await screen.findByLabelText('Objective');
    first.unmount();
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    labService.record.mockRejectedValue({ code: 'ERR_NETWORK' });
    try {
      open('/records/r1');
      const conclusion = await screen.findByLabelText('Conclusion (write this in your own words)');
      await user.type(conclusion, 'Written without internet.');
      expect(screen.getByRole('button', { name: 'Submit to my teacher' })).toBeDisabled();
      expect(screen.getByText(/Submitting needs an internet connection/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByText(/Record saved on this device/)).toBeInTheDocument();
      expect(sent).toHaveLength(0);
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    }
  });

  test('English records offer a PDF download; Kannada ones only Print (jsPDF cannot draw Kannada)', async () => {
    const user = userEvent.setup();
    const first = open('/records/r1');
    expect(await screen.findByRole('button', { name: 'Download PDF' })).toBeInTheDocument();
    first.unmount();
    labService.record.mockResolvedValue(rec({ language: 'kn', status: 'submitted' }));
    open('/records/r1');
    await user.click(await screen.findByRole('button', { name: 'Print / Save as PDF' }));
    expect(window.print).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /ಉದ್ದೇಶ/ })).toBeInTheDocument(); // the document follows the record's language
  });

  test('a teacher reads a submitted record and reviews it against the linked assignment', async () => {
    labService.record.mockResolvedValue(rec({ status: 'submitted' }));
    labService.reviewAssignment.mockResolvedValue({});
    const user = userEvent.setup();
    open('/records/r1', { id: 't1', name: 'Lakshmi', role: 'teacher', preferredLanguage: 'en' });
    await screen.findByRole('article', { name: "Ohm's Law" });
    expect(screen.queryByRole('form', { name: 'Edit practical record' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Write some feedback for the student');
    await user.type(screen.getByLabelText('Feedback'), 'Good work');
    await user.type(screen.getByLabelText(/Marks/), '17');
    await user.click(screen.getByRole('button', { name: 'Save review' }));
    await waitFor(() => expect(labService.reviewAssignment).toHaveBeenCalledWith('a1', { feedback: 'Good work', marks: 17 }));
  });
});
