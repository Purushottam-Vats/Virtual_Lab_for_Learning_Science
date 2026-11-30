import api from './api';
import { cachedRead, experimentsFallback, myProgressFallback } from '../offline/catalogue';

const data = (r) => r.data;

export const labService = {
  // catalogue
  // Reads below are cached on this device (offline/catalogue.js): the network is used when it works, the saved copy when it does not.
  subjects: (lang = 'en') => cachedRead('subjects', [lang], () => api.get('/subjects', { params: { lang } }).then((r) => r.data.subjects)),
  experiments: (params) => cachedRead('experiments', [params], () => api.get('/experiments', { params }).then(data), { fallback: (ctx) => experimentsFallback(ctx, params) }),
  experiment: (idOrSlug, lang = 'en') => cachedRead('experiment', [idOrSlug, lang], () => api.get(`/experiments/${idOrSlug}`, { params: { lang } }).then((r) => r.data.experiment)),

  // dashboards
  studentDashboard: (lang = 'en') => api.get('/dashboard/student', { params: { lang } }).then(data),
  teacherDashboard: (lang = 'en') => api.get('/dashboard/teacher', { params: { lang } }).then(data),

  // student progress
  myProgress: (lang = 'en') => cachedRead('myProgress', [lang], () => api.get('/progress', { params: { lang } }).then((r) => r.data.progress), { fallback: (ctx) => myProgressFallback(ctx, lang), readThrough: false }),
  startExperiment: (experimentId) => api.post(`/progress/${experimentId}/start`).then(data),
  saveProgress: (experimentId, body) => api.put(`/progress/${experimentId}`, body).then(data),
  completeExperiment: (experimentId, body = {}) => api.post(`/progress/${experimentId}/complete`, body).then(data),

  // assignments
  assignments: (params) => api.get('/assignments', { params }).then(data),
  createAssignment: (body) => api.post('/assignments', body).then(data),
  updateAssignment: (id, body) => api.patch(`/assignments/${id}`, body).then(data),
  reviewAssignment: (id, body) => api.post(`/assignments/${id}/review`, body).then(data),
  deleteAssignment: (id) => api.delete(`/assignments/${id}`).then(data),
  setAssignmentStatus: (id, status) => api.patch(`/assignments/${id}/status`, { status }).then(data),

  // teacher
  students: (params) => api.get('/users/students', { params }).then(data),
  teacherStudents: (params) => api.get('/teacher/students', { params }).then(data),
  teacherStudent: (id, lang = 'en') => api.get(`/teacher/students/${id}`, { params: { lang } }).then(data),

  // practical records
  records: () => api.get('/records').then((r) => r.data.records),
  record: (id) => api.get(`/records/${id}`).then((r) => r.data.record),
  generateRecord: (experimentId, language) => api.post('/records/generate', { experimentId, language }).then(data),
  updateRecord: (id, body) => api.put(`/records/${id}`, body).then((r) => r.data.record),
  refreshRecord: (id, body) => api.post(`/records/${id}/refresh`, body).then((r) => r.data.record),
  submitRecord: (id, body) => api.post(`/records/${id}/submit`, body || {}).then(data),
  recordDownloaded: (id) => api.post(`/records/${id}/downloaded`).then(data),

  // notifications
  notifications: () => api.get('/notifications').then(data),
  markNotificationRead: (id) => api.patch(`/notifications/${id}/read`).then(data),
  markAllNotificationsRead: () => api.post('/notifications/read-all').then(data),
};
