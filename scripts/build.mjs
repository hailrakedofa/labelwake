import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const out=new URL('../dist/',import.meta.url);
mkdirSync(out,{recursive:true});
const map={CSS:read('style.css'),CORE:read('core.js'),UI:read('ui.js')};
const html=read('page.html').replace(/\/\*(CSS|CORE|UI)\*\//g,(_,k)=>map[k]);
writeFileSync(new URL('Labelwake.html',out),html);
console.log(new TextEncoder().encode(html).length+' bytes written to dist/Labelwake.html');
