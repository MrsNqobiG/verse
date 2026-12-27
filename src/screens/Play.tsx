import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, ListOrdered, Smartphone, Swords, Trophy, UserPlus } from 'lucide-react';
import { usePersist } from '../lib/store';
import { NIGHT_KEY, readNight, upNext } from '../lib/games/night';
import Quiz from './Quiz';
import { QUIZZES, QUIZ_OF_THE_WEEK } from '../lib/vibe';
import { Steps, Tip } from '../ui/Tip';
import { ConnectHeader } from './Connect';
import { haptic, play } from '../lib/sound';
import { GameHost, GameShelf } from './games';
import GameNight from './games/night';

// Mockup set-2/04. Only finished games show here. Hosted rooms and the featured games (Wolves, Tribes,
// Holy Moly) join this page the day each one is fully playable (finishing plan, pass 7).
const CARD: Record<string, string> = { character: 'Bible Character', trope: 'Church Trope', disciple: 'Disciple Energy', snack: 'Bible Snack', duo: 'Bible Duo' };

export default function Play() {
  const [params, setParams] = useSearchParams();
  const go = useNavigate();
  const [saved] = usePersist<unknown>(NIGHT_KEY, null);
  const night = readNight(saved), going = !!night?.begun && upNext(night) >= 0;
  const quizId = params.get('quiz');
  if (quizId) return <Quiz id={quizId} onClose={() => setParams({})} />;
  const gameId = params.get('game');
  if (gameId) return <GameHost id={gameId} onExit={() => setParams({})} />;
  if (params.get('night')) return <GameNight onExit={() => setParams({})} />;
  return (
    <div className="page px frame bg-twilight playpg" style={{ minHeight: '100dvh' }}>
      <div className="backdrop" aria-hidden="true" />
      <div className="page-inner">
        <ConnectHeader title="PLAY" active="Play" />
        <button className="arena-door" onClick={() => { haptic(8); go('/connect/arena'); }}>
          <Swords size={26} aria-hidden="true" />
          <span><b>The Arena</b>Duel the computer, or the world</span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
        <section className="gn" aria-labelledby="gn">
          <div className="head-row"><h2 id="gn" className="gn-title">Game night</h2><Tip about="game night" text="Three or five games in a row for the same people, on one phone. The scores carry from game to game, and somebody goes home MVP. It works with no signal once the games have been opened here before." /></div>
          <Steps label="How game night works" items={[[UserPlus, 'Add names'], [ListOrdered, 'Get a lineup'], [Smartphone, 'Pass it on'], [Trophy, 'Crown someone']]} />
          <button className="btn-sunset" data-sound="none" onClick={() => { play('achievement'); haptic([10, 40, 20]); setParams({ night: '1' }); }}>{going ? 'Carry on with game night' : 'Start game night'}</button>
        </section>
        <section className="shelf" aria-labelledby="vibes"><h2 id="vibes">Vibe check</h2>
          <div className="shelf-grid">
            {Object.values(QUIZZES).map((qz) => { const about = `${qz.minutes} min, ${qz.duo ? 'for two' : 'solo or with friends'}${qz.id === QUIZ_OF_THE_WEEK ? ', quiz of the week' : ''}`; return <button key={qz.id} className="shelf-card" title={about} aria-label={`${CARD[qz.id]}. ${about}`} onClick={() => { haptic(8); setParams({ quiz: qz.id }); }}>
              <img className="game-art" src={`/img/quiz-${qz.id}.svg`} alt="" /><b>{CARD[qz.id]}</b>{qz.id === QUIZ_OF_THE_WEEK && <em>This week</em>}
            </button>; })}
          </div>
        </section>
        <GameShelf onOpen={(id) => { haptic(8); setParams({ game: id }); }} />
      </div>
    </div>
  );
}
