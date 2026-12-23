// The Study screens that load on first use, so opening the app stays quick.
import { Navigate, Route, Routes } from 'react-router-dom';
import Ways, { Gentle } from './Ways';
import Session from './Session';
import Topics from './Topics';
import People from './People';
import { Books, ComparePassages } from './Library';
import Cards from './Cards';
import { DocumentFinder, Questions, SermonNotes } from './Notes';
import MapScreen from './MapScreen';
import Journals from './Journals';
import Beyond from './Beyond';
import Together from './Together';
import { Growth, Kids, Leaders, Method } from './Grow';

export default function StudyRoutes() {
  return <Routes>
    <Route path="ways" element={<Ways />} /><Route path="gentle" element={<Gentle />} /><Route path="session" element={<Session />} />
    <Route path="topics" element={<Topics />} /><Route path="people" element={<People />} /><Route path="books" element={<Books />} /><Route path="compare" element={<ComparePassages />} />
    <Route path="cards" element={<Cards />} /><Route path="questions" element={<Questions />} /><Route path="sermon" element={<SermonNotes />} /><Route path="document" element={<DocumentFinder />} />
    <Route path="map" element={<MapScreen />} /><Route path="journals" element={<Journals />} /><Route path="beyond" element={<Beyond />} /><Route path="together" element={<Together />} />
    <Route path="method" element={<Method />} /><Route path="growth" element={<Growth />} /><Route path="leaders" element={<Leaders />} /><Route path="kids" element={<Kids />} />
    <Route path="*" element={<Navigate to="/study" replace />} />
  </Routes>;
}
