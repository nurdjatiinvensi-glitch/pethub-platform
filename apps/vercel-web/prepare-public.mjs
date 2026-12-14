import {mkdir,copyFile,cp,readdir} from 'node:fs/promises';
await mkdir('public',{recursive:true});
for(const f of await readdir('.'))if(/\.(html|css|js)$/.test(f)&&!f.endsWith('-original.js'))await copyFile(f,'public/'+f);
await cp('assets','public/assets',{recursive:true});
