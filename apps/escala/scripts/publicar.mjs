// Gera a versão estática com o endereço /escala e copia para a pasta escala/ do site da Unlock.
import { execSync } from 'node:child_process';
import { cpSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dest = path.resolve(root, '../../escala');
execSync('npx next build', { cwd: root, stdio: 'inherit', env: { ...process.env, BASE_PATH: '/escala' } });
if (existsSync(dest)) rmSync(dest, { recursive: true });
cpSync(path.join(root, 'out'), dest, { recursive: true });
console.log(`\nPronto: ${dest}\nDepois do git push na main, abre em seusite.com/escala/`);
