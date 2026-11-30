const router = require('express').Router();
const { z } = require('zod');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { language } = require('../validators/common');
const c = require('../controllers/dashboardController');

const q = validate({ query: z.object({ lang: language.default('en') }) });

router.get('/student', authenticate, authorize('student'), q, c.student);
router.get('/teacher', authenticate, authorize('teacher'), q, c.teacher);

module.exports = router;
