import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Swords, Users } from 'lucide-react';
import Quiz from './Quiz';
import { QUIZZES, QUIZ_OF_THE_WEEK } from '../lib/vibe';
import { Icon } from '../components/Icons';
import { ConnectHeader } from './Connect';
import { haptic, play } from '../lib/sound';
import { GameHost, GameShelf } from './games';

// Mockup set-2/04. Only finished games show here. Hosted rooms and the featured games (Wolves, Tribes,
// Holy Moly) join this page the day each one is fully playable (finishing plan, pass 7).
const CARD: Record<string, string> = { character: 'Bible Character', trope: 'Church Trope', disciple: 'Disciple Energy', snack: 'Bible Snack' };

export default function Play() {
  const [params, setParams] = useSearchParams();
  const go = useNavigate();
  const quizId = params.get('quiz');
  if (quizId) return <Quiz id={quizId} onClose={() => setParams({})} />;
  const gameId = params.get('game');
  if (gameId) return <GameHost id={gameId} onExit={() => setParams({})} />;
  const week = QUIZZES[QUIZ_OF_THE_WEEK];
  return (
    <div className="page px frame bg-twilight playpg" style={{ minHeight: '100dvh' }}>
      <div className="backdrop" aria-hidden="true" />
      <div className="page-inner">
        <ConnectHeader title="PLAY" active="Play" />
        <button className="arena-door" onClick={() => { haptic(8); go('/connect/arena'); }}>
          <Swords size={26} aria-hidden="true" />
          <span><b>The Arena</b>Duel the computer, or someone across the world. Then see where your country stands.</span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
        <div className="play-grid">
          <section className="glass room" aria-labelledby="gn">
            <div className="kicker" id="gn">Game night · one phone</div>
            <h2 className="gn-title"><Users size={26} aria-hidden="true" /> Everyone answers in secret, then passes the phone</h2>
            <p className="gn-note">Add names, play {CARD[week.id]}, and get a group reveal at the end. Works with no signal.</p>
            <div className="acts">
              <button className="btn-sunset" data-sound="none" onClick={() => { play('achievement'); haptic([10, 40, 20]); setParams({ quiz: week.id }); }}>Start game night <Icon n="arrow" size={22} /></button>
            </div>
          </section>
          <div>
            <div className="feat-head"><h2>VIBE CHECK</h2><span className="feat-note">Solo or with friends</span></div>
            <div className="games2 quizzes">
              {Object.values(QUIZZES).map((qz) => <button key={qz.id} className="glass" style={{ ['--art' as string]: `url(/img/quiz-${qz.id}.svg)` }} aria-label={`${qz.title}, ${qz.minutes} min${qz.id === QUIZ_OF_THE_WEEK ? ', quiz of the week' : ''}`} onClick={() => { haptic(8); setParams({ quiz: qz.id }); }}>
                <div className="art" style={{ backgroundImage: `url(/img/quiz-${qz.id}.svg)` }} aria-hidden="true" />
                <div className="txt" aria-hidden="true"><h3>{CARD[qz.id]}</h3><p>{qz.id === QUIZ_OF_THE_WEEK ? 'Quiz of the week' : 'Vibe Check'} · {qz.minutes} min</p></div>
              </button>)}
            </div>
          </div>
        </div>
        <GameShelf onOpen={(id) => { haptic(8); setParams({ game: id }); }} />
      </div>
    </div>
  );
}
