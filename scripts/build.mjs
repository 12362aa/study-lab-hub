import {mkdir,rm,readFile,writeFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=new URL('../dist/',import.meta.url);
const files=['index.html','styles.css','favicon.svg','manifest.webmanifest','sw.js','src/app.js','src/posters.js','src/data.js','src/storage.js','src/review-session.js','src/assets/fonts/Tajawal-Regular.ttf','src/assets/fonts/Tajawal-Bold.ttf','src/assets/fonts/OFL.txt'];
// Validate every release input before replacing the preceding output.
const sources=new Map();
for(const file of files){const path=new URL('../'+file,import.meta.url);const info=await lstat(path);if(!info.isFile()||info.isSymbolicLink())throw Error('Invalid release input: '+file);sources.set(file,await readFile(path));}
const outputPath=fileURLToPath(out);
if(resolve(outputPath)!==resolve(root,'dist'))throw Error('Invalid release destination');
try{if((await lstat(out)).isSymbolicLink())throw Error('Refusing a linked dist');}catch(error){if(error.code!=='ENOENT')throw error;}
const hash=createHash('sha256');for(const file of files){hash.update(file);hash.update(sources.get(file));}const version=hash.digest('hex').slice(0,16);
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const manifest=[];
for(const file of files){const destination=new URL(file,out);await mkdir(dirname(fileURLToPath(destination)),{recursive:true});let bytes=sources.get(file);if(file==='sw.js')bytes=Buffer.from(bytes.toString('utf8').replace('__BUILD_VERSION__',version));await writeFile(destination,bytes);manifest.push({path:file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
await writeFile(new URL('.nojekyll',out),'');manifest.push({path:'.nojekyll',bytes:0,sha256:createHash('sha256').update('').digest('hex')});
await writeFile(new URL('release.json',out),JSON.stringify({schemaVersion:1,version,files:manifest},null,2)+'\n');
console.log(`Built ${manifest.length} payload files in dist/ (offline version ${version}); release.json contains SHA256 hashes.`);
