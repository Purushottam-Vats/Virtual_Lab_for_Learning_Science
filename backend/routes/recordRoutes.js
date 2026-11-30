const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/record');
const c = require('../controllers/recordController');

router.use(authenticate);
router.get('/', authorize('student'), c.list);
router.post('/generate', authorize('student'), validate({ body: schemas.generate }), c.generate);
router.get('/:id', validate({ params: schemas.idParam }), c.getOne);
router.put('/:id', authorize('student'), validate({ params: schemas.idParam, body: schemas.update }), c.update);
router.post('/:id/refresh', authorize('student'), validate({ params: schemas.idParam, body: schemas.refresh }), c.refresh);
router.post('/:id/submit', authorize('student'), validate({ params: schemas.idParam, body: schemas.submit }), c.submit);
router.post('/:id/downloaded', authorize('student'), validate({ params: schemas.idParam }), c.downloaded);

module.exports = router;
