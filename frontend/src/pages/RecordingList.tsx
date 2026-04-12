import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecordings } from '../hooks/useRecordings';
import SearchBar from '../components/SearchBar';
import RecordingList from '../components/RecordingList';

export default function RecordingListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { data, isLoading } = useRecordings(search || undefined);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Recordings</h1>
      <SearchBar value={search} onChange={setSearch} className="mb-6" />
      <RecordingList
        recordings={data?.items ?? []}
        onSelect={(id) => navigate(`/recordings/${id}`)}
        isLoading={isLoading}
      />
      {data && (
        <p className="mt-4 text-xs text-gray-400">
          {data.total} recording{data.total !== 1 ? 's' : ''} total
        </p>
      )}
    </div>
  );
}
