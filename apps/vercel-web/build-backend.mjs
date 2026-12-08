// Mengompilasi backend NestJS dari ../api ke backend/dist agar ikut dibundel
// ke Vercel Function api/gateway.js. Butuh dependensi ../api sudah terpasang.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const api = resolve('../api');
rmSync('backend/dist', { recursive: true, force: true });
execFileSync(process.execPath, [
  resolve(api, 'node_modules/typescript/bin/tsc'),
  '-p', resolve(api, 'tsconfig.build.json'),
  '--outDir', resolve('backend/dist'),
  '--incremental', 'false',
], { stdio: 'inherit' });
console.log('Backend apps/api dikompilasi ke backend/dist');
