import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';import{execFileSync}from'node:child_process';import{createRequire}from'node:module';import{pathToFileURL}from'node:url';
const root=process.env.DINEFLOW_ROOT||path.resolve(import.meta.dirname,'../../..'),src=process.env.DINEFLOW_SOURCE||path.join(root,'.rebuild-check/latest-main'),out=path.join(root,'docs/presentation'),tmp=path.join(root,'.rebuild-check/presentation-build');
await fs.mkdir(tmp,{recursive:true});await fs.mkdir(path.join(out,'assets/brand'),{recursive:true});
const files=execFileSync('git',['ls-files'],{cwd:src,encoding:'utf8'}).trim().split(/\r?\n/);
const inventory=[];for(const file of files){if(!/\.(tsx?|php|dart|css|md|ya?ml|rules)$/.test(file)||/lock|service.account|credentials/i.test(file))continue;const bytes=await fs.readFile(path.join(src,file)),text=bytes.toString('utf8');inventory.push({path:file,lines:text.split('\n').length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),exports:[...text.matchAll(/export\s+(?:const|function|class)\s+(\w+)/g)].map(m=>m[1]),methods:[...text.matchAll(/(?:public function|function)\s+(\w+)\s*\(/g)].map(m=>m[1]),tables:[...text.matchAll(/Schema::create\(['"]([^'"]+)/g)].map(m=>m[1])});}
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:src,encoding:'utf8'}).trim();
await fs.writeFile(path.join(out,'source/source-inventory.json'),JSON.stringify({commit,generatedAt:new Date().toISOString(),files:inventory},null,2));
const ts=createRequire(path.join(root,'frontend/package.json'))('typescript');
const data=await fs.readFile(path.join(src,'frontend/src/data/duLieuKhoiTao.ts'),'utf8');
await fs.writeFile(path.join(tmp,'menu-data.mjs'),ts.transpileModule(data,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const menu=await import(pathToFileURL(path.join(tmp,'menu-data.mjs')).href);
await fs.writeFile(path.join(out,'assets/brand/dineflow-logo.svg'),(await fs.readFile(path.join(src,'frontend/public/dineflow-logo.svg'),'utf8')).trimEnd()+'\n');
for(const name of ['viet-feast.jpg','viet-family-meal.jpg','viet-heritage.jpg'])await fs.copyFile(path.join(src,'frontend/public/images/home',name),path.join(out,'assets/brand',name));
const cache={};const imageDir=path.join(out,'assets/screenshots/media');await fs.mkdir(imageDir,{recursive:true});
for(const item of menu.initialMenuItems){if(!item.image?.startsWith('https://'))continue;const file=path.join(imageDir,item.id+'.jpg');try{const r=await fetch(item.image,{signal:AbortSignal.timeout(20000)});if(r.ok&&r.headers.get('content-type')?.startsWith('image/')){await fs.writeFile(file,new Uint8Array(await r.arrayBuffer()));cache[item.image]=file;console.log('Cached menu photo',item.id)}else console.log('Photo unavailable',item.id,r.status)}catch{console.log('Photo unavailable',item.id)}}
await fs.writeFile(path.join(tmp,'image-cache.json'),JSON.stringify(cache));
console.log(JSON.stringify({commit,reviewedFiles:inventory.length,photos:Object.keys(cache).length,tables:inventory.flatMap(x=>x.tables)}));
