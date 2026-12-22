import { useNavigate } from 'react-router-dom';
import { Mark, Wordmark } from '../components/Icons';
import { usePersist } from '../lib/store';

// Welcome (mockup set-1/01, on the Stellara sky): our mark, the galaxy, and dawn on the edge of a world.
export default function Splash() {
  const go = useNavigate();
  const [, setOnboarded] = usePersist('onboarded', false);
  const start = () => { setOnboarded(true); go('/today'); };
  return (
    <main className="splash">
      <div className="limb" aria-hidden="true" />
      <div className="mark">
        <Mark w={168} />
        <h1><Wordmark h={84} color="#F3EFFF" weight={4.6} /></h1>
        <p className="tag">APPROVED. UNASHAMED. ENTERTAINED.</p>
      </div>
      <div className="actions">
        <button className="continue btn-sunset" onClick={start}>Continue</button>
        <button className="signin" onClick={() => { setOnboarded(true); go('/you'); }}>Sign in</button>
      </div>
    </main>
  );
}
