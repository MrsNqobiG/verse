import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MovingRouter from './components/MovingRouter';
import App from './App';
// Brand fonts, bundled so they work offline and nothing loads from a font server.
import '@fontsource-variable/inter';
import '@fontsource-variable/lora';
import '@fontsource-variable/lora/wght-italic.css';
import '@fontsource-variable/montserrat';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/josefin-sans/300.css';
import '@fontsource/josefin-sans/400.css';
import '@fontsource/josefin-sans/600.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/phone.css';
import './styles/ui.css';
import './styles/polish.css';
import './styles/connect.css';
import './styles/content.css';
import '@fontsource-variable/playfair-display/wght.css';
import '@fontsource-variable/playfair-display/wght-italic.css';
import './styles/stellara.css';
import './styles/scenes.css';
import './styles/bible.css';
import './styles/motion.css';

createRoot(document.getElementById('root')!).render(<StrictMode><MovingRouter><App /></MovingRouter></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
