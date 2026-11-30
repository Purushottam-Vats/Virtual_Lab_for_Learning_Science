const router = require('express').Router();
const mongoose = require('mongoose');

router.get('/health', (_req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({ success: true, status: 'ok', database: states[mongoose.connection.readyState] || 'unknown', time: new Date().toISOString() });
});

router.use('/auth', require('./authRoutes'));
router.use('/subjects', require('./subjectRoutes'));
router.use('/experiments', require('./experimentRoutes'));
router.use('/users', require('./userRoutes'));
router.use('/assignments', require('./assignmentRoutes'));
router.use('/dashboard', require('./dashboardRoutes'));
router.use('/progress', require('./progressRoutes'));
router.use('/notifications', require('./notificationRoutes'));
router.use('/teacher', require('./teacherRoutes'));
router.use('/records', require('./recordRoutes'));
router.use('/ai', require('./aiRoutes'));
router.use('/sync', require('./syncRoutes'));

module.exports = router;
