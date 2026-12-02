// Read-only presentation harness. Product source is imported unchanged from a detached main snapshot.
// Auth/cloud boundaries use local fixtures. Never point this harness at production APIs.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const ROOT=process.env.DINEFLOW_ROOT||path.resolve(import.meta.dirname,'../../..');
const SOURCE=process.env.DINEFLOW_SOURCE||path.join(ROOT,'.rebuild-check/latest-main');
const OUT=path.join(ROOT,'docs/presentation/assets/screenshots');
const TMP=path.join(ROOT,'.rebuild-check/presentation-harness');
const req=createRequire(path.join(ROOT,'frontend/package.json'));
const {build}=await import(pathToFileURL(req.resolve('vite')).href);
const {default:react}=await import(pathToFileURL(req.resolve('@vitejs/plugin-react')).href);
const playwright=await import(pathToFileURL(req.resolve('playwright')).href);
const {chromium}=playwright.default??playwright;
await fs.mkdir(TMP,{recursive:true});await fs.mkdir(OUT,{recursive:true});
try{await fs.symlink(path.join(ROOT,'frontend/node_modules'),path.join(TMP,'node_modules'),'junction')}catch(e){if(e.code!=='EEXIST')throw e}
const p=x=>path.join(SOURCE,'frontend',x).replaceAll('\\','/');
const auth=path.join(TMP,'auth.tsx');
await fs.writeFile(auth,`import React,{createContext,useContext,useState} from 'react';
const C=createContext<any>(null);
export function AuthProvider({children}:any){
 const q=new URLSearchParams(location.search),initial=q.get('workspace')||'customer';
 const [currentRole,setRole]=useState(initial),[isLoginPage,setLogin]=useState(q.has('login'));
 const [activeBranchId,setActiveBranchId]=useState('b-q1');
 const currentUser={id:'presentation-demo',name:initial==='customer'?'Khách Demo':'Nhân viên Demo',email:'demo@example.test',role:currentRole,roles:initial==='customer'?['customer']:initial==='admin'?['admin','staff','kitchen']:['staff','kitchen'],branchId:'b-q1',status:'active'};
 const v={currentUser,currentRole,activeBranchId,setActiveBranchId,isLoginPage,loading:false,authError:'',loginAudience:'restaurant',currentMember:{id:'presentation-demo',name:'Khách Demo',email:'demo@example.test',phone:'',points:120,tier:'Silver',favoriteItemIds:[]},switchRole:setRole,enterGuest:()=>{setRole('customer');setLogin(false)},openLogin:()=>setLogin(true),logout:async()=>setLogin(true),memberLogout:()=>{},resetPassword:async()=>{},login:async(_e:any,_p:any,r:any)=>{setRole(r);setLogin(false)},registerCustomer:async()=>{},loginWithGoogle:async()=>{},linkGoogleAccount:async()=>{}};
 return <C.Provider value={v}>{children}</C.Provider>
}export function useAuth(){return useContext(C)}
`);
await fs.writeFile(path.join(TMP,'firebase.ts'),`export const firebaseAuth={currentUser:{uid:'presentation-demo',getIdToken:async()=> 'local-presentation-fixture'}};export const firebaseDb=null;export const firebaseApp=null;export const firebaseAnalytics=null;export const isFirebaseConfigured=false;`);
const cloudText=await fs.readFile(p('src/lib/firestoreSync.ts'),'utf8');
const cloudNames=[...cloudText.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)].map(m=>m[1]);
await fs.writeFile(path.join(TMP,'cloud.ts'),cloudNames.map(n=>`export function ${n}(...args:any[]){return ${n.startsWith('is')?'false':n.startsWith('subscribe')?'()=>{}':n.startsWith('fetch')?'Promise.resolve({})':'Promise.resolve()'}}`).join('\n'));
const dataOriginal=p('src/data/duLieuKhoiTao.ts');
await fs.writeFile(path.join(TMP,'data.ts'),`import * as original from '${dataOriginal}?presentation-original';
export const initialBranches=original.initialBranches,initialCategories=original.initialCategories,initialMenuItems=original.initialMenuItems,initialTables=original.initialTables,initialVouchers=original.initialVouchers,initialOrders=original.initialOrders,initialReviews=original.initialReviews,initialAuditLogs=original.initialAuditLogs;
export const initialUsers=original.initialUsers.map((u:any,i:number)=>({...u,name:'Nhân viên Demo '+(i+1),email:'employee'+(i+1)+'@example.test',phone:''}));
export const initialCustomers=original.initialCustomers.map((u:any,i:number)=>({...u,name:'Khách Demo '+(i+1),email:'customer'+(i+1)+'@example.test',phone:''}));
export const DEMO_DEFAULT_PASSWORD='local-fixture-only';`);
await fs.writeFile(path.join(TMP,'main.tsx'),`import React from 'react';import {createRoot} from 'react-dom/client';
import {App} from '${p('src/App.tsx')}';import '${p('src/index.css')}';
import {initialMenuItems,initialTables} from '${path.join(TMP,'data.ts').replaceAll('\\','/')}';
localStorage.setItem('df_realtime_epoch','2026-11-21-fresh-v1');sessionStorage.setItem('df_dismiss_location_prompt','1');sessionStorage.setItem('dineflow_guest','true');
const now=Date.now();const statuses=['pending_confirm','preparing','item_completed','serving','pending_payment','paid','paid','paid'];
const orders=statuses.map((status,i)=>{const m=initialMenuItems[i%initialMenuItems.length],table=initialTables.filter(t=>t.branchId==='b-q1')[i%8]||initialTables[0];return {id:'demo-order-'+i,sequenceNumber:i+1,branchId:'b-q1',tableId:table.id,tableName:table.name,customerId:'presentation-demo',customerName:'Khách Demo',items:[{id:'demo-item-'+i,menuItemId:m.id,name:m.name,price:m.price,quantity:2,selectedToppings:[],removedIngredients:[],note:i===1?'Ít cay, phục vụ cùng lúc':'',status:status==='preparing'?'preparing':['paid','pending_payment','serving'].includes(status)?'served':status==='item_completed'?'ready':'pending',prepStartedAt:now-300000}],subtotal:m.price*2,discountAmount:0,surcharge:0,total:m.price*2,status,paymentMethod:status==='paid'?'cash':undefined,paymentStatus:status==='paid'?'paid':'unpaid',createdAt:now-1800000+i*10000,updatedAt:now-60000,completedAt:status==='paid'?now-100000:undefined}});
localStorage.setItem('df_orders',JSON.stringify(orders));localStorage.setItem('df_tables',JSON.stringify(initialTables.map((t,i)=>({...t,status:i<6?'occupied':t.status,currentOrderId:orders.find(o=>o.tableId===t.id&&o.status!=='paid')?.id}))));
localStorage.setItem('df_staff_calls',JSON.stringify([{id:'demo-call',branchId:'b-q1',tableId:initialTables[0].id,tableName:initialTables[0].name,type:'request_water',note:'Thêm nước lọc',status:'pending',createdAt:now-60000}]));
createRoot(document.getElementById('root')!).render(<App/>);`);
await fs.writeFile(path.join(TMP,'index.html'),`<!doctype html><html lang="vi"><head><meta charset="UTF-8"><link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Playfair+Display:wght@400;600;700&display=swap" rel="stylesheet"></head><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>`);
const employees=[{id:11,name:'Nhân viên Demo 01',email:'staff01@example.test',role:'staff',roles:['staff','kitchen'],status:'active',branch_ids:['b-q1'],branch_workspaces:['staff','kitchen']},{id:12,name:'Nhân viên Demo 02',email:'chef02@example.test',role:'kitchen',roles:['kitchen'],status:'active',branch_ids:['b-q1'],branch_workspaces:['kitchen']},{id:13,name:'Quản lý Demo',email:'manager03@example.test',role:'manager',roles:['manager'],status:'active',branch_ids:['b-q1'],branch_workspaces:['manager']}];
const config={configFile:false,root:TMP,publicDir:p('public'),plugins:[{name:'presentation-fixtures',enforce:'pre',resolveId(source,importer){if(!importer||source.includes('presentation-original'))return;const candidate=path.resolve(path.dirname(importer.split('?')[0]),source).replaceAll('\\','/');for(const [suffix,file] of [['/context/AuthContext','auth.tsx'],['/lib/firebase','firebase.ts'],['/lib/firestoreSync','cloud.ts'],['/data/duLieuKhoiTao','data.ts']])if(candidate.endsWith(suffix))return path.join(TMP,file);},configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url?.startsWith('/api/v1/'))return next();res.setHeader('Content-Type','application/json');if(req.method!=='GET'){res.statusCode=405;res.end('{}');return;}const url=req.url.split('?')[0];let data;if(url.endsWith('/workspaces'))data={...employees[0],enabled_workspaces:['staff','kitchen'],branch_id:'b-q1',version:'fixture-1'};else if(url.endsWith('/staff'))data=url.includes('b-q1')?employees:[];else data=[{id:'b-q1',name:'DineFlow Quận 1'},{id:'b-q3',name:'DineFlow Quận 3'}];res.end(JSON.stringify({data,meta:{last_page:1}}));});}},react()],resolve:{dedupe:['react','react-dom']},define:{'import.meta.env.PROD':'false','import.meta.env.VITE_API_URL':JSON.stringify('http://127.0.0.1:4187/api/v1')},server:{host:'127.0.0.1',port:4187,strictPort:true,fs:{allow:[ROOT]}},logLevel:'warn',build:{outDir:path.join(TMP,'dist'),emptyOutDir:true}};
await build(config);
const {createServer:createHttpServer}=await import('node:http');
const server=createHttpServer(async(req,res)=>{
 const pathname=decodeURIComponent((req.url||'/').split('?')[0]);
 if(pathname.startsWith('/api/v1/')){
  res.setHeader('Content-Type','application/json');
  if(req.method!=='GET'){res.statusCode=405;res.end('{}');return;}
  let data=pathname.endsWith('/workspaces')?{...employees[0],enabled_workspaces:['staff','kitchen'],branch_id:'b-q1',version:'fixture-1'}:pathname.endsWith('/staff')?(pathname.includes('b-q1')?employees:[]):[{id:'b-q1',name:'DineFlow Quận 1'},{id:'b-q3',name:'DineFlow Quận 3'}];
  res.end(JSON.stringify({data,meta:{last_page:1}}));return;
 }
 try{let file=path.join(TMP,'dist',pathname==='/'?'index.html':pathname);const ext=path.extname(file);const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.woff2':'font/woff2'};res.setHeader('Content-Type',types[ext]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.statusCode=404;res.end('Not found')}
});
await new Promise(resolve=>server.listen(4187,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,executablePath:process.env.DINEFLOW_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1.5});
const imageCache=JSON.parse(await fs.readFile(path.join(ROOT,'.rebuild-check/presentation-build/image-cache.json'),'utf8').catch(()=>'{}'));
let rejectedWrites=0;
await context.route('**/*',async route=>{const r=route.request();const u=new URL(r.url());if(imageCache[r.url()])return route.fulfill({path:imageCache[r.url()],contentType:'image/jpeg'});if(u.host==='127.0.0.1:4187')return route.continue();if(!['GET','HEAD'].includes(r.method())||/googleapis.com|firebaseio.com/.test(u.host)&&!u.host.includes('fonts.')){rejectedWrites++;return route.abort();}return route.continue();});
const page=await context.newPage();page.on('pageerror',e=>console.log('UI error:',e.message));
const manifest=[];
async function shot(name){await page.waitForFunction(()=>document.querySelector('#root')?.textContent?.length>30);await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,5000))]));await page.waitForTimeout(900);const safe={animations:'disabled',maskColor:'#FCF9EA',mask:[page.locator('img[src*="vietqr.io"]'),page.getByText('7610601622',{exact:true})]};await page.screenshot({path:path.join(OUT,name+'.png'),...safe});manifest.push({file:name+'.png',sourceCommit:'3fa863f',mode:'local demo fixture',url:new URL(page.url()).search});
if(['customer-payment','customer-cart','customer-dish-options','staff-table-qr','admin-permissions'].includes(name)){const modal=page.locator('dialog[open],.modal-content').filter({visible:true}).first();if(await modal.count()){await modal.screenshot({path:path.join(OUT,name+'-focus.png'),...safe});manifest.push({file:name+'-focus.png',sourceCommit:'3fa863f',mode:'local demo fixture',scope:'Actual modal crop'});}}
if(name==='kitchen-kds'){await page.screenshot({path:path.join(OUT,name+'-focus.png'),clip:{x:80,y:70,width:850,height:440},...safe});manifest.push({file:name+'-focus.png',sourceCommit:'3fa863f',mode:'local demo fixture',scope:'Actual preparation ticket crop'});}
console.log('Captured',name);}
async function go(query){await page.goto('http://127.0.0.1:4187/?'+query,{waitUntil:'domcontentloaded'});await page.waitForTimeout(1200);}
try{
 await go('login=1');await shot('login');
 await go('workspace=customer');await shot('customer-home-desktop');
 await page.setViewportSize({width:430,height:932});await shot('customer-home-mobile');await page.setViewportSize({width:1600,height:1000});
 console.log('CUSTOMER BUTTONS',await page.getByRole('button').allTextContents());
 await page.getByRole('button',{name:'Thực đơn',exact:true}).first().click();await shot('customer-menu-desktop');
 await page.setViewportSize({width:430,height:932});await shot('customer-menu-mobile');
 await page.setViewportSize({width:1600,height:1000});
 await page.getByRole('button',{name:'Ưu đãi',exact:true}).first().click();await shot('customer-promotions');
 await page.getByRole('button',{name:'Cửa hàng',exact:true}).first().click();await shot('customer-stores');
 await go('workspace=customer&table=t-05&branch=b-q1');
 await page.getByRole('button',{name:'Đơn hàng',exact:true}).first().click();await shot('customer-tracking');
 await page.setViewportSize({width:430,height:932});await shot('customer-tracking-mobile');await page.setViewportSize({width:1600,height:1000});
 console.log('TRACKING BUTTONS',await page.getByRole('button').allTextContents());
 const pay=page.getByRole('button',{name:/Thanh toán|Thanh Toán/}).first();if(await pay.count()){await pay.click();await shot('customer-payment');}
 await go('workspace=customer&table=t-01&branch=b-q1');
 const choose=page.getByRole('button',{name:/^Chọn (Phở|Cơm|Gỏi|Trà|Cà)/}).first();if(await choose.count()){await choose.click();await shot('customer-dish-options');const add=page.getByRole('button',{name:/Thêm vào giỏ/});if(await add.count()){await add.click();await page.getByRole('button',{name:/Giỏ hàng/}).first().click();await shot('customer-cart');}}
 await go('workspace=customer');const assistant=page.getByAltText('Trợ lý AI DineFlow').first();if(await assistant.count()){await assistant.click();await shot('customer-assistant');}
 await go('workspace=staff');await shot('staff-tables');console.log('STAFF BUTTONS',await page.getByRole('button').allTextContents());
 await page.getByRole('button',{name:'Mã QR',exact:true}).first().click();await shot('staff-table-qr');await go('workspace=staff');
 await page.getByRole('button',{name:'Danh Sách Đơn Hàng',exact:true}).click();await shot('staff-orders');
 await go('workspace=kitchen');await shot('kitchen-kds');
 await go('workspace=admin');await shot('admin-dashboard');console.log('ADMIN BUTTONS',await page.getByRole('button').allTextContents());
 for(const [label,name] of [['Quản lý đơn hàng','admin-orders'],['Quản lý khách hàng','admin-crm'],['Nhân sự & Phân quyền','admin-personnel'],['Cài đặt hệ thống','admin-settings'],['Thực đơn & Topping','admin-menu'],['Quản lý bàn & Mã QR','admin-tables']]){
  const target=page.getByRole('button').filter({hasText:label}).first();if(await target.count()){await target.click();await shot(name);}
  if(name==='admin-personnel'){console.log('PERSONNEL BUTTONS',await page.getByRole('button').allTextContents());const perm=page.getByRole('button',{name:/Phân quyền|Quyền hỗ trợ/}).last();if(await perm.count()){await perm.click();await shot('admin-permissions');await page.keyboard.press('Escape');}}
 }
 await fs.writeFile(path.join(OUT,'manifest.json'),JSON.stringify({capturedAt:new Date().toISOString(),productionWrites:0,blockedRequests:rejectedWrites,fixtureDisclosure:'Actual React components from main 3fa863f; isolated demo data and local identity/API fixtures. Not production screenshots or proof of end-to-end deployment.',screenshots:manifest},null,2));
}finally{await browser.close();await server.close();}
