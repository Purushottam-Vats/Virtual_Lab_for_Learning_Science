import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './layouts/AppShell';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import StudentDashboard from './pages/StudentDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherStudents from './pages/TeacherStudents';
import StudentDetail from './pages/StudentDetail';
import Subjects from './pages/Subjects';
import ExperimentLibrary from './pages/ExperimentLibrary';
import ExperimentDetails from './pages/ExperimentDetails';
import Workspace from './pages/Workspace';
import Assignments from './pages/Assignments';
import Profile from './pages/Profile';
import Assistant from './pages/Assistant';
import Records from './pages/Records';
import RecordView from './pages/RecordView';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/records" element={<Records />} />
          </Route>
          <Route element={<ProtectedRoute roles={['teacher']} />}>
            <Route path="/teacher" element={<TeacherDashboard />} />
            <Route path="/teacher/students" element={<TeacherStudents />} />
            <Route path="/teacher/students/:id" element={<StudentDetail />} />
          </Route>
          {/* shared by both roles */}
          <Route path="/subjects/:key" element={<ExperimentLibrary />} />
          <Route path="/experiments" element={<ExperimentLibrary />} />
          <Route path="/experiments/:slug" element={<ExperimentDetails />} />
          <Route path="/experiments/:slug/lab" element={<Workspace />} />
          <Route path="/assignments" element={<Assignments />} />
          <Route path="/records/:id" element={<RecordView />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
