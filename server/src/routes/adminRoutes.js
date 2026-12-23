const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/analytics', adminController.getAnalytics);
router.get('/users', adminController.listUsers);
router.post('/users', validateBody(adminController.createUserSchema), adminController.createUser);
router.patch('/users/:id', validateBody(adminController.updateUserSchema), adminController.updateUser);
router.get('/ai-config', adminController.getAIConfig);
router.put('/ai-config', validateBody(adminController.aiConfigSchema), adminController.updateAIConfig);

module.exports = router;
