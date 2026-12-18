import {build} from 'esbuild';
import {mkdirSync,copyFileSync} from 'node:fs';
mkdirSync('dist',{recursive:true});
await build({entryPoints:['diagnostic.js'],bundle:true,minify:true,format:'esm',external:['node:*'],outfile:'dist/diagnostic.js'});
for(const f of ['diagnostic.html','START.bat','server.mjs'])copyFileSync(f,'dist/'+f);
copyFileSync('../zombie-animation-lab/licenses.txt','dist/licenses.txt');
// Single offline HTML for file:// use. Keep the exact dependency notices in the page.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
const require=createRequire(import.meta.url);
const notices=['three','jolt-physics'].map(name=>readFileSync(join(dirname(require.resolve(name)),'../LICENSE'),'utf8')).join('\n');
const source=readFileSync('dist/diagnostic.js','utf8').replace(/\r\n?/g,'\n');
if(/<\/script/i.test(source))throw Error('Unsafe inline script');
const hash=createHash('sha256').update(source).digest('base64');
const html=readFileSync('diagnostic.html','utf8')
 .replace("script-src 'self'", "script-src 'sha256-"+hash+"'")
 .replace('connect-src \'self\'','connect-src')
 .replace('<script type="module" src="./diagnostic.js"></script>',()=>'<script type="module">'+source+'</script>\n<!--\n'+notices+'\n-->');
writeFileSync('Zombie_V83_Diagnostic.html',html);
