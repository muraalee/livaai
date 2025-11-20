import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  UploadSession,
  FileType,
  ChunkStatus,
  ChunkInfo,
  UploadStatus,
  StartUploadResponse,
  UploadPartResponse,
  StatusResponse,
  CompleteUploadResponse
} from '../types/upload.types';

class UploadService {
  private sessions: Map<string, UploadSession>;
  private readonly uploadsDir: string;

  constructor() {
    this.sessions = new Map();
    this.uploadsDir = path.join(process.cwd(), 'uploads');
    this.ensureUploadsDirExists();
  }

  /**
   * Ensure uploads directory exists
   */
  private async ensureUploadsDirExists(): Promise<void> {
    try {
      await fs.mkdir(this.uploadsDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create uploads directory:', error);
    }
  }

  /**
   * Create a new upload session
   */
  createSession(
    fileName: string,
    fileType: FileType,
    fileSize: number,
    chunkCount: number
  ): StartUploadResponse {
    const uploadId = uuidv4();

    const session: UploadSession = {
      uploadId,
      fileName,
      fileType,
      fileSize,
      chunkCount,
      chunks: new Map(),
      status: UploadStatus.IN_PROGRESS,
      createdAt: new Date()
    };

    this.sessions.set(uploadId, session);

    return { uploadId };
  }

  /**
   * Upload a chunk for an existing session
   * Handles out-of-order chunks and retries (overwrites existing chunk)
   */
  uploadChunk(
    uploadId: string,
    chunkNumber: number,
    chunkData: Buffer
  ): UploadPartResponse {
    const session = this.sessions.get(uploadId);

    if (!session) {
      throw new Error(`Upload session not found: ${uploadId}`);
    }

    if (chunkNumber < 0 || chunkNumber >= session.chunkCount) {
      throw new Error(
        `Invalid chunk number: ${chunkNumber}. Expected 0-${session.chunkCount - 1}`
      );
    }

    // Store the chunk (overwrites if already exists - handles retries)
    session.chunks.set(chunkNumber, chunkData);

    return {
      uploadId,
      chunkNumber,
      status: ChunkStatus.UPLOADED
    };
  }

  /**
   * Get status of an upload session
   */
  getStatus(uploadId: string): StatusResponse {
    const session = this.sessions.get(uploadId);

    if (!session) {
      throw new Error(`Upload session not found: ${uploadId}`);
    }

    const chunks: ChunkInfo[] = [];

    // Generate status for all expected chunks (0 to chunkCount-1)
    for (let i = 0; i < session.chunkCount; i++) {
      chunks.push({
        chunkNumber: i,
        status: session.chunks.has(i) ? ChunkStatus.UPLOADED : ChunkStatus.PENDING
      });
    }

    return {
      uploadId,
      status: session.status,
      chunkCount: session.chunkCount,
      chunks
    };
  }

  /**
   * Complete the upload and assemble the final file
   * Validates that all chunks are present
   */
  async completeUpload(uploadId: string): Promise<CompleteUploadResponse> {
    const session = this.sessions.get(uploadId);

    if (!session) {
      throw new Error(`Upload session not found: ${uploadId}`);
    }

    // Check if already completed - return cached result without re-stitching
    if (session.status === UploadStatus.COMPLETE) {
      console.log(`⚠ Upload already completed for: ${uploadId}`);
      return {
        uploadId,
        finalFileSize: session.fileSize,
        filePath: session.filePath
      };
    }

    // Validate all chunks are present
    const missingChunks: number[] = [];
    for (let i = 0; i < session.chunkCount; i++) {
      if (!session.chunks.has(i)) {
        missingChunks.push(i);
      }
    }

    if (missingChunks.length > 0) {
      throw new Error(
        `Upload incomplete. Missing chunks: ${missingChunks.join(', ')}`
      );
    }

    // Assemble chunks in order to prevent corruption
    const orderedChunks: Buffer[] = [];
    for (let i = 0; i < session.chunkCount; i++) {
      const chunk = session.chunks.get(i);
      if (chunk) {
        orderedChunks.push(chunk);
      }
    }

    const finalFile = Buffer.concat(orderedChunks);
    const finalFileSize = finalFile.length;

    // Write the final file to disk
    await this.ensureUploadsDirExists();
    const filePath = path.join(this.uploadsDir, session.fileName);
    await fs.writeFile(filePath, finalFile);

    console.log(`✓ File saved to: ${filePath} (${finalFileSize} bytes)`);

    // Update session status to COMPLETE and store filePath
    session.status = UploadStatus.COMPLETE;
    session.filePath = filePath;

    return {
      uploadId,
      finalFileSize,
      filePath
    };
  }

  /**
   * Delete a session (cleanup)
   */
  deleteSession(uploadId: string): void {
    this.sessions.delete(uploadId);
  }

  /**
   * Get session (for debugging/internal use)
   */
  getSession(uploadId: string): UploadSession | undefined {
    return this.sessions.get(uploadId);
  }
}

// Export singleton instance
export const uploadService = new UploadService();
