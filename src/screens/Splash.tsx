import { useNavigate } from 'react-router-dom';
import { Mark, Wordmark } from '../components/Icons';
import { usePersist } from '../lib/store';
import { APP_NAME } from '../lib/brand';

// Mockup set-1/01. Horizon photo is cut from the approved mockup itself.
export default function Splash() {
  const go = useNavigate();
  const [, setOnboarded] = usePersist('onboarded', false);
  const start = () => { setOnboarded(true); go('/today'); };
  return (
    <main className="splash frame">
      <div className="art" role="img" aria-label={`${APP_NAME}. Approved. Unashamed. Entertained.`} />
      <div className="horizon" aria-hidden="true" />
      <div className="lips" aria-hidden="true"><Mark w={220} /></div>
      <div className="name" aria-hidden="true"><Wordmark h={92} color="#F3EFFF" weight={5} /></div>
      <p className="tagline" aria-hidden="true">APPROVED. UNASHAMED. ENTERTAINED.</p>
      <div className="mark">
        <Mark w={230} />
        <h1 className="verse"><Wordmark h={92} color="#F3EFFF" weight={4.2} /></h1>
        <p className="tag">APPROVED. UNASHAMED. ENTERTAINED.</p>
      </div>
      <div className="actions">
        <button className="continue" onClick={start}>Continue</button>
        <button className="signin" onClick={() => { setOnboarded(true); go('/you'); }}>Sign in</button>
      </div>
    </main>
  );
}
