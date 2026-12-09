// Gera o site estático (pasta out/) e publica no Vercel, no projeto "queiroz-escala".
// Precisa do Vercel CLI logado na conta (npx vercel login) na primeira vez.
import { execSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
execSync('npx next build', { cwd: root, stdio: 'inherit' });
execSync('npx vercel deploy out --prod --yes --name queiroz-escala', { cwd: root, stdio: 'inherit' });
console.log('\nPronto: https://queiroz-escala.vercel.app');
