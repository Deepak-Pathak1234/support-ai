const express = require('express');
const knowledgeController = require('../controllers/knowledgeController');
const { authenticate, authorize } = require('../middleware/auth');
const { upload } = require('../config/upload');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', knowledgeController.listDocuments);
router.post('/upload', upload.single('file'), knowledgeController.uploadDocument);
router.delete('/:id', knowledgeController.deleteDocument);
router.post('/search', validateBody(knowledgeController.searchSchema), knowledgeController.searchKnowledge);

module.exports = router;
