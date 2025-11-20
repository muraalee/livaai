import { Router, Request, Response } from 'express';
import multer from 'multer';
import { uploadService } from '../services/upload.service';
import {
  validateStartUpload,
  validateUploadPart,
  validateUploadIdParam,
  validateCompleteUpload,
  ValidationError
} from '../validators/upload.validators';

const router = Router();

// Configure multer for in-memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB per chunk max
  }
});

/**
 * POST /start
 * Create a new upload session
 */
router.post('/start', (req: Request, res: Response) => {
  try {
    const { fileName, fileType, fileSize, chunkCount } = validateStartUpload(req.body);
    const response = uploadService.createSession(fileName, fileType, fileSize, chunkCount);
    res.status(201).json(response);
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: errorMessage });
  }
});

/**
 * POST /part
 * Upload a chunk
 */
router.post('/part', upload.single('chunk'), (req: Request, res: Response) => {
  try {
    const { uploadId, chunkNumber, chunkBuffer } = validateUploadPart(req.body, req.file);
    const response = uploadService.uploadChunk(uploadId, chunkNumber, chunkBuffer);
    res.status(200).json(response);
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = errorMessage.includes('not found') ? 404 :
                       errorMessage.includes('Invalid chunk') ? 400 : 500;
    res.status(statusCode).json({ error: errorMessage });
  }
});

/**
 * GET /status/:uploadId
 * Get upload status
 */
router.get('/status/:uploadId', (req: Request, res: Response) => {
  try {
    const uploadId = validateUploadIdParam(req.params.uploadId);
    const response = uploadService.getStatus(uploadId);
    res.status(200).json(response);
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = errorMessage.includes('not found') ? 404 : 500;
    res.status(statusCode).json({ error: errorMessage });
  }
});

/**
 * POST /complete
 * Complete the upload
 */
router.post('/complete', async (req: Request, res: Response) => {
  try {
    const { uploadId } = validateCompleteUpload(req.body);
    const response = await uploadService.completeUpload(uploadId);
    res.status(200).json(response);
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = errorMessage.includes('not found') ? 404 :
                       errorMessage.includes('incomplete') ? 400 : 500;
    res.status(statusCode).json({ error: errorMessage });
  }
});

export default router;
