import { FileType } from '../types/upload.types';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Validate start upload request
 */
export function validateStartUpload(body: any): {
  fileName: string;
  fileType: FileType;
  fileSize: number;
  chunkCount: number;
} {
  const { fileName, fileType, fileSize, chunkCount } = body;

  if (!fileName || typeof fileName !== 'string') {
    throw new ValidationError('fileName is required and must be a string');
  }

  if (!fileType || !Object.values(FileType).includes(fileType)) {
    throw new ValidationError(
      `fileType must be one of: ${Object.values(FileType).join(', ')}`
    );
  }

  if (!fileSize || typeof fileSize !== 'number' || fileSize <= 0) {
    throw new ValidationError('fileSize is required and must be a positive number');
  }

  if (!chunkCount || typeof chunkCount !== 'number' || chunkCount <= 0) {
    throw new ValidationError('chunkCount is required and must be a positive number');
  }

  return { fileName, fileType, fileSize, chunkCount };
}

/**
 * Validate upload part request
 */
export function validateUploadPart(
  body: any,
  file: Express.Multer.File | undefined
): {
  uploadId: string;
  chunkNumber: number;
  chunkBuffer: Buffer;
} {
  const { uploadId, chunkNumber } = body;

  if (!uploadId || typeof uploadId !== 'string') {
    throw new ValidationError('uploadId is required and must be a string');
  }

  if (chunkNumber === undefined || chunkNumber === null) {
    throw new ValidationError('chunkNumber is required');
  }

  const chunkNum = parseInt(chunkNumber, 10);
  if (isNaN(chunkNum) || chunkNum < 0) {
    throw new ValidationError('chunkNumber must be a non-negative number');
  }

  if (!file || !file.buffer) {
    throw new ValidationError('chunk file is required');
  }

  return {
    uploadId,
    chunkNumber: chunkNum,
    chunkBuffer: file.buffer
  };
}

/**
 * Validate upload ID from params
 */
export function validateUploadIdParam(uploadId: string | undefined): string {
  if (!uploadId) {
    throw new ValidationError('uploadId is required');
  }

  return uploadId;
}

/**
 * Validate complete upload request
 */
export function validateCompleteUpload(body: any): { uploadId: string } {
  const { uploadId } = body;

  if (!uploadId || typeof uploadId !== 'string') {
    throw new ValidationError('uploadId is required and must be a string');
  }

  return { uploadId };
}
