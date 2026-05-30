import { getIdToken } from './auth';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const token = await getIdToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: token } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || response.statusText);
  }

  return response.json();
}

export const api = {
  getPresignedUrl: (fileName: string, contentType: string) =>
    request('/api/upload/presign', { method: 'POST', body: JSON.stringify({ fileName, contentType }) }),

  createVideo: (data: { videoId: string; title: string; description?: string; s3Key: string; fileSize: number }) =>
    request('/api/videos', { method: 'POST', body: JSON.stringify(data) }),

  listVideos: () => request('/api/videos'),

  getVideo: (id: string) => request(`/api/videos/${id}`),

  search: (query: string) => request(`/api/search?q=${encodeURIComponent(query)}`),

  deleteVideo: (id: string) => request(`/api/videos/${id}`, { method: 'DELETE' }),
};
