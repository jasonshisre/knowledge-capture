import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSearch } from '../hooks/useSearch';
import SearchBar from '../components/SearchBar';
import SearchResults from '../components/SearchResults';

export default function Search() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const { results, isSearching, search } = useSearch();

  useEffect(() => {
    if (query) search(query);
  }, [query, search]);

  return (
    <div className="space-y-6">
      <SearchBar initialQuery={query} />
      {isSearching ? (
        <p className="text-gray-500">Searching...</p>
      ) : (
        <SearchResults results={results} />
      )}
    </div>
  );
}
