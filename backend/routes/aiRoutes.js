const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const aiLimiter = require('../middleware/aiLimiter');
const schemas = require('../validators/ai');
const c = require('../controllers/aiController');

router.use(authenticate);
router.get('/status', c.status);
router.post('/chat', validate({ body: schemas.chat }), aiLimiter, c.chat);

module.exports = router;
