import { useState, useCallback } from 'react';
import { api } from '../lib/api';

interface UploadState {
  isUploading: boolean;
  progress: number;
  error: string | null;
  upload: (file: File, title: string, description?: string) => Promise<void>;
}

export function useUpload(): UploadState {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(async (file: File, title: string, description?: string) => {
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      const { presignedUrl, videoId, s3Key } = await api.getPresignedUrl(file.name, file.type);

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        });
        xhr.addEventListener('load', () => xhr.status === 200 ? resolve() : reject(new Error('Upload failed')));
        xhr.addEventListener('error', () => reject(new Error('Upload failed')));
        xhr.open('PUT', presignedUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      await api.createVideo({ videoId, title, description, s3Key, fileSize: file.size });
      setProgress(100);
    } catch (e: any) {
      setError(e.message);
      throw e;
    } finally {
      setIsUploading(false);
    }
  }, []);

  return { isUploading, progress, error, upload };
}
