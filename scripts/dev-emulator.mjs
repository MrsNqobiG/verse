// Local development against the Firebase emulators (project "demo-verse"), never the live project.
// Usage: node scripts/dev-emulator.mjs [port]. Needs Java 25+: JAVA_HOME, or a portable JDK in %LOCALAPPDATA%/verse-dev/jdk.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env, VITE_FB_EMULATOR: '1', VITE_FB_PROJECT_ID: 'demo-verse', VITE_FB_API_KEY: 'demo-key', VITE_FB_AUTH_DOMAIN: 'demo-verse.firebaseapp.com', VITE_FB_APP_ID: '1:1:web:1' };
const jdkDir = join(process.env.LOCALAPPDATA ?? '', 'verse-dev', 'jdk');
if (existsSync(jdkDir)) { // the portable JDK wins: an older system Java breaks firebase-tools
  const jdk = readdirSync(jdkDir).find((d) => d.startsWith('jdk-'));
  if (jdk) { env.JAVA_HOME = join(jdkDir, jdk); env.PATH = `${join(env.JAVA_HOME, 'bin')}${process.platform === 'win32' ? ';' : ':'}${env.PATH}`; }
}
const port = String(Number(process.argv[2] ?? 5176));
// One command line, so the quoted inner command survives the shell on Windows and elsewhere.
spawn(`npx firebase emulators:exec --only auth,firestore --project demo-verse "npx vite --port ${port} --strictPort"`, { cwd: root, env, stdio: 'inherit', shell: true });
