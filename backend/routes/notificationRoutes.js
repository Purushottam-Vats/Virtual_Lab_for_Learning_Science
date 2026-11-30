const router = require('express').Router();
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { objectId } = require('../validators/common');
const c = require('../controllers/notificationController');

router.use(authenticate);
router.get('/', c.list);
router.post('/read-all', c.markAllRead);
router.patch('/:id/read', validate({ params: z.object({ id: objectId }) }), c.markRead);

module.exports = router;
