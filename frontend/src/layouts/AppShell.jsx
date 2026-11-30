import { useState } from 'react';
import { BookOpen, Bot, ClipboardList, FileText, FlaskConical, LayoutDashboard, LogOut, Menu, UserCircle, Users, X } from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { homePathFor, useAuth } from '../context/AuthContext';
import { useT } from '../context/I18nContext';
import Logo from '../components/Logo';
import ConnectionBadge from '../components/ConnectionBadge';
import LanguageSwitcher from '../components/LanguageSwitcher';
import NotificationBell from '../components/NotificationBell';
import Modal from '../components/Modal';
import SyncBanner from '../components/SyncBanner';
import { pendingCounts, syncNow, wipeUser } from '../offline/runtime';
import { flushAll } from '../offline/flushRegistry';

function NavItems({ items, onNavigate, label }) {
  return (
    <nav aria-label={label} className="space-y-1">
      {items.map(({ to, label: text, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`
          }
        >
          <Icon size={18} aria-hidden="true" /> {text}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutAsk, setLogoutAsk] = useState(null); // { pending } when there are unsent changes

  const items = user.role === 'teacher'
    ? [
      { to: '/teacher', label: t('nav.dashboard', 'Dashboard'), icon: LayoutDashboard, end: true },
      { to: '/teacher/students', label: t('nav.students', 'Students'), icon: Users },
      { to: '/assignments', label: t('nav.assignments', 'Assignments'), icon: ClipboardList },
      { to: '/experiments', label: t('nav.experiments', 'Experiments'), icon: FlaskConical },
      { to: '/assistant', label: t('nav.assistant', 'AI tutor'), icon: Bot },
      { to: '/profile', label: t('nav.profile', 'Profile'), icon: UserCircle },
    ]
    : [
      { to: '/student', label: t('nav.dashboard', 'Dashboard'), icon: LayoutDashboard, end: true },
      { to: '/subjects', label: t('nav.subjects', 'Subjects'), icon: BookOpen },
      { to: '/experiments', label: t('nav.experiments', 'Experiments'), icon: FlaskConical },
      { to: '/assignments', label: t('nav.assignments', 'Assignments'), icon: ClipboardList },
      { to: '/records', label: t('nav.records', 'Practical records'), icon: FileText },
      { to: '/assistant', label: t('nav.assistant', 'AI tutor'), icon: Bot },
      { to: '/profile', label: t('nav.profile', 'Profile'), icon: UserCircle },
    ];

  const finishLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };
  // Shared school computers: logging out removes this student's offline data. If some of it was never sent, ask first.
  const handleLogout = async () => {
    if (user.role === 'student') {
      await flushAll(); // text typed a moment ago is written to the device first, so it is counted (and warned about)
      const { pending } = await pendingCounts(user.id).catch(() => ({ pending: 0 }));
      if (pending > 0) { setLogoutAsk({ pending }); return; }
      await wipeUser(user.id);
    }
    finishLogout();
  };
  const logoutAndDelete = async () => { await wipeUser(user.id); setLogoutAsk(null); finishLogout(); };
  // Expired sign-in: keep the offline data, go to the login page (the same student signing in again continues syncing).
  const signInAgain = () => finishLogout();
  const navLabel = t('nav.main', 'Main');

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r border-slate-200 bg-white print:hidden lg:block">
        <div className="sticky top-0 flex h-screen flex-col px-4 py-5">
          <Logo to={homePathFor(user.role)} className="px-2" />
          <div className="mt-8 flex-1"><NavItems items={items} label={navLabel} /></div>
          <p className="px-2 text-xs text-slate-400">{t('nav.footer', 'RNSIT Community Project')}</p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur print:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2 lg:hidden">
              <button type="button" className="btn-secondary !px-2.5 !py-2" onClick={() => setMenuOpen(true)} aria-label={t('nav.openMenu', 'Open menu')}>
                <Menu size={18} aria-hidden="true" />
              </button>
              <Logo to={homePathFor(user.role)} className="hidden sm:inline-flex" />
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <LanguageSwitcher />
              <ConnectionBadge />
              <NotificationBell />
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium leading-tight text-slate-900">{user.name}</p>
                <p className="text-xs text-slate-500">{user.role === 'teacher' ? t('role.teacher', 'Teacher') : t('role.student', 'Student')}</p>
              </div>
              <button type="button" onClick={handleLogout} className="btn-secondary !px-3 !py-2" aria-label={t('nav.logout', 'Log out')}>
                <LogOut size={16} aria-hidden="true" />
                <span className="hidden sm:inline">{t('nav.logout', 'Log out')}</span>
              </button>
            </div>
          </div>
        </header>

        <main key={location.pathname} className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-4 empty:hidden print:hidden"><SyncBanner onSignIn={signInAgain} /></div>
          <Outlet />
        </main>
      </div>

      {logoutAsk && (
        <Modal title={t('logout.title', 'Log out with unsent changes?')} onClose={() => setLogoutAsk(null)}
          footer={<><button type="button" className="btn-primary" onClick={() => { setLogoutAsk(null); syncNow(); }}>{t('logout.stay', 'Stay and send them')}</button><button type="button" className="btn-secondary" onClick={logoutAndDelete}>{t('logout.delete', 'Log out and delete them')}</button></>}>
          <p className="text-sm text-slate-600">{t('logout.body', 'You have {n} changes that have not reached the server yet. If you log out now, they will be deleted from this computer and lost.', { n: logoutAsk.pending })}</p>
          <p className="mt-2 text-sm text-slate-600">{t('logout.advice', 'It is best to stay, connect to the internet, and wait until the badge says Online.')}</p>
        </Modal>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu', 'Navigation menu')}>
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 bg-white p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Logo to={homePathFor(user.role)} />
              <button type="button" onClick={() => setMenuOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label={t('nav.closeMenu', 'Close menu')}><X size={18} aria-hidden="true" /></button>
            </div>
            <NavItems items={items} label={navLabel} onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
