const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const KnowledgeDocument = require('../models/KnowledgeDocument');
const AIConfig = require('../models/AIConfig');
const aiBridgeService = require('../services/aiBridgeService');

const searchSchema = z.object({
  query: z.string().min(1).max(1000),
  topK: z.number().int().min(1).max(15).optional(),
  threshold: z.number().min(0).max(1).optional(),
});

async function listDocuments(req, res, next) {
  try {
    const documents = await KnowledgeDocument.find()
      .sort({ createdAt: -1 })
      .populate('uploadedBy', 'name email')
      .lean();
    return res.json({ documents });
  } catch (err) {
    return next(err);
  }
}

async function uploadDocument(req, res, next) {
  let docRecord = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a PDF, DOCX, or TXT file' });
    }

    const aiConfig = await AIConfig.getOrCreateDefault();
    const chunkSize = parseInt(req.body.chunkSize || aiConfig.defaultChunkSize || 800, 10);
    const chunkOverlap = parseInt(req.body.chunkOverlap || aiConfig.defaultChunkOverlap || 150, 10);
    const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');

    docRecord = await KnowledgeDocument.create({
      filename: req.file.filename,
      originalName: req.file.originalname,
      fileType: ext,
      fileSize: req.file.size,
      uploadedBy: req.user._id,
      processingStatus: 'processing',
      chunkSize,
      chunkOverlap,
    });

    const ingestResult = await aiBridgeService.ingestDocument({
      documentId: docRecord._id,
      filePath: req.file.path,
      originalName: req.file.originalname,
      fileType: ext,
      uploadedBy: req.user._id,
      chunkSize,
      chunkOverlap,
    });

    docRecord.processingStatus = 'completed';
    docRecord.chunkCount = ingestResult.chunk_count || 0;
    await docRecord.save();

    return res.status(201).json({
      document: docRecord,
      ingestResult,
    });
  } catch (err) {
    if (docRecord) {
      docRecord.processingStatus = 'failed';
      docRecord.errorMessage = err.message;
      await docRecord.save().catch(() => {});
    }
    return next(err);
  } finally {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
  }
}

async function deleteDocument(req, res, next) {
  try {
    const doc = await KnowledgeDocument.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Knowledge document not found' });
    }

    await aiBridgeService.deleteDocumentVectors(doc._id.toString()).catch((err) => {
      if (doc.processingStatus === 'completed') {
        throw err;
      }
    });

    await doc.deleteOne();
    return res.json({ message: 'Document and its embeddings deleted', documentId: req.params.id });
  } catch (err) {
    return next(err);
  }
}

async function searchKnowledge(req, res, next) {
  try {
    const { query, topK, threshold } = req.validatedBody;
    const aiConfig = await AIConfig.getOrCreateDefault();
    const results = await aiBridgeService.searchKnowledgeBase({
      query,
      topK: topK || aiConfig.topK,
      threshold: threshold ?? aiConfig.retrievalThreshold,
    });
    return res.json(results);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  searchSchema,
  listDocuments,
  uploadDocument,
  deleteDocument,
  searchKnowledge,
};
