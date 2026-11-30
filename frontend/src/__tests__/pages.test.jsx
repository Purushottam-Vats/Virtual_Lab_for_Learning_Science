import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { I18nProvider } from '../context/I18nContext';
import { session } from '../services/api';
import { authService } from '../services/authService';
import { labService } from '../services/labService';

vi.mock('../services/authService', () => ({
  authService: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn() },
}));
vi.mock('../services/labService', () => ({
  labService: Object.fromEntries(
    ['subjects', 'experiments', 'experiment', 'studentDashboard', 'teacherDashboard', 'myProgress', 'startExperiment', 'assignments', 'createAssignment',
      'updateAssignment', 'reviewAssignment', 'deleteAssignment', 'setAssignmentStatus', 'students', 'teacherStudents', 'teacherStudent', 'notifications',
      'markNotificationRead', 'markAllNotificationsRead'].map((k) => [k, vi.fn()])
  ),
}));

const student = { id: 's1', name: 'Ananya R', email: 'a@example.com', role: 'student', grade: '9', section: 'A', school: 'GHS', preferredLanguage: 'en' };
const teacher = { id: 't1', name: 'Lakshmi Devi', email: 't@example.com', role: 'teacher', school: 'GHS', preferredLanguage: 'en' };

const physics = { id: 'p', key: 'physics', name: 'Physics', color: '#2563eb', icon: 'zap' };
const ohm = { id: 'e1', slug: 'ohms-law', subject: physics, topic: 'Electricity', difficulty: 'beginner', estimatedMinutes: 25, title: "Ohm's Law", objective: 'Verify Ohm\'s law.', languages: ['en', 'kn', 'hi'] };
const ohmDetail = {
  ...ohm,
  content: {
    title: "Ohm's Law", objective: 'Verify Ohm\'s law.', introduction: 'V equals I times R.',
    equipment: ['Battery', 'Resistor'], steps: ['Connect the circuit.', 'Note the readings.'],
    explanation: 'The V-I graph is a straight line.', relatedQuestions: ['What if voltage doubles?'], ruralContext: 'Irrigation pump cables.',
  },
  quiz: [{}, {}, {}],
};
const pageOf = (items, key) => ({ [key]: items, pagination: { page: 1, limit: 20, total: items.length, pages: 1 } });

const assignment = (over = {}) => ({
  id: 'a1', status: 'assigned', dueDate: new Date(Date.now() + 5 * 86400000).toISOString(), instructions: 'Take 5 readings', isOverdue: false,
  experiment: { id: 'e1', slug: 'ohms-law', title: "Ohm's Law" }, subject: { name: 'Physics' }, teacher: { name: 'Lakshmi Devi' },
  student: { id: 's1', name: 'Ananya R', grade: '9', section: 'A' }, ...over,
});

const renderAt = (path, user) => {
  session.save('tok', user);
  authService.me.mockResolvedValue(user);
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider><I18nProvider><App /></I18nProvider></AuthProvider>
    </MemoryRouter>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  authService.updateProfile.mockResolvedValue(student);
  labService.notifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
  labService.subjects.mockResolvedValue([
    { ...physics, description: 'Electricity and light', experimentCount: 3 },
    { id: 'c', key: 'chemistry', name: 'Chemistry', description: 'Acids and bases', icon: 'flask-conical', color: '#0d9488', experimentCount: 3 },
  ]);
  labService.experiments.mockResolvedValue(pageOf([ohm], 'experiments'));
  labService.experiment.mockResolvedValue(ohmDetail);
  labService.myProgress.mockResolvedValue([]);
  labService.assignments.mockResolvedValue(pageOf([assignment()], 'assignments'));
  labService.students.mockResolvedValue(pageOf([{ id: 's1', name: 'Ananya R', grade: '9', section: 'A' }], 'students'));
});

describe('navigation', () => {
  test('students see student links; teachers see the Students link instead of Subjects', async () => {
    labService.studentDashboard.mockResolvedValue({ stats: { totalExperiments: 9, completed: 0, inProgress: 0, pendingAssignments: 0, overdueAssignments: 0, learningProgress: 0 }, subjectProgress: [], recent: [], upcoming: [], recommended: [] });
    const { unmount } = renderAt('/student', student);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Subjects' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Students' })).not.toBeInTheDocument();
    unmount();

    labService.teacherDashboard.mockResolvedValue({ stats: { totalStudents: 1, totalExperiments: 9, assigned: 0, completed: 0, pendingSubmissions: 0, awaitingReview: 0, overdue: 0 }, studentProgress: [], subjectProgress: [], pendingReviews: [], recentActivities: [] });
    renderAt('/teacher', teacher);
    const nav2 = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav2).getByRole('link', { name: 'Students' })).toBeInTheDocument();
    expect(within(nav2).queryByRole('link', { name: 'Subjects' })).not.toBeInTheDocument();
  });

  test('a teacher cannot open the student-only subjects page', async () => {
    labService.teacherDashboard.mockResolvedValue({ stats: { totalStudents: 1, totalExperiments: 9, assigned: 0, completed: 0, pendingSubmissions: 0, awaitingReview: 0, overdue: 0 }, studentProgress: [], subjectProgress: [], pendingReviews: [], recentActivities: [] });
    renderAt('/subjects', teacher);
    expect(await screen.findByText('Welcome, Lakshmi Devi')).toBeInTheDocument();
  });
});

describe('student dashboard', () => {
  test('shows stats, recent, upcoming, recommended and subject progress', async () => {
    labService.studentDashboard.mockResolvedValue({
      stats: { totalExperiments: 9, completed: 2, inProgress: 1, pendingAssignments: 2, overdueAssignments: 1, learningProgress: 22, unreadNotifications: 0 },
      subjectProgress: [{ id: 'p', key: 'physics', name: 'Physics', icon: 'zap', color: '#2563eb', total: 3, completed: 1, inProgress: 0, percent: 33 }],
      recent: [{ ...ohm, status: 'in_progress', lastAccessedAt: new Date().toISOString() }],
      upcoming: [{ id: 'a1', status: 'assigned', dueDate: new Date().toISOString(), isOverdue: true, teacherName: 'Lakshmi Devi', experiment: { slug: 'ohms-law', title: "Ohm's Law" } }],
      recommended: [{ ...ohm, id: 'e2', slug: 'simple-pendulum', title: 'Simple Pendulum', reason: 'assigned' }],
    });
    renderAt('/student', student);
    expect(await screen.findByText('Recently accessed')).toBeInTheDocument();
    expect(screen.getByText('1 overdue')).toBeInTheDocument();
    expect(screen.getByText('22%')).toBeInTheDocument();
    expect(screen.getByText('1 of 3 completed')).toBeInTheDocument();
    expect(screen.getByText('Simple Pendulum')).toBeInTheDocument();
    expect(screen.getByText(/assigned by your teacher/)).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  test('shows an error message when the dashboard cannot load', async () => {
    labService.studentDashboard.mockRejectedValue({ code: 'ERR_NETWORK' });
    renderAt('/student', student);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });
});

describe('experiment library', () => {
  test('lists experiments and sends search and difficulty filters to the API', async () => {
    const user = userEvent.setup();
    renderAt('/experiments', student);
    expect(await screen.findByText("Ohm's Law")).toBeInTheDocument();
    expect(labService.experiments).toHaveBeenLastCalledWith(expect.objectContaining({ subject: undefined, page: 1 }));

    await user.type(screen.getByLabelText('Search experiments'), 'ohm');
    await waitFor(() => expect(labService.experiments).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'ohm' })));

    await user.selectOptions(screen.getByLabelText('Filter by difficulty'), 'intermediate');
    await waitFor(() => expect(labService.experiments).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'ohm', difficulty: 'intermediate' })));
  });

  test('a subject page requests only that subject', async () => {
    renderAt('/subjects/physics', student);
    expect(await screen.findByText('Physics experiments')).toBeInTheDocument();
    expect(labService.experiments).toHaveBeenLastCalledWith(expect.objectContaining({ subject: 'physics' }));
  });

  test('shows an empty state when nothing matches', async () => {
    labService.experiments.mockResolvedValue(pageOf([], 'experiments'));
    renderAt('/experiments', student);
    expect(await screen.findByText('No experiments found')).toBeInTheDocument();
  });

  test('changing the content language reloads the list in that language', async () => {
    const user = userEvent.setup();
    renderAt('/experiments', student);
    await screen.findByText("Ohm's Law");
    await user.selectOptions(screen.getByLabelText('Language'), 'kn');
    await waitFor(() => expect(labService.experiments).toHaveBeenLastCalledWith(expect.objectContaining({ lang: 'kn' })));
  });
});

describe('experiment details', () => {
  test('shows every required section', async () => {
    renderAt('/experiments/ohms-law', student);
    expect(await screen.findByRole('heading', { name: "Ohm's Law", level: 1 })).toBeInTheDocument();
    for (const h of ['Objective', 'Introduction', 'Virtual equipment', 'Procedure', 'Scientific explanation', 'Science around you', 'Think about it']) {
      expect(screen.getByRole('heading', { name: h })).toBeInTheDocument();
    }
    expect(screen.getByText('Connect the circuit.')).toBeInTheDocument();
    expect(screen.getByText('Irrigation pump cables.')).toBeInTheDocument();
  });

  test('a student gets a Start link that opens the lab', async () => {
    renderAt('/experiments/ohms-law', student);
    const start = await screen.findByRole('link', { name: 'Start experiment' });
    expect(start).toHaveAttribute('href', '/experiments/ohms-law/lab');
  });

  test('a student with progress sees "Continue experiment"; a finished one sees "Review experiment"', async () => {
    labService.myProgress.mockResolvedValue([{ status: 'in_progress', experiment: { slug: 'ohms-law' } }]);
    const { unmount } = renderAt('/experiments/ohms-law', student);
    expect(await screen.findByRole('link', { name: 'Continue experiment' })).toHaveAttribute('href', '/experiments/ohms-law/lab');
    unmount();
    labService.myProgress.mockResolvedValue([{ status: 'completed', experiment: { slug: 'ohms-law' } }]);
    renderAt('/experiments/ohms-law', student);
    expect(await screen.findByRole('link', { name: 'Review experiment' })).toBeInTheDocument();
  });

  test('a teacher sees Preview and Assign instead of Start', async () => {
    renderAt('/experiments/ohms-law', teacher);
    expect(await screen.findByRole('button', { name: /Assign this experiment/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Preview the simulation/ })).toHaveAttribute('href', '/experiments/ohms-law/lab');
    expect(screen.queryByRole('link', { name: 'Start experiment' })).not.toBeInTheDocument();
  });

  test('switching the language reloads the experiment in that language', async () => {
    const user = userEvent.setup();
    renderAt('/experiments/ohms-law', student);
    await screen.findByRole('heading', { name: "Ohm's Law", level: 1 });
    await user.selectOptions(screen.getByLabelText('Language'), 'hi');
    await waitFor(() => expect(labService.experiment).toHaveBeenLastCalledWith('ohms-law', 'hi'));
  });

  test('an unknown experiment shows the server message', async () => {
    labService.experiment.mockRejectedValue({ response: { status: 404, data: { message: 'Experiment not found' } } });
    renderAt('/experiments/nope', student);
    expect(await screen.findByRole('alert')).toHaveTextContent('Experiment not found');
  });
});

describe('student assignments', () => {
  test('to-do items point to the practical record: there is no direct Submit button any more', async () => {
    renderAt('/assignments', student);
    expect(await screen.findByText('Take 5 readings')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Submit/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Write practical record' })).toHaveAttribute('href', '/records');
    expect(screen.getByText(/write and submit your practical record/)).toBeInTheDocument();
  });

  test('reviewed work shows teacher feedback and marks under the Reviewed tab', async () => {
    labService.assignments.mockResolvedValue(pageOf([assignment({ status: 'reviewed', feedback: 'Well done', marks: 18 })], 'assignments'));
    const user = userEvent.setup();
    renderAt('/assignments', student);
    await screen.findByText('No assignments in this list.');
    await user.click(screen.getByRole('tab', { name: 'Reviewed' }));
    expect(await screen.findByText('Well done')).toBeInTheDocument();
    expect(screen.getByText(/18 marks/)).toBeInTheDocument();
  });

  test('students do not get the teacher "New assignment" button', async () => {
    renderAt('/assignments', student);
    await screen.findByText('Take 5 readings');
    expect(screen.queryByRole('button', { name: /New assignment/ })).not.toBeInTheDocument();
  });
});

describe('teacher assignments', () => {
  test('the form validates, then creates an assignment with the right payload', async () => {
    labService.createAssignment.mockResolvedValue({ created: [{}], skipped: [] });
    const user = userEvent.setup();
    renderAt('/assignments', teacher);
    await user.click(await screen.findByRole('button', { name: /New assignment/ }));

    const form = screen.getByRole('form', { name: 'New assignment' });
    await user.click(within(form).getByRole('button', { name: 'Assign experiment' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('Choose an experiment');

    await user.selectOptions(within(form).getByLabelText('Experiment'), 'e1');
    await user.click(within(form).getByRole('button', { name: 'Assign experiment' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('Select at least one student');

    await user.click(await within(form).findByLabelText(/Ananya R/));
    await user.click(within(form).getByRole('button', { name: 'Assign experiment' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('Choose a due date');

    fireEvent.change(within(form).getByLabelText('Due date'), { target: { value: '2099-01-15' } });
    await user.type(within(form).getByLabelText(/Instructions/), 'Take 5 readings');
    await user.click(within(form).getByRole('button', { name: 'Assign experiment' }));

    await waitFor(() => expect(labService.createAssignment).toHaveBeenCalledTimes(1));
    const payload = labService.createAssignment.mock.calls[0][0];
    expect(payload).toMatchObject({ studentIds: ['s1'], experimentId: 'e1', instructions: 'Take 5 readings' });
    expect(new Date(payload.dueDate).getFullYear()).toBe(2099);
    expect(await within(form).findByText(/Assigned to 1 student/)).toBeInTheDocument();
  });

  test('opening from an experiment page preselects it', async () => {
    renderAt('/assignments?experiment=e1', teacher);
    const form = await screen.findByRole('form', { name: 'New assignment' });
    await waitFor(() => expect(within(form).getByLabelText('Experiment')).toHaveValue('e1'));
  });

  test('reviewing needs feedback, validates marks, then saves', async () => {
    labService.assignments.mockResolvedValue(pageOf([assignment({ status: 'submitted' })], 'assignments'));
    labService.reviewAssignment.mockResolvedValue({});
    const user = userEvent.setup();
    renderAt('/assignments', teacher);
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    const dialog = screen.getByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'Save review' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Write some feedback');

    await user.type(within(dialog).getByLabelText('Feedback'), 'Good work');
    await user.type(within(dialog).getByLabelText(/Marks/), '150');
    await user.click(within(dialog).getByRole('button', { name: 'Save review' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('between 0 and 100');
    expect(labService.reviewAssignment).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByLabelText(/Marks/));
    await user.type(within(dialog).getByLabelText(/Marks/), '17');
    await user.click(within(dialog).getByRole('button', { name: 'Save review' }));
    await waitFor(() => expect(labService.reviewAssignment).toHaveBeenCalledWith('a1', { feedback: 'Good work', marks: 17 }));
  });

  test('only unstarted assignments can be edited or deleted; delete asks first', async () => {
    labService.assignments.mockResolvedValue(pageOf([assignment({ status: 'submitted', id: 'a2' }), assignment()], 'assignments'));
    labService.deleteAssignment.mockResolvedValue({});
    const user = userEvent.setup();
    renderAt('/assignments', teacher);
    await screen.findAllByText("Ohm's Law");
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(labService.deleteAssignment).toHaveBeenCalledWith('a1'));
  });
});

describe('modal', () => {
  test('typing in a dialog field keeps focus in that field (regression)', async () => {
    labService.assignments.mockResolvedValue(pageOf([assignment({ status: 'submitted' })], 'assignments'));
    const user = userEvent.setup();
    renderAt('/assignments', teacher);
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Feedback'), 'Neat');
    // the SECOND field is the one a focus-stealing bug would break
    const marks = dialog.getByLabelText(/Marks/);
    await user.type(marks, '17');
    expect(marks).toHaveValue(17);
    expect(marks).toHaveFocus();
    expect(dialog.getByLabelText('Feedback')).toHaveValue('Neat');
  });

  test('Escape closes the dialog', async () => {
    labService.assignments.mockResolvedValue(pageOf([assignment({ status: 'submitted' })], 'assignments'));
    const user = userEvent.setup();
    renderAt('/assignments', teacher);
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('teacher dashboard and student monitoring', () => {
  test('dashboard shows the six figures, progress tables and the overdue alert', async () => {
    labService.teacherDashboard.mockResolvedValue({
      stats: { totalStudents: 8, totalExperiments: 9, assigned: 7, completed: 2, pendingSubmissions: 5, awaitingReview: 1, reviewed: 1, overdue: 1 },
      studentProgress: [{ id: 's1', name: 'Ananya R', grade: '9', section: 'A', assigned: 2, completed: 1, percent: 50 }],
      subjectProgress: [{ key: 'biology', name: 'Biology', color: '#16a34a', assigned: 2, completed: 2, percent: 100 }],
      pendingReviews: [{ id: 'a9', submittedAt: new Date().toISOString(), student: { id: 's1', name: 'Ananya R' }, experiment: { title: 'Plant Cell Structure' } }],
      recentActivities: [{ id: 'x', type: 'experiment_started', createdAt: new Date().toISOString(), student: { id: 's1', name: 'Kiran Kumar' }, experiment: { title: "Ohm's Law" } }],
    });
    renderAt('/teacher', teacher);
    expect(await screen.findByText('Registered students')).toBeInTheDocument();
    const summary = within(screen.getByLabelText('Summary'));
    for (const label of ['Experiments', 'Assigned', 'Completed', 'Pending submissions', 'Awaiting review']) expect(summary.getByText(label)).toBeInTheDocument();
    expect(screen.getByText('1 assignment is overdue.', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText('Biology')).toBeInTheDocument();
    expect(screen.getByText('Plant Cell Structure', { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/started/)).toBeInTheDocument();
  });

  test('students list passes filters to the API and links to the detail page', async () => {
    labService.teacherStudents.mockResolvedValue({
      students: [{ id: 's1', name: 'Ananya R', email: 'a@example.com', grade: '9', section: 'A', assigned: 2, assignmentsCompleted: 1, pendingAssignments: 1, experimentsCompleted: 1, learningProgress: 11, lastActiveAt: new Date().toISOString() }],
      totalExperiments: 9, pagination: { page: 1, limit: 20, total: 1, pages: 1 },
    });
    const user = userEvent.setup();
    renderAt('/teacher/students', teacher);
    expect(await screen.findByRole('link', { name: 'Ananya R' })).toHaveAttribute('href', '/teacher/students/s1');
    expect(screen.getByText('1 of 9 experiments')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Filter by class'), '9');
    await waitFor(() => expect(labService.teacherStudents).toHaveBeenLastCalledWith(expect.objectContaining({ grade: '9' })));
  });

  test('student detail shows assignments, observations and activity', async () => {
    labService.teacherStudent.mockResolvedValue({
      student: { ...student },
      assignments: [assignment({ status: 'reviewed', feedback: 'Neat work', marks: 18 })],
      progress: [{ id: 'p1', status: 'completed', quizScore: 80, lastAccessedAt: new Date().toISOString(), observations: [{ label: 'Voltage', value: '6', unit: 'V' }], result: 'R = 10 ohm', experiment: { title: "Ohm's Law", subject: { name: 'Physics' } } }],
      activities: [{ id: 'x', type: 'experiment_completed', createdAt: new Date().toISOString(), experiment: { title: "Ohm's Law" } }],
    });
    renderAt('/teacher/students/s1', teacher);
    expect(await screen.findByRole('heading', { name: 'Ananya R' })).toBeInTheDocument();
    expect(screen.getByText('Feedback: Neat work')).toBeInTheDocument();
    expect(screen.getByText('Voltage')).toBeInTheDocument();
    expect(screen.getByText('Quiz score 80%')).toBeInTheDocument();
    expect(screen.getByText(/R = 10 ohm/)).toBeInTheDocument();
  });
});

describe('profile', () => {
  test('saves profile changes and updates the stored user', async () => {
    authService.updateProfile.mockResolvedValue({ ...student, name: 'Ananya Rao', preferredLanguage: 'kn' });
    const user = userEvent.setup();
    renderAt('/profile', student);
    const name = await screen.findByLabelText('Full name');
    await user.clear(name);
    await user.type(name, 'Ananya Rao');
    await user.selectOptions(screen.getByLabelText('Preferred language'), 'kn');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(authService.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ananya Rao', preferredLanguage: 'kn', grade: '9' })));
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(session.getUser().name).toBe('Ananya Rao');
  });

  test('teachers do not see class and section fields', async () => {
    renderAt('/profile', teacher);
    await screen.findByLabelText('Full name');
    expect(screen.queryByLabelText('Class')).not.toBeInTheDocument();
  });

  test('password change validates before calling the API', async () => {
    authService.changePassword.mockResolvedValue({});
    const user = userEvent.setup();
    renderAt('/profile', student);
    await user.type(await screen.findByLabelText('Current password'), 'Old12345');
    await user.type(screen.getByLabelText('New password'), 'short');
    await user.type(screen.getByLabelText('Confirm new password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(authService.changePassword).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('New password'));
    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('New password'), 'Brandnew99');
    await user.type(screen.getByLabelText('Confirm new password'), 'Brandnew99');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    await waitFor(() => expect(authService.changePassword).toHaveBeenCalledWith({ currentPassword: 'Old12345', newPassword: 'Brandnew99' }));
    expect(await screen.findByText('Password updated.')).toBeInTheDocument();
  });
});

describe('notifications', () => {
  test('shows the unread count, lists notifications and marks one as read', async () => {
    labService.notifications.mockResolvedValue({ unreadCount: 2, notifications: [
      { id: 'n1', title: 'New experiment assigned', message: "Ohm's Law - due Fri", read: false, createdAt: new Date().toISOString() },
      { id: 'n2', title: 'Your practical was reviewed', read: false, createdAt: new Date().toISOString() },
    ] });
    labService.markNotificationRead.mockResolvedValue({});
    labService.markAllNotificationsRead.mockResolvedValue({});
    labService.studentDashboard.mockResolvedValue({ stats: { totalExperiments: 9, completed: 0, inProgress: 0, pendingAssignments: 0, overdueAssignments: 0, learningProgress: 0 }, subjectProgress: [], recent: [], upcoming: [], recommended: [] });
    const user = userEvent.setup();
    renderAt('/student', student);
    const bell = await screen.findByRole('button', { name: 'Notifications, 2 unread' });
    await user.click(bell);
    await user.click(screen.getByText('New experiment assigned'));
    expect(labService.markNotificationRead).toHaveBeenCalledWith('n1');
    expect(await screen.findByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(labService.markAllNotificationsRead).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Notifications, 0 unread' })).toBeInTheDocument();
  });
});
