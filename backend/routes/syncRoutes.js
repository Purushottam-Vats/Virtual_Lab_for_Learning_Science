const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/sync');
const c = require('../controllers/syncController');

router.use(authenticate, authorize('student'));
router.post('/', validate({ body: schemas.envelope }), c.run);

module.exports = router;
