import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import ProgressBar from '../components/ProgressBar';
import Spinner from '../components/Spinner';
import useAsync from '../hooks/useAsync';
import useDebounce from '../hooks/useDebounce';
import { labService } from '../services/labService';
import { timeAgo } from '../utils/validation';

export default function TeacherStudents() {
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search.trim(), 300);
  useEffect(() => setPage(1), [grade, section, q]);

  const { data, loading, error } = useAsync(
    () => labService.teacherStudents({ grade: grade || undefined, section: section.trim() || undefined, q: q || undefined, page, limit: 20 }),
    [grade, section, q, page]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Students</h1>
        <p className="mt-1 text-sm text-slate-500">Track participation and learning progress.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <select className="input" aria-label="Filter by class" value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">All classes</option>
          {['6', '7', '8', '9', '10', '11', '12'].map((g) => <option key={g} value={g}>Class {g}</option>)}
        </select>
        <input className="input" aria-label="Filter by section" placeholder="Section" maxLength={5} value={section} onChange={(e) => setSection(e.target.value)} />
        <input className="input sm:col-span-2" type="search" aria-label="Search students" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Alert>{error}</Alert>
      {loading && !data ? <Spinner /> : data && (data.students.length === 0 ? (
        <EmptyState icon={Users} title="No students found">Try changing the filters.</EmptyState>
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs text-slate-500">
                <tr>
                  {['Student', 'Class', 'Assigned', 'Pending', 'Learning progress', 'Last active'].map((h) => <th key={h} scope="col" className="px-5 py-3 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3"><Link to={`/teacher/students/${s.id}`} className="font-medium text-slate-900 hover:text-brand-700">{s.name}</Link><p className="text-xs text-slate-500">{s.email}</p></td>
                    <td className="px-5 py-3 text-slate-700">{s.grade ? `${s.grade}${s.section || ''}` : '-'}</td>
                    <td className="px-5 py-3 text-slate-700">{s.assignmentsCompleted} / {s.assigned} done</td>
                    <td className="px-5 py-3 text-slate-700">{s.pendingAssignments}</td>
                    <td className="w-48 px-5 py-3">
                      <div className="flex items-center gap-2"><ProgressBar value={s.learningProgress} label={`${s.name} learning progress`} /><span className="w-9 text-right text-xs text-slate-600">{s.learningProgress}%</span></div>
                      <p className="mt-0.5 text-xs text-slate-500">{s.experimentsCompleted} of {data.totalExperiments} experiments</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{s.lastActiveAt ? timeAgo(s.lastActiveAt) : 'Never'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={data.pagination} onPage={setPage} />
        </>
      ))}
    </div>
  );
}
