import { lazy, Suspense } from 'react';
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
import VerseDrop from './screens/VerseDrop';
import PrayerRoom from './screens/PrayerRoom';
import ConnectMore, { ChurchFinder, Needs, PartnerNetwork } from './screens/ConnectMore';
import RoomReminders from './components/RoomReminders';
import Play from './screens/Play';
import Arena from './screens/arena/Arena';
import ArenaBoot from './components/ArenaBoot';
import UsageBoot from './components/UsageBoot';
import LeavingBoot from './components/LeavingBoot';
import CrashScreen from './components/CrashScreen';
import You from './screens/You';
import Notifications from './screens/Notifications';
import Search from './screens/Search';
import Help from './screens/Help';
import CloudBoot from './components/CloudBoot';
import Sky from './ui/sky/Sky';

// If the screens can't be fetched (offline on the first visit, or a new version just went out), say so and offer another go.
const Offline = () => <div className="scr"><div className="scr-in"><h1>That page didn't load</h1><p className="hint">Check your connection, then try again.</p><button className="btn block" onClick={() => window.location.reload()}>Try again</button></div></div>;
const Party = lazy(() => import('./screens/content/Party').catch(() => ({ default: Offline })));
const Sources = lazy(() => import('./screens/Sources').catch(() => ({ default: Offline })));
const StudyRoutes = lazy(() => import('./screens/study/index').catch(() => ({ default: Offline })));

export default function App() {
  const onboarded = localStorage.getItem('verse:onboarded') === 'true';
  return (
    <>
    <Sky />
    <CloudBoot />
    <RoomReminders />
    <ArenaBoot />
    <UsageBoot />
    <LeavingBoot />
    <CrashScreen>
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
        <Route path="/study/*" element={<Suspense fallback={<p className="hint" role="status" style={{ padding: 24 }}>Opening…</p>}><StudyRoutes /></Suspense>} />
        <Route path="/content" element={<Content />} />
        <Route path="/content/party" element={<Suspense fallback={<p className="hint" role="status" style={{ padding: 24 }}>Opening…</p>}><Party /></Suspense>} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/connect/play" element={<Play />} />
        <Route path="/connect/arena" element={<Arena />} />
        <Route path="/connect/partners" element={<Partners />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/connect/drop" element={<VerseDrop />} />
        <Route path="/connect/room" element={<PrayerRoom />} />
        <Route path="/connect/more" element={<ConnectMore />} />
        <Route path="/connect/churches" element={<ChurchFinder />} />
        <Route path="/connect/network" element={<PartnerNetwork />} />
        <Route path="/connect/needs" element={<Needs />} />
        <Route path="/connect/pulse" element={<Navigate to="/connect" replace />} />
        <Route path="/you" element={<You />} />
        <Route path="/sources" element={<Suspense fallback={<p className="hint" role="status" style={{ padding: 24 }}>Opening…</p>}><Sources /></Suspense>} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/search" element={<Search />} />
        <Route path="/help" element={<Help />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </CrashScreen>
    </>
  );
}
