import { Routes, Route, Link } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import RecordingListPage from './pages/RecordingList';
import RecordingDetail from './pages/RecordingDetail';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-3 flex gap-6 items-center">
        <Link to="/" className="font-semibold text-gray-900 hover:text-blue-600">
          Voice Memo Analyzer
        </Link>
        <Link to="/recordings" className="text-sm text-gray-600 hover:text-blue-600">
          Recordings
        </Link>
      </nav>
      <main className="max-w-4xl mx-auto px-6 py-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/recordings" element={<RecordingListPage />} />
          <Route path="/recordings/:id" element={<RecordingDetail />} />
        </Routes>
      </main>
    </div>
  );
}
