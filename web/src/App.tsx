import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import NotesPage from './pages/NotesPage';
import FilesPage from './pages/FilesPage';
import LinksPage from './pages/LinksPage';
import BooksPage from './pages/BooksPage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/files" element={<FilesPage />} />
        <Route path="/links" element={<LinksPage />} />
        <Route path="/books" element={<BooksPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
