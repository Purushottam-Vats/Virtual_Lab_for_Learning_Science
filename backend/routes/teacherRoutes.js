const router = require('express').Router();
const { z } = require('zod');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { objectId, language } = require('../validators/common');
const userSchemas = require('../validators/user');
const c = require('../controllers/teacherController');

router.use(authenticate, authorize('teacher'));
router.get('/students', validate({ query: userSchemas.listStudents }), c.students);
router.get('/students/:id', validate({ params: z.object({ id: objectId }), query: z.object({ lang: language.default('en') }) }), c.studentDetail);

module.exports = router;
