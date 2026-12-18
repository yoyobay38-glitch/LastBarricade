import {createServer} from 'node:http';
import {existsSync,readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
const files=new Map();
try{
 const portable=new URL('Zombie_V83_Diagnostic.html',import.meta.url);
 if(existsSync(portable))files.set('/',{mime:'text/html',content:readFileSync(portable)});
 else for(const [route,name,mime] of [['/','diagnostic.html','text/html'],['/diagnostic.js','diagnostic.js','text/javascript']])
  files.set(route,{mime,content:readFileSync(new URL(name,import.meta.url))});
}catch(e){console.error(e.message);process.exit(1);}
const server=createServer((req,res)=>{
 const file=files.get(req.url);
 if(!file||req.method!=='GET'){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':file.mime+'; charset=utf-8','Cache-Control':'no-store'}).end(file.content);
});
server.on('error',e=>{console.error(e.message);process.exit(1);});
server.listen(0,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+server.address().port+'/';
 console.log('V8.3 diagnostic · '+url);
 if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url]).on('error',e=>console.error(e.message));
});
