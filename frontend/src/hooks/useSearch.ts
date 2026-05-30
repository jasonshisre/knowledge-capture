import { useState, useCallback } from 'react';
import { api } from '../lib/api';

interface SearchResult {
  videoId: string;
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  score: number;
}

export function useSearch() {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) { setResults([]); return; }
    setIsSearching(true);
    try {
      const { results } = await api.search(query);
      setResults(results);
    } finally {
      setIsSearching(false);
    }
  }, []);

  return { results, isSearching, search };
}
