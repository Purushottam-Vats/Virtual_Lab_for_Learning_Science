// Offline UI states: the connection badge (online / offline / syncing / N waiting / error / sign-in), its panel, translations,
// the "update available" prompt (never reloads by itself) and the install prompt (does not nag).
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import ConnectionBadge from '../components/ConnectionBadge';
import { InstallPrompt, UpdatePrompt } from '../components/PwaPrompts';
import { AuthProvider } from '../context/AuthContext';
import { I18nProvider } from '../context/I18nContext';
import { setSyncSnapshotForTests, syncNow } from '../offline/runtime';

vi.mock('../offline/runtime', async (orig) => ({ ...(await orig()), syncNow: vi.fn() }));
let updateCallback = null;
const applyUpdate = vi.fn();
vi.mock('../pwa/register', () => ({
  onUpdateReady: (fn) => { updateCallback = fn; return () => { updateCallback = null; }; },
  applyUpdate: (...a) => applyUpdate(...a),
}));

const setOnline = (v) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
const renderWith = (ui, lang = 'en') => { localStorage.setItem('vl_lang', lang); return render(<AuthProvider><I18nProvider>{ui}</I18nProvider></AuthProvider>); };
const state = (s) => act(() => setSyncSnapshotForTests(s));
const badge = () => screen.getByRole('button', { expanded: false });

beforeEach(() => { vi.clearAllMocks(); setOnline(true); });
afterAll(() => setOnline(true));

describe('connection badge', () => {
  test('without a sync engine (teacher, signed out) it just shows Online / Offline', () => {
    renderWith(<ConnectionBadge />);
    expect(badge()).toHaveTextContent('Online');
    act(() => { setOnline(false); window.dispatchEvent(new Event('offline')); });
    expect(badge()).toHaveTextContent('Offline');
  });

  test('offline shows how many changes are waiting', () => {
    setOnline(false);
    renderWith(<ConnectionBadge />);
    state({ pending: 2, status: 'offline' });
    expect(badge()).toHaveTextContent('Offline - 2 waiting');
  });

  test('online: all synced, N changes waiting (singular and plural), syncing', () => {
    renderWith(<ConnectionBadge />);
    state({ pending: 0, status: 'idle', lastSyncedAt: Date.now() });
    expect(badge()).toHaveTextContent('Online');
    state({ pending: 1, status: 'idle' });
    expect(badge()).toHaveTextContent('1 change waiting');
    state({ pending: 5, status: 'idle' });
    expect(badge()).toHaveTextContent('5 changes waiting');
    state({ pending: 5, status: 'syncing', syncing: true });
    expect(badge()).toHaveTextContent('Syncing...');
  });

  test('a sync problem is shown, and the panel offers Try again, which syncs now', async () => {
    const user = userEvent.setup();
    renderWith(<ConnectionBadge />);
    state({ pending: 2, status: 'error', lastError: 'Server busy' });
    expect(badge()).toHaveTextContent('Sync problem');
    await user.click(badge());
    expect(screen.getByText('Server busy')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Try again/ }));
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  test('an expired login says "Sign in to sync" and that the work is safe', async () => {
    const user = userEvent.setup();
    renderWith(<ConnectionBadge />);
    state({ pending: 3, status: 'auth', authRequired: true });
    expect(badge()).toHaveTextContent('Sign in to sync');
    await user.click(badge());
    expect(screen.getByText(/Your work is safe on this device/)).toBeInTheDocument();
  });

  test('the panel explains in plain language what works offline and what needs internet, and closes with Escape', async () => {
    const user = userEvent.setup();
    renderWith(<ConnectionBadge />);
    state({ pending: 0, status: 'idle', lastSyncedAt: new Date(2026, 10, 29, 10, 30).getTime() });
    await user.click(badge());
    const panel = screen.getByRole('region', { name: 'Connection and saving' });
    expect(panel).toHaveTextContent('Works without internet');
    expect(panel).toHaveTextContent('Write and edit your practical record');
    expect(panel).toHaveTextContent('Needs internet');
    expect(panel).toHaveTextContent('Submitting a practical record to your teacher');
    expect(panel).toHaveTextContent(/Last synced at/);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Connection and saving' })).not.toBeInTheDocument();
  });

  test('"Sync now" is disabled while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderWith(<ConnectionBadge />);
    state({ pending: 1, status: 'offline' });
    await user.click(badge());
    expect(screen.getByRole('button', { name: /Sync now/ })).toBeDisabled();
  });

  test('accessibility: the state is announced politely, and the button controls the panel', async () => {
    const user = userEvent.setup();
    renderWith(<ConnectionBadge />);
    state({ pending: 4, status: 'idle' });
    const live = screen.getByRole('status');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('4 changes waiting');
    await user.click(badge());
    const open = screen.getByRole('button', { expanded: true });
    expect(open).toHaveAttribute('aria-controls');
    expect(document.getElementById(open.getAttribute('aria-controls'))).toBeInTheDocument();
  });

  test.each([
    ['kn', 'ಆಫ್‌ಲೈನ್ - 2 ಕಾಯುತ್ತಿವೆ', '3 ಬದಲಾವಣೆಗಳು ಕಾಯುತ್ತಿವೆ', 'ಸಿಂಕ್ ಸಮಸ್ಯೆ', 'ಸಿಂಕ್‌ಗಾಗಿ ಲಾಗ್ ಇನ್ ಮಾಡಿ'],
    ['hi', 'ऑफ़लाइन - 2 प्रतीक्षा में', '3 बदलाव प्रतीक्षा में', 'सिंक में समस्या', 'सिंक के लिए लॉग इन करें'],
  ])('%s: every state is translated', (lang, offline, waiting, problem, signIn) => {
    renderWith(<ConnectionBadge />, lang);
    setOnline(false); act(() => { window.dispatchEvent(new Event('offline')); });
    state({ pending: 2, status: 'offline' });
    expect(badge()).toHaveTextContent(offline);
    setOnline(true); act(() => { window.dispatchEvent(new Event('online')); });
    state({ pending: 3, status: 'idle' });
    expect(badge()).toHaveTextContent(waiting);
    state({ pending: 3, status: 'error' });
    expect(badge()).toHaveTextContent(problem);
    state({ pending: 3, status: 'auth' });
    expect(badge()).toHaveTextContent(signIn);
  });
});

describe('update prompt', () => {
  test('is hidden until a new version is waiting, then offers Update now / Later and never reloads by itself', async () => {
    const user = userEvent.setup();
    renderWith(<UpdatePrompt />);
    expect(screen.queryByText(/new version of Virtual Lab/)).not.toBeInTheDocument();
    act(() => updateCallback(true));
    expect(screen.getByText('A new version of Virtual Lab is ready.')).toBeInTheDocument();
    expect(applyUpdate).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Later' }));
    expect(screen.queryByText(/new version of Virtual Lab/)).not.toBeInTheDocument();
    expect(applyUpdate).not.toHaveBeenCalled();
  });

  test('Update now asks the app to save first; if a screen could not save, it says so and does not update', async () => {
    const user = userEvent.setup();
    applyUpdate.mockResolvedValueOnce(false);
    renderWith(<UpdatePrompt />);
    act(() => updateCallback(true));
    await user.click(screen.getByRole('button', { name: /Update now/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('finish or fix what you are typing');
    applyUpdate.mockResolvedValueOnce(true);
    await user.click(screen.getByRole('button', { name: /Update now/ }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(applyUpdate).toHaveBeenCalledTimes(2);
  });
});

describe('install prompt', () => {
  const fireInstall = () => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = vi.fn(); e.userChoice = Promise.resolve({ outcome: 'accepted' });
    act(() => { window.dispatchEvent(e); });
    return e;
  };
  beforeEach(() => { window.matchMedia = vi.fn(() => ({ matches: false })); });

  test('is not shown on the very first visit', () => {
    renderWith(<InstallPrompt />);
    fireInstall();
    expect(screen.queryByText(/Install Virtual Lab/)).not.toBeInTheDocument();
  });

  test('is offered from the second visit; Install triggers the browser prompt', async () => {
    localStorage.setItem('vl_visits', '1');
    const user = userEvent.setup();
    renderWith(<InstallPrompt />);
    const e = fireInstall();
    expect(screen.getByRole('region', { name: 'Install Virtual Lab' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Install$/ }));
    expect(e.prompt).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Install Virtual Lab' })).not.toBeInTheDocument());
  });

  test('"Not now" stays quiet for 30 days (no nagging), and it never shows once installed', async () => {
    localStorage.setItem('vl_visits', '5');
    const user = userEvent.setup();
    const first = renderWith(<InstallPrompt />);
    fireInstall();
    await user.click(screen.getAllByRole('button', { name: 'Not now' })[0]);
    expect(screen.queryByRole('region', { name: 'Install Virtual Lab' })).not.toBeInTheDocument();
    first.unmount();
    const second = renderWith(<InstallPrompt />);
    fireInstall();
    expect(screen.queryByRole('region', { name: 'Install Virtual Lab' })).not.toBeInTheDocument();
    second.unmount(); // (otherwise this page would still have two listeners)

    localStorage.setItem('vl_install_dismissed', String(Date.now() - 31 * 86400000)); // a month later it may ask again
    renderWith(<InstallPrompt />);
    fireInstall();
    expect(screen.getByRole('region', { name: 'Install Virtual Lab' })).toBeInTheDocument();
  });

  test('is not shown when the app is already installed (standalone)', () => {
    localStorage.setItem('vl_visits', '9');
    window.matchMedia = vi.fn(() => ({ matches: true }));
    renderWith(<InstallPrompt />);
    fireInstall();
    expect(screen.queryByText(/Install Virtual Lab/)).not.toBeInTheDocument();
  });
});
