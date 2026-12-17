import { BrowserRouter, Route, Routes } from 'react-router-dom';
import FoundationPage from './pages/FoundationPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<FoundationPage />} />
      </Routes>
    </BrowserRouter>
  );
}
