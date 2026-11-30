// Shared school computers: logging out removes the student's offline data (after a warning if some of it was never sent),
// while an EXPIRED login keeps it so the work can still be sent after signing in again.
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import AppShell from '../layouts/AppShell';
import ProtectedRoute from '../components/ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';
import { I18nProvider } from '../context/I18nContext';
import { session } from '../services/api';
import { authService } from '../services/authService';
import { getDb } from '../offline/db';
import { planEnqueue } from '../offline/outbox';

vi.mock('../services/authService', () => ({ authService: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn() } }));
vi.mock('../services/labService', () => ({ labService: { notifications: vi.fn().mockResolvedValue({ notifications: [], unreadCount: 0 }), markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn() } }));

const student = { id: 's1', name: 'Ananya R', email: 'a@example.com', role: 'student', grade: '9', preferredLanguage: 'en' };
const teacher = { id: 't1', name: 'Lakshmi', email: 't@example.com', role: 'teacher', preferredLanguage: 'en' };

const seedWork = async (userId, { queued = false } = {}) => {
  const db = await getDb();
  await db.put('progress', { key: `${userId}|e1`, userId, experimentId: 'e1', doc: { observations: [{ label: 'a', value: '1' }] }, version: 1, dirty: queued });
  if (queued) {
    const plan = await planEnqueue(db, { userId, type: 'progress.save', experimentId: 'e1', payload: { result: 'x' } });
    await db.batch(plan.writes);
  }
  return db;
};
const open = (user) => {
  session.save('tok', user);
  authService.me.mockResolvedValue(user);
  return render(
    <MemoryRouter initialEntries={['/student']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider><I18nProvider>
        <Routes>
          {/* the same guard the real app puts around AppShell (App.jsx) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}><Route path="/student" element={<p>student home</p>} /><Route path="/teacher" element={<p>teacher home</p>} /></Route>
          </Route>
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </I18nProvider></AuthProvider>
    </MemoryRouter>
  );
};

beforeEach(() => vi.clearAllMocks());

describe('logout and local data', () => {
  test('with nothing unsent, logging out deletes this student\'s offline data and goes to the login page', async () => {
    const db = await seedWork('s1');
    await db.put('progress', { key: 'other|e1', userId: 'other', doc: {} }); // another student's data is not touched
    const user = userEvent.setup();
    open(student);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(session.getToken()).toBeNull();
    expect(await db.listByUser('progress', 's1')).toEqual([]);
    expect(await db.listByUser('progress', 'other')).toHaveLength(1);
  });

  test('with unsent changes it warns first; "Stay" keeps the session and the data', async () => {
    const db = await seedWork('s1', { queued: true });
    const user = userEvent.setup();
    open(student);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Log out with unsent changes?');
    expect(dialog).toHaveTextContent('1 changes that have not reached the server');
    await user.click(screen.getByRole('button', { name: 'Stay and send them' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(session.getToken()).toBe('tok');
    expect(screen.getByText('student home')).toBeInTheDocument();
    expect(await db.listByUser('progress', 's1')).toHaveLength(1);
    expect(await db.listByUser('outbox', 's1')).toHaveLength(1);
  });

  test('"Log out and delete them" removes the unsent changes too', async () => {
    const db = await seedWork('s1', { queued: true });
    const user = userEvent.setup();
    open(student);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    await user.click(await screen.findByRole('button', { name: 'Log out and delete them' }));
    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(await db.listByUser('outbox', 's1')).toEqual([]);
    expect(await db.listByUser('progress', 's1')).toEqual([]);
  });

  test('teachers log out without any prompt (they have no offline data)', async () => {
    const user = userEvent.setup();
    open(teacher);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  test('an EXPIRED login (401) logs the person out but KEEPS the offline data and the queue', async () => {
    const db = await seedWork('s1', { queued: true });
    open(student);
    await screen.findByText('student home');
    session.clear(); // what the API layer does on a 401
    act(() => { window.dispatchEvent(new Event('auth:expired')); });
    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(await db.listByUser('progress', 's1')).toHaveLength(1);
    expect(await db.listByUser('outbox', 's1')).toHaveLength(1);
  });
});
