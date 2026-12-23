const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');
const config = require('../config/env');

const aiClient = axios.create({
  baseURL: config.aiServiceUrl,
  timeout: 45000,
});

function internalHeaders() {
  return {
    'X-Internal-Secret': config.internalApiSecret,
  };
}

function wrapAIError(err, fallbackMsg) {
  const detail = err.response?.data?.detail || err.response?.data?.error || err.message || fallbackMsg;
  const wrapped = new Error(`AI Service Error: ${detail}`);
  wrapped.statusCode = err.response?.status && err.response.status < 500 ? err.response.status : 502;
  return wrapped;
}

async function ingestDocument({ documentId, filePath, originalName, fileType, uploadedBy, chunkSize, chunkOverlap }) {
  try {
    const form = new FormData();
    form.append('document_id', String(documentId));
    form.append('filename', originalName);
    form.append('file_type', fileType);
    form.append('uploaded_by', String(uploadedBy));
    form.append('chunk_size', String(chunkSize));
    form.append('chunk_overlap', String(chunkOverlap));
    form.append('file', fs.createReadStream(filePath), originalName);

    const { data } = await aiClient.post('/ai/ingest', form, {
      headers: {
        ...form.getHeaders(),
        ...internalHeaders(),
      },
      timeout: 120000,
    });
    return data;
  } catch (err) {
    throw wrapAIError(err, 'Failed to ingest document in AI service');
  }
}

async function deleteDocumentVectors(documentId) {
  try {
    const { data } = await aiClient.delete(`/ai/documents/${documentId}`, {
      headers: internalHeaders(),
    });
    return data;
  } catch (err) {
    throw wrapAIError(err, 'Failed to delete document vectors');
  }
}

async function searchKnowledgeBase({ query, topK = 4, threshold = 0.45 }) {
  try {
    const { data } = await aiClient.post(
      '/ai/search',
      { query, top_k: topK, threshold },
      { headers: internalHeaders() }
    );
    return data;
  } catch (err) {
    throw wrapAIError(err, 'Failed to search knowledge base');
  }
}

async function generateChatResponse({ conversationId, customerId, message, history, aiConfig }) {
  try {
    const { data } = await aiClient.post(
      '/ai/chat',
      {
        conversation_id: String(conversationId),
        customer_id: String(customerId),
        message,
        history,
        ai_config: {
          system_prompt: aiConfig.systemPrompt,
          temperature: aiConfig.temperature,
          retrieval_threshold: aiConfig.retrievalThreshold,
          top_k: aiConfig.topK,
          escalation_rules: aiConfig.escalationRules,
        },
      },
      { headers: internalHeaders() }
    );
    return data;
  } catch (err) {
    throw wrapAIError(err, 'Failed to generate AI response');
  }
}

async function confirmPendingAction({ conversationId, customerId, action, approved, history, aiConfig }) {
  try {
    const { data } = await aiClient.post(
      '/ai/confirm-action',
      {
        conversation_id: String(conversationId),
        customer_id: String(customerId),
        action,
        approved,
        history,
        ai_config: {
          system_prompt: aiConfig.systemPrompt,
          temperature: aiConfig.temperature,
          retrieval_threshold: aiConfig.retrievalThreshold,
          top_k: aiConfig.topK,
          escalation_rules: aiConfig.escalationRules,
        },
      },
      { headers: internalHeaders() }
    );
    return data;
  } catch (err) {
    throw wrapAIError(err, 'Failed to confirm AI action');
  }
}

async function summarizeConversation({ conversationId, messages }) {
  try {
    const { data } = await aiClient.post(
      '/ai/summarize',
      {
        conversation_id: String(conversationId),
        messages,
      },
      { headers: internalHeaders() }
    );
    return data;
  } catch (err) {
    throw wrapAIError(err, 'Failed to summarize conversation');
  }
}

module.exports = {
  ingestDocument,
  deleteDocumentVectors,
  searchKnowledgeBase,
  generateChatResponse,
  confirmPendingAction,
  summarizeConversation,
};
