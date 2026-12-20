import { Navigate, Route, Routes } from 'react-router-dom';
import Shell from './components/Shell';
import Splash from './screens/Splash';
import Today from './screens/Today';
import Bible from './screens/Bible';
import Study from './screens/Study';
import Plans from './screens/Plans';
import Planner from './screens/Planner';
import Focus from './screens/Focus';
import Partners from './screens/Partners';
import Admin from './screens/Admin';
import Content from './screens/Content';
import Connect from './screens/Connect';
import Play from './screens/Play';
import You from './screens/You';
import Notifications from './screens/Notifications';
import Search from './screens/Search';
import CloudBoot from './components/CloudBoot';
import Sky from './ui/sky/Sky';

export default function App() {
  const onboarded = localStorage.getItem('verse:onboarded') === 'true';
  return (
    <>
    <Sky />
    <CloudBoot />
    <Routes>
      <Route path="/" element={<Navigate to={onboarded ? '/today' : '/welcome'} replace />} />
      <Route path="/welcome" element={<Splash />} />
      <Route element={<Shell />}>
        <Route path="/today" element={<Today />} />
        <Route path="/bible" element={<Bible />} />
        <Route path="/study" element={<Study />} />
        <Route path="/study/plans" element={<Plans />} />
        <Route path="/study/planner" element={<Planner />} />
        <Route path="/study/focus" element={<Focus />} />
        <Route path="/content" element={<Content />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/connect/play" element={<Play />} />
        <Route path="/connect/partners" element={<Partners />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/connect/needs" element={<Navigate to="/connect" replace />} />
        <Route path="/connect/pulse" element={<Navigate to="/connect" replace />} />
        <Route path="/you" element={<You />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/search" element={<Search />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
