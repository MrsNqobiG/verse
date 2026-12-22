// The app's router: React Router's own BrowserRouter, with each change of screen handed to lib/motion so it moves as one
// piece (ACC-016). BrowserRouter gives no way to do this itself: its view transitions need the data router.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router-dom';
import { morph, moveFor } from '../lib/motion';

export default function MovingRouter({ children }: { children: ReactNode }) {
  const [history] = useState(() => createBrowserHistory({ window, v5Compat: true }));
  const [at, setAt] = useState({ action: history.action, location: history.location });
  const path = useRef(history.location.pathname);
  useLayoutEffect(() => history.listen(({ action, location }) => {
    const from = path.current, next = () => setAt({ action, location });
    path.current = location.pathname;
    if (from === location.pathname) next(); // a new search or passage on the same screen
    else morph(next, moveFor(from, location.pathname, action === 'POP'));
  }), [history]);
  return <Router location={at.location} navigationType={at.action} navigator={history}>{children}</Router>;
}
