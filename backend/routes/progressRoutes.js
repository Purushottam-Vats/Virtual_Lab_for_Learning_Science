const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/progress');
const c = require('../controllers/progressController');

router.use(authenticate, authorize('student'));
router.get('/', validate({ query: schemas.listQuery }), c.list);
router.get('/:experimentId', validate({ params: schemas.experimentParam }), c.getOne);
router.post('/:experimentId/start', validate({ params: schemas.experimentParam }), c.start);
router.put('/:experimentId', validate({ params: schemas.experimentParam, body: schemas.save }), c.save);
router.post('/:experimentId/complete', validate({ params: schemas.experimentParam, body: schemas.complete }), c.complete);

module.exports = router;
