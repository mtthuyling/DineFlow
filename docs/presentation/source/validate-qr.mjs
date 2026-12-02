// Optional QR decoder dependency is isolated from the product application.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {DEMO_URL} from './deck-data.mjs';
const root=process.env.DINEFLOW_ROOT||path.resolve(import.meta.dirname,'../../..');
const runtime=process.env.DINEFLOW_RUNTIME||'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const req=createRequire(path.join(root,'.rebuild-check/presentation-qr-check/package.json'));
const jsQR=req('jsqr');
const bundled=createRequire(path.join(runtime,'node/node_modules/_resolver.cjs'));
const sharp=bundled('sharp');
const bytes=await fs.readFile(path.join(root,'docs/presentation/assets/diagrams/public-demo-qr.png'));
const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const result=jsQR(new Uint8ClampedArray(data),info.width,info.height);
if(result?.data!==DEMO_URL)throw Error('QR destination did not match');
await fs.writeFile(path.join(root,'docs/presentation/source/qr-validation.json'),JSON.stringify({decoder:'jsQR 1.4.0',decoded:result.data,imageSize:[info.width,info.height],imageSha256:crypto.createHash('sha256').update(bytes).digest('hex'),passed:true},null,2));
console.log('QR decoded:',result.data);
