// The team's usage screen on its own, so phone tests can open it without a staff sign-in. Never part of a build.
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import StaffUsage from '../../src/screens/StaffUsage';
import '@fontsource-variable/inter'; import '@fontsource-variable/lora';
import '../../src/styles/tokens.css'; import '../../src/styles/app.css'; import '../../src/styles/phone.css'; import '../../src/styles/ui.css'; import '../../src/styles/polish.css'; import '../../src/styles/connect.css'; import '../../src/styles/content.css'; import '../../src/styles/arena.css'; import '../../src/styles/stellara.css';
createRoot(document.getElementById('root')!).render(<MemoryRouter><main className="page px"><h1>Moderation</h1><StaffUsage getToken={async () => 'test'} /></main></MemoryRouter>);
