# Database Schema Documentation

## MongoDB Collections (Mongoose Models)

### 1. `users` (`User`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `name` | String | Required, trimmed |
| `email` | String | Required, unique, lowercase, indexed |
| `password` | String | Required, bcrypt-hashed (`select: false`) |
| `role` | String | Enum: `customer`, `agent`, `admin` (default: `customer`), indexed |
| `isActive` | Boolean | Default: `true` |
| `company` | String | Optional customer company name |
| `phone` | String | Optional contact phone |
| `createdAt` | Date | Auto timestamp |
| `updatedAt` | Date | Auto timestamp |

### 2. `conversations` (`Conversation`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `customerId` | ObjectId | Ref: `User`, required, indexed |
| `title` | String | Auto-generated from first message |
| `status` | String | Enum: `ai_active`, `waiting_human`, `agent_active`, `resolved`, `closed` (indexed) |
| `assignedAgent` | ObjectId | Ref: `User`, nullable, indexed |
| `detectedIntent` | String | Latest intent classification |
| `category` | String | Latest query category |
| `sentiment` | String | Enum: `positive`, `neutral`, `negative`, `frustrated` |
| `aiSummary` | String | AI-generated summary for human agents |
| `escalationReason` | String | Reason if escalated |
| `resolvedBy` | String | Enum: `ai`, `human`, `null` |
| `lastMessageAt` | Date | Indexed for sorting recent conversations |
| `createdAt` | Date | Auto timestamp |

### 3. `messages` (`Message`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `conversationId` | ObjectId | Ref: `Conversation`, required, indexed |
| `sender` | String | Enum: `customer`, `ai`, `agent`, `system` |
| `senderId` | ObjectId | Ref: `User`, nullable |
| `content` | String | Required |
| `sourceReferences` | Array | `[{ documentId, filename, chunkIndex, score, snippet }]` |
| `toolsUsed` | Array | `[String]` names of tools invoked |
| `pendingAction` | Object | `{ actionId, toolName, arguments, summary, status }` |
| `metadata` | Object | `{ intent, category, sentiment, confidence, responseTimeMs }` |
| `rating` | Object | `{ score: 1 \| -1, feedback: String, ratedAt: Date }` |
| `timestamp` | Date | Default: `Date.now`, indexed |

### 4. `tickets` (`Ticket`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ticketNumber` | String | Unique human-readable ID (`TKT-1001`), indexed |
| `customerId` | ObjectId | Ref: `User`, required, indexed |
| `conversationId` | ObjectId | Ref: `Conversation`, nullable |
| `subject` | String | Required |
| `description` | String | Required |
| `category` | String | Enum: `billing`, `order`, `technical`, `account`, `general` |
| `priority` | String | Enum: `low`, `medium`, `high`, `urgent` (default: `medium`) |
| `status` | String | Enum: `open`, `in_progress`, `waiting_customer`, `resolved`, `closed` (indexed) |
| `assignedAgent` | ObjectId | Ref: `User`, nullable, indexed |
| `internalNotes` | Array | `[{ authorId, authorName, note, createdAt }]` |
| `replies` | Array | `[{ senderId, senderRole, senderName, message, createdAt }]` |
| `resolvedAt` | Date | Timestamp when marked resolved |
| `createdAt` | Date | Auto timestamp |

### 5. `orders` (`Order`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `customerId` | ObjectId | Ref: `User`, required, indexed |
| `orderId` | String | Unique external order ID (e.g. `ORD-1001`), indexed |
| `products` | Array | `[{ name, sku, quantity, price }]` |
| `orderStatus` | String | Enum: `processing`, `packed`, `shipped`, `out_for_delivery`, `delivered`, `cancelled`, `refunded` |
| `trackingNumber` | String | Carrier tracking code |
| `estimatedDelivery` | Date | Estimated delivery date |
| `totalAmount` | Number | Required |
| `createdAt` | Date | Auto timestamp |

### 6. `knowledgedocuments` (`KnowledgeDocument`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `filename` | String | Required |
| `originalName` | String | Required |
| `fileType` | String | Enum: `pdf`, `docx`, `txt` |
| `fileSize` | Number | Bytes |
| `uploadedBy` | ObjectId | Ref: `User`, required |
| `processingStatus` | String | Enum: `pending`, `processing`, `completed`, `failed` |
| `chunkCount` | Number | Default: 0 |
| `chunkSize` | Number | Configured chunk size |
| `chunkOverlap` | Number | Configured chunk overlap |
| `errorMessage` | String | Error details if `failed` |
| `createdAt` | Date | Auto timestamp |

### 7. `aiconfigs` (`AIConfig`)
Singleton configuration document for Admin AI settings:
- `systemPrompt`: Custom instructions for SupportAI agent
- `temperature`: Number (0.0 - 1.0)
- `retrievalThreshold`: Minimum similarity score (0.0 - 1.0)
- `topK`: Number of chunks to retrieve
- `defaultChunkSize`: Default document chunk size
- `defaultChunkOverlap`: Default overlap
- `escalationRules`: `{ autoEscalateNegativeSentiment, maxFailedAttempts, escalateKeywords, requireConfirmationForActions }`

## Qdrant Vector Collection (`supportai_knowledge`)
- **Vector Size**: `768` (or matched dynamically to embedding dimension)
- **Distance**: `Cosine`
- **Payload Fields**: `document_id`, `filename`, `chunk_index`, `text`, `uploaded_by`
