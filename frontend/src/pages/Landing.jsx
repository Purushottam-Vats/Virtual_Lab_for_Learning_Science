import { Bot, FileText, Languages, Leaf, Sprout, Users, WifiOff, Zap, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import LanguageSwitcher from '../components/LanguageSwitcher';
import Logo from '../components/Logo';
import { homePathFor, useAuth } from '../context/AuthContext';
import { useT } from '../context/I18nContext';

export default function Landing() {
  const { user } = useAuth();
  const t = useT();

  const subjects = [
    { icon: Zap, name: t('subject.physics', 'Physics'), text: t('landing.physicsText', "Ohm's law, the pendulum, reflection of light"), color: 'text-brand-600 bg-brand-50' },
    { icon: FlaskConical, name: t('subject.chemistry', 'Chemistry'), text: t('landing.chemistryText', 'Indicators, the pH scale, separating mixtures'), color: 'text-lab-600 bg-lab-50' },
    { icon: Leaf, name: t('subject.biology', 'Biology'), text: t('landing.biologyText', 'The plant cell, digestion, photosynthesis'), color: 'text-green-600 bg-green-50' },
  ];
  const features = [
    { icon: WifiOff, title: t('landing.f1t', 'Works without internet'), text: t('landing.f1d', 'Core experiments are stored on the device and sync when the network returns.') },
    { icon: Languages, title: t('landing.f2t', 'English, Kannada and Hindi'), text: t('landing.f2d', 'Instructions and explanations in the language you think in, with voice read-aloud.') },
    { icon: Bot, title: t('landing.f3t', 'A tutor beside you'), text: t('landing.f3d', 'Ask why a reading changed and get a hint tied to the experiment you are running.') },
    { icon: FileText, title: t('landing.f4t', 'Your practical record, done'), text: t('landing.f4d', 'Observations, calculations and conclusions are organised and exported as a PDF.') },
    { icon: Users, title: t('landing.f5t', 'Teachers stay in the loop'), text: t('landing.f5d', 'Assign experiments, see who has finished, and leave feedback on records.') },
    { icon: Sprout, title: t('landing.f6t', 'Science from the farm'), text: t('landing.f6d', 'Examples from irrigation, soil and crops connect each experiment to village life.') },
  ];

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <LanguageSwitcher />
          {user ? (
            <Link to={homePathFor(user.role)} className="btn-primary">{t('landing.dashboard', 'Go to dashboard')}</Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">{t('landing.login', 'Log in')}</Link>
              <Link to="/register" className="btn-primary">{t('landing.register', 'Create account')}</Link>
            </>
          )}
        </nav>
      </header>

      <section className="bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            {t('landing.headline', 'A full science lab for every school, even the ones without one.')}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            {t('landing.sub', 'Perform Physics, Chemistry and Biology experiments on any basic computer, switch between English, Kannada and Hindi, and keep your practical record without the paperwork.')}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary !px-5 !py-3">{t('landing.start', 'Start experimenting')}</Link>
            <Link to="/login" className="btn-secondary !px-5 !py-3">{t('landing.haveAccount', 'I already have an account')}</Link>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            {subjects.map(({ icon: Icon, name, text, color }) => (
              <div key={name} className="card p-5">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon size={20} aria-hidden="true" /></span>
                <h2 className="mt-4 font-semibold text-slate-900">{name}</h2>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold text-slate-900">{t('landing.built', 'Built for classrooms with limited resources')}</h2>
        <div className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <Icon className="mt-1 shrink-0 text-lab-600" size={20} aria-hidden="true" />
              <div>
                <h3 className="font-medium text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-100 py-6 text-center text-xs text-slate-500">
        {t('landing.footer', 'RNS Institute of Technology - Community Project (1BCP308), Department of CSE (AI&ML)')}
      </footer>
    </div>
  );
}
