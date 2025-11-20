export enum FileType {
  MP3 = 'mp3',
  WAV = 'wav'
}

export enum ChunkStatus {
  PENDING = 'Pending',
  UPLOADED = 'Uploaded'
}

export enum UploadStatus {
  IN_PROGRESS = 'InProgress',
  COMPLETE = 'Complete'
}

export interface StartUploadRequest {
  fileName: string;
  fileType: FileType;
  fileSize: number;
  chunkCount: number;
}

export interface StartUploadResponse {
  uploadId: string;
}

export interface UploadPartRequest {
  uploadId: string;
  chunkNumber: number;
  chunk: Buffer;
}

export interface UploadPartResponse {
  uploadId: string;
  chunkNumber: number;
  status: ChunkStatus;
}

export interface CompleteUploadRequest {
  uploadId: string;
}

export interface CompleteUploadResponse {
  uploadId: string;
  finalFileSize: number;
  filePath?: string;
}

export interface ChunkInfo {
  chunkNumber: number;
  status: ChunkStatus;
}

export interface StatusResponse {
  uploadId: string;
  status: UploadStatus;
  chunkCount: number;
  chunks: ChunkInfo[];
}

export interface UploadSession {
  uploadId: string;
  fileName: string;
  fileType: FileType;
  fileSize: number;
  chunkCount: number;
  chunks: Map<number, Buffer>;
  status: UploadStatus;
  filePath?: string;
  createdAt: Date;
}
