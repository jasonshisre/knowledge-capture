export interface Video {
  videoId: string;
  userId: string;
  title: string;
  description?: string;
  uploadDate: string;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  duration?: number;
  fileSize?: number;
  s3Key: string;
  thumbnailS3Key?: string;
  summary?: string;
  keyConcepts?: KeyConcept[];
  actionItems?: ActionItem[];
  segments?: Segment[];
  transcriptS3Key?: string;
  processingStarted?: string;
  processingCompleted?: string;
  errorMessage?: string;
}

export interface KeyConcept {
  concept: string;
  definition: string;
  timestamp: string;
  timestampSeconds: number;
}

export interface ActionItem {
  item: string;
  timestamp: string;
  timestampSeconds: number;
}

export interface Segment {
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  visualDescription: string;
  transcriptText?: string;
}

export interface NovaProResponse {
  summary: string;
  key_concepts: Array<{
    concept: string;
    definition: string;
    timestamp: string;
  }>;
  action_items: Array<{
    item: string;
    timestamp: string;
  }>;
  segments: Array<{
    start_time: string;
    end_time: string;
    topic: string;
    visual_description: string;
  }>;
}

export interface SearchResult {
  videoId: string;
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  score: number;
}

export function parseTimestamp(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}
