import fs from 'node:fs/promises';import path from 'node:path';import{createRequire}from'node:module';import{pathToFileURL}from'node:url';import{spawnSync}from'node:child_process';
import{BRAND as C,productSlides,portfolioSlides,SOURCE_COMMIT,DEMO_URL}from'./deck-data.mjs';
process.on('uncaughtException',e=>{console.error('BUILD_ERROR:',String(e.message).slice(0,3000));process.exit(1)});
const ROOT=process.env.DINEFLOW_ROOT||path.resolve(import.meta.dirname,'../../..');
const RUNTIME=process.env.DINEFLOW_RUNTIME||'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const SKILL=process.env.DINEFLOW_PRESENTATION_SKILL||'C:/Users/user/.codex/plugins/cache/openai-primary-runtime/presentations/26.1201.11735/skills/presentations';
process.env.RUNTIME_NODE_MODULES=path.join(RUNTIME,'node/node_modules');
const OUT=path.join(ROOT,'docs/presentation'),TMP=path.join(ROOT,'.rebuild-check/presentation-build');
const RUN=String(Date.now());
const require=createRequire(path.join(RUNTIME,'node/node_modules/_resolver.cjs'));
const{Presentation,PresentationFile}=await import(pathToFileURL(require.resolve('@oai/artifact-tool')).href);
const{makeSpeakerNotesParagraphs,finalizePresentation}=await import(pathToFileURL(path.join(SKILL,'container_tools/artifact_tool_utils.mjs')).href);
const{defineLayoutSlot,fillLayoutSlot,addSlideNumber}=await import(pathToFileURL(path.join(SKILL,'container_tools/native_layout_slots.mjs')).href);
const appRequire=createRequire(path.join(ROOT,'frontend/package.json'));
const QRCode=appRequire('qrcode');
await fs.mkdir(TMP,{recursive:true});await fs.mkdir(path.join(OUT,'assets/diagrams'),{recursive:true});
await QRCode.toFile(path.join(OUT,'assets/diagrams/public-demo-qr.png'),DEMO_URL,{width:720,margin:2,color:{dark:C.ink,light:C.white},errorCorrectionLevel:'M'});
const logo=await fs.readFile(path.join(OUT,'assets/brand/dineflow-logo.svg'),'utf8');
const sharp=require('sharp');
await sharp(Buffer.from(logo)).resize(768,768).png().toFile(path.join(OUT,'assets/brand/dineflow-logo.png'));
const imageBytes=new Map();for(const dir of ['screenshots','brand','diagrams'])for(const file of await fs.readdir(path.join(OUT,'assets',dir))){if(!/\.(png|jpe?g)$/i.test(file))continue;const bytes=await fs.readFile(path.join(OUT,'assets',dir,file));imageBytes.set(file,{blob:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),contentType:/\.png$/i.test(file)?'image/png':'image/jpeg'});}
await fs.writeFile(path.join(OUT,'source/deck-content.json'),JSON.stringify({sourceCommit:SOURCE_COMMIT,demoUrl:DEMO_URL,brand:C,productSlides,portfolioSlides},null,2));
const none={style:'solid',fill:'none',width:0};
function box(s,name,x,y,w,h,fill=C.white,border='none',round=false){return s.shapes.add({name,geometry:round?'roundRect':'rect',position:{left:x,top:y,width:w,height:h},fill,line:border==='none'?none:{style:'solid',fill:border,width:1.2}})}
function text(s,value,x,y,w,h,size=24,color=C.ink,bold=false,name='Body'){const t=box(s,name,x,y,w,h,'none');t.text=value;t.text.style={typeface:C.font,fontSize:`${size}pt`,color,bold,verticalAlignment:'top',insets:0,wrap:'word'};return t;}
function img(s,name,x,y,w,h,fit='contain'){const key=imageBytes.has(name+'-focus.png')?name+'-focus.png':/\.(png|jpg)$/.test(name)?name:name+'.png';const source=imageBytes.get(key);if(!source)throw Error('Missing image '+key);s.images.add({...source,alt:name,fit,position:{left:x,top:y,width:w,height:h}})}
function screen(s,name,x,y,w,h){box(s,'Device frame',x-8,y-8,w+16,h+16,C.ink,'none',true);img(s,name,x,y,w,h);}
function arrow(s,a,b,from='right',to='left'){return s.shapes.connect(a,b,{kind:'elbow',fromSide:from,toSide:to,line:{style:'solid',fill:C.sage,width:2.2},tail:{type:'triangle',width:'med',length:'med'}})}
function node(s,label,x,y,w=210,h=85,fill=C.white,size=22){const a=box(s,label,x,y,w,h,fill,C.soft,true);a.text=label;a.text.style={typeface:C.font,fontSize:`${size}pt`,color:C.ink,bold:true,alignment:'center',verticalAlignment:'middle',insets:8};return a;}
function points(s,items,x,y,w,size=24,gap=108){items.forEach((item,i)=>{text(s,String(i+1).padStart(2,'0'),x,y+i*gap,42,45,18,C.hover,true);text(s,item,x+56,y+i*gap,w-56,gap-14,size,C.ink,false);});}
function screenshotCaption(s,lang='vi'){text(s,lang==='vi'?'Giao diện React thực tế, chạy local với dữ liệu demo':'Actual React UI, isolated local demo data',60,625,1040,24,11,C.muted,false,'Source note');}
function flow(s,labels,y=285){const n=labels.length,w=n===5?204:252,gap=n===5?28:35;const start=(1280-(n*w+(n-1)*gap))/2;const nodes=labels.map((label,i)=>{text(s,String(i+1).padStart(2,'0'),start+i*(w+gap),y-69,w,52,32,C.primary,true);return node(s,label,start+i*(w+gap),y,w,116,i%2?C.white:C.cream,23)});for(let i=0;i<n-1;i++)arrow(s,nodes[i],nodes[i+1]);}
function architecture(s,lang){const web=node(s,'React + TypeScript',60,222,280,95,C.cream);const auth=node(s,'Firebase Auth',440,190,290,85);const cloud=node(s,'Cloud Firestore',440,390,290,95);const api=node(s,'Laravel REST API',870,222,330,95,C.cream);const db=node(s,'MySQL',870,440,330,85);arrow(s,web,auth);arrow(s,web,cloud,'bottom','left');arrow(s,web,api,'top','top');arrow(s,api,db,'bottom','top');arrow(s,api,cloud,'bottom','right');text(s,lang==='vi'?'Nhân sự':'Personnel',785,155,190,35,17,C.hover,true);text(s,lang==='vi'?'Dữ liệu Web':'Web data',375,510,280,30,18,C.muted);text(s,lang==='vi'?'Đồng bộ hồ sơ quyền':'Profile synchronization',783,355,400,40,16,C.muted);text(s,lang==='vi'?'Backend có thêm API bàn, đơn, thanh toán. Web chính chưa dùng toàn bộ đường API.':'Additional workflow APIs exist. The main Web client does not use every API path.',60,565,1140,55,19,C.muted);}
function erd(s,detail=false){if(!detail){const a=node(s,'Người dùng',60,220,270,90),b=node(s,'Bàn / phiên bàn',500,220,270,90),c=node(s,'Đơn hàng',940,220,270,90),d=node(s,'Vai trò / chi nhánh',60,450,270,90),e=node(s,'Thanh toán',500,450,270,90),f=node(s,'Dòng món',940,450,270,90);arrow(s,a,d,'bottom','top');arrow(s,b,c);arrow(s,b,e,'bottom','top');arrow(s,c,f,'bottom','top');text(s,'1 : N',790,250,100,35,17,C.muted);text(s,'Laravel relational model',60,575,600,40,18,C.muted);}else{const u=node(s,'users',60,210,225,75,C.cream,22),r=node(s,'user_roles',390,210,270,75,C.white,20),ub=node(s,'user_branches',390,360,270,75,C.white,20),g=node(s,'workspace_branch_\ngrants',390,510,270,88,C.white,17);arrow(s,u,r);arrow(s,u,ub,'bottom','left');arrow(s,u,g,'bottom','left');const t=node(s,'dining_tables',855,180,300,65,C.cream,20),ss=node(s,'table_sessions',855,290,300,65,C.white,20),o=node(s,'orders',855,400,300,65,C.white,20),oi=node(s,'order_items',755,540,210,65,C.white,18),pay=node(s,'payments',1005,540,210,65,C.white,18);arrow(s,t,ss,'bottom','top');arrow(s,ss,o,'bottom','top');arrow(s,o,oi,'bottom','top');box(s,'Session payment relationship',1155,321,72,2,C.sage);box(s,'Session payment relationship',1225,321,2,193,C.sage);box(s,'Session payment relationship',1109,512,118,2,C.sage);box(s,'Session payment relationship',1109,512,2,23,C.sage);s.shapes.add({name:'Payment relationship arrowhead',geometry:'downArrow',position:{left:1103,top:529,width:14,height:11},fill:C.sage,line:none});text(s,'Nhánh quyền theo user_id',60,170,600,32,17,C.muted);text(s,'1 : N theo table_id / session_id / order_id',735,625,490,27,13,C.muted);}}
function sequence(s,item){const xs=[60,355,650,945],ys=[270,337,404,471,538];item.actors.forEach((a,i)=>{node(s,a,xs[i],175,230,64,C.cream,20);box(s,'Lifeline',xs[i]+115,242,1,365,C.soft)});item.messages.forEach(([a,b,label],i)=>{const x1=xs[a]+115,x2=xs[b]+115;box(s,'Message arrow',Math.min(x1,x2),ys[i]+35,Math.abs(x2-x1),3,C.sage);s.shapes.add({name:'Message arrowhead',geometry:a<b?'rightArrow':'leftArrow',position:{left:(a<b?x2-17:x2),top:ys[i]+29,width:18,height:16},fill:C.sage,line:none});text(s,label,Math.min(x1,x2)+12,ys[i]-9,Math.max(270,Math.abs(x2-x1)-24),43,15.5,C.ink);});}
function nativeTable(s,values,widths,size=18,y=180){const t=s.tables.add({rows:values.length,columns:values[0].length,left:60,top:y,width:1160,height:Math.min(435,values.length*67),columnWidths:widths,values});for(let r=0;r<values.length;r++)for(let c=0;c<values[r].length;c++){const cell=t.getCell(r,c);cell.fill=r===0?C.ink:r%2?C.white:C.cream;cell.text.style={typeface:C.font,fontSize:`${size}pt`,color:r===0?C.white:C.ink,bold:r===0,verticalAlignment:'middle',insets:10};}t.borders.assign({style:'solid',fill:C.border,width:1});return t;}
async function deck(slides,filename,lang){const p=Presentation.create({slideSize:{width:1280,height:720}});p.theme.defaultFont=C.font;
const master=p.masters.add('DineFlow body');const layout=p.layouts.add('DineFlow content');layout.setParentLayoutId(master.id);
const title=defineLayoutSlot(layout,{name:'Title',type:'title',index:0,position:{left:60,top:43,width:1160,height:66},style:{typeface:C.font,fontSize:'36pt',bold:true,color:C.ink,insets:0}});
const subtitle=defineLayoutSlot(layout,{name:'Subtitle',type:'subtitle',index:1,position:{left:60,top:115,width:1160,height:52},style:{typeface:C.font,fontSize:'19pt',color:C.muted,insets:0}});
addSlideNumber(master,{position:{left:1170,top:665,width:45,height:25},style:{typeface:C.font,fontSize:'11pt',color:C.muted,alignment:'right',insets:0}});
const pngs=path.join(TMP,filename+'-renders');await fs.mkdir(pngs,{recursive:true});
for(let i=0;i<slides.length;i++){
const item=slides[i],s=i===0?p.slides.add():p.slides.add({layoutId:layout.id});s.background.fill=C.cream;
if(i){fillLayoutSlot(s,title,item.title);fillLayoutSlot(s,subtitle,item.subtitle);img(s,'dineflow-logo.png',60,659,33,33);text(s,item.footnote||(lang==='vi'?'DineFlow, main 3fa863f. Ảnh và số liệu minh họa: demo local':'DineFlow, main 3fa863f. Screens and figures: isolated local demo'),108,666,1030,28,10.5,C.muted,false,'Source note');}
if(item.layout==='cover'){
box(s,'Cover background',600,0,680,720,C.soft);img(s,'viet-feast.jpg',600,0,680,720,'cover');box(s,'Cover panel',0,0,600,720,C.cream);
img(s,'dineflow-logo.png',60,65,76,76);
text(s,item.title,60,196,520,100,58,C.ink,true,'Title');text(s,item.subtitle,60,318,490,145,30,C.ink,false,'Subtitle');text(s,lang==='vi'?'Giới thiệu sản phẩm và nền tảng kỹ thuật':'Software developer portfolio\nHoàng Lâm, team project',60,520,480,90,18,C.muted);
text(s,'02/12/2026',60,648,430,30,14,C.muted,false,'Cover date').text.italic=true;
screen(s,'customer-menu-desktop',635,175,580,363);screen(s,'customer-menu-mobile',1020,365,153,332);
}else if(item.layout==='feature'){
screen(s,item.image,65,195,750,422);points(s,item.points,865,218,350,24,120);screenshotCaption(s,lang);
}else if(item.layout==='dualshot'){
screen(s,item.image[0],65,190,548,342);screen(s,item.image[1],667,190,548,342);item.points.forEach((t,j)=>text(s,t,65+j*395,552,355,68,20,C.ink,j===0));screenshotCaption(s,lang);
}else if(item.layout==='devices'){
const portraits=item.image.every(n=>n.includes('mobile'));
if(portraits){screen(s,item.image[0],80,181,207,448);screen(s,item.image[1],332,181,207,448);points(s,item.points,650,235,550,25,115);}else{screen(s,item.image[0],65,205,762,420);screen(s,item.image[1],914,180,207,448);text(s,'Desktop Web',72,172,700,25,16,C.muted);}
}else if(['flow','switch'].includes(item.layout)){
flow(s,item.layout==='switch'?['Phục vụ','Bếp KDS']:item.points,item.layout==='switch'?300:300);if(item.layout==='switch')points(s,item.points,200,490,1000,22,58);
}else if(item.layout==='architecture'){architecture(s,lang);
}else if(['erd','erdDetail'].includes(item.layout)){erd(s,item.layout==='erdDetail');
}else if(item.layout==='sequence'){sequence(s,item);
}else if(item.layout==='matrix'){
nativeTable(s,[['Nghiệp vụ API','Phục vụ','Bếp','Manager','Admin'],['Bàn và tiếp nhận','Có','Không','Có','Có'],['KDS / chế biến','Không','Có','Có','Có'],['Thanh toán','Có','Không','Có','Có'],['Nhân sự','Không','Không','Không','Có'],['Quản lý nhà hàng','Không','Không','Không','Có']],[410,180,180,195,195],19);
}else if(item.layout==='api'){
nativeTable(s,[['Nhóm','Endpoint đại diện','Ý nghĩa'],['Danh mục','GET /menu-items','Thực đơn theo chi nhánh'],['Danh tính','GET /auth/me','Hồ sơ và quyền hiện tại'],['Phiên bàn','POST /customer/join','Yêu cầu tham gia'],['Đặt món','POST /order-quotes, /orders','Báo giá và tạo đơn'],['Bếp','PATCH /branches/.../kitchen/...','Tiến độ từng món'],['Quyền','PUT /admin/.../workspaces','Cấp và thu hồi quyền']],[180,570,410],17.5);
}else if(item.layout==='chart'){
text(s,'Demo Data',60,190,680,45,24,C.hover,true,'Panel heading');
const chart=s.charts.add('bar',{position:{left:60,top:257,width:690,height:335},categories:['Đang xử lý','Đã thanh toán'],series:[{name:'Số đơn demo',values:[5,3],fill:C.sage}],hasLegend:false,dataLabels:{showValue:true,position:'outEnd',textStyle:{typeface:C.font,fontSize:'22pt'}},xAxis:{textStyle:{typeface:C.font,fontSize:'19pt'}},yAxis:{minimumScale:0,maximumScale:6,textStyle:{typeface:C.font,fontSize:'16pt'},majorGridlines:{style:'solid',fill:C.border,width:1}}});
points(s,item.points,830,240,370,23,125);
}else if(item.layout==='deployment'||item.layout==='deployDetail'){
const web=node(s,'GitHub',60,215,225,85),build=node(s,'React build',430,215,270,85),host=node(s,'Vercel Web',925,215,280,85);arrow(s,web,build);arrow(s,build,host);const api=node(s,'Laravel / Docker',60,435,300,85),db=node(s,'MySQL',500,435,225,85),mobile=node(s,'Capacitor / Android',915,435,290,85);arrow(s,api,db);arrow(s,build,mobile,'bottom','top');text(s,lang==='vi'?'API online cần nghiệm thu':'Online API acceptance pending',60,557,690,50,23,C.hover,true);text(s,lang==='vi'?'Flutter vẫn có trong repository':'Flutter remains in the repository',785,557,440,50,18,C.muted);
}else if(item.layout==='closing'){
s.images.add({...imageBytes.get('public-demo-qr.png'),position:{left:835,top:217,width:295,height:295},alt:'QR to public DineFlow Web demo',hyperlink:{uri:DEMO_URL,isExternal:true}});text(s,'DineFlow',60,222,700,100,60,C.ink,true,'Panel heading');points(s,item.points,60,372,690,25,103);const link=text(s,DEMO_URL.replace('https://',''),60,575,1100,35,19,C.hover);link.text.get(DEMO_URL.replace('https://','')).link={uri:DEMO_URL,isExternal:true};
}else if(item.layout==='usecases'){
const usecases=[['Khách hàng','Xem món / đặt món','Theo dõi / thanh toán'],['Phục vụ','Tiếp nhận đơn / bàn','Phục vụ / thu tiền'],['Bếp KDS','Xem phiếu / ghi chú','Cập nhật món hoàn tất'],['Admin / Manager','Giám sát theo phạm vi','Admin: quản trị / quyền']];
usecases.forEach(([actor,first,second],j)=>{const y=185+j*108,a=node(s,actor,60,y,235,70,C.cream,20);for(const[label,x]of [[first,425],[second,850]]){const u=s.shapes.add({name:label,geometry:'ellipse',position:{left:x,top:y,width:355,height:76},fill:C.white,line:{style:'solid',fill:C.soft,width:1.2}});u.text=label;u.text.style={typeface:C.font,fontSize:'18pt',color:C.ink,alignment:'center',verticalAlignment:'middle',insets:8};if(x===425)s.shapes.connect(a,u,{kind:'straight',fromSide:'right',toSide:'left',line:{style:'solid',fill:C.sage,width:1.2}});else{box(s,'Actor association',295,y+34,60,1.2,C.sage);box(s,'Actor association',354,y-10,1.2,45,C.sage);box(s,'Actor association',354,y-10,674,1.2,C.sage);box(s,'Actor association',1027,y-10,1.2,10,C.sage);}}});
}else if(item.layout==='ecosystem'){
const hub=node(s,'DineFlow',505,340,270,100,C.cream,28);const ns=[node(s,lang==='vi'?'Khách hàng':'Customer',60,195,300,85),node(s,lang==='vi'?'Phục vụ':'Waitstaff',920,195,300,85),node(s,lang==='vi'?'Bếp KDS':'Kitchen',60,485,300,85),node(s,lang==='vi'?'Admin / Manager':'Admin / Manager',920,485,300,85)];arrow(s,ns[0],hub);arrow(s,hub,ns[1]);arrow(s,ns[2],hub);arrow(s,hub,ns[3]);
}else if(item.layout==='quality'||item.layout==='evidence'){
const labels=lang==='vi'?['React','Laravel','Flutter']:['React','Laravel','Flutter'];labels.forEach((label,j)=>{text(s,label,65+j*390,218,320,60,34,C.ink,true);box(s,'CI success',65+j*390,304,105,6,C.sage);text(s,lang==='vi'?'CI đạt':'CI passed',65+j*390,340,330,55,26,C.hover,true)});text(s,lang==='vi'?'Bằng chứng theo đúng commit main 3fa863f':'Evidence is pinned to main commit 3fa863f',65,459,1110,56,26,C.ink);text(s,lang==='vi'?'Không thay thế nghiệm thu tài khoản thật, camera và giao dịch thật':'Source checks do not establish live-account, device or payment acceptance',65,548,1130,70,20,C.muted);
}else if(item.layout==='security'){
flow(s,['Danh tính','Vai trò','Chi nhánh'],250);text(s,'Web / Firestore',120,450,450,50,28,C.ink,true);text(s,'Laravel API',770,450,440,50,28,C.ink,true);text(s,'Security Rules',120,520,450,45,23,C.muted);text(s,'Token + account + scope',770,520,440,45,23,C.muted);
}else if(item.layout==='contributions'){
points(s,item.points,65,200,1150,25,95);text(s,'Team ownership: product UI, branding and overall delivery',65,603,1140,35,17,C.muted);
}else{
const left=item.layout==='problem'?C.ink:C.cream;if(item.layout==='problem'){box(s,'Problem emphasis',60,205,210,360,C.ink);text(s,lang==='vi'?'Một bàn ăn,\nnhiều lần\nchuyển việc':'One table,\nseveral\nhandoffs',85,250,170,260,28,C.cream,true);points(s,item.points,340,205,850,26,100);}else{points(s,item.points,65,190,1135,item.points.length>3?25:28,item.points.length>3?100:125);}}
const sources=item.sources.map(ref=>ref.startsWith('http')?ref:ref.startsWith('docs/presentation/')?`Presentation evidence: ${ref}`:`DineFlow main ${SOURCE_COMMIT.slice(0,7)}: ${ref}`);
s.speakerNotes.text=makeSpeakerNotesParagraphs({cues:[item.notes,...(i+1<slides.length?['Chuyển tiếp: Tiếp theo, chúng ta xem '+slides[i+1].title.replace('Phụ lục: ','').toLowerCase()+'.']:[])],sources});
}
const candidate=path.join(TMP,filename+'.'+RUN+'.candidate.pptx');await(await PresentationFile.exportPptx(p)).save(candidate);
for(let i=0;i<p.slides.items.length;i++){const blob=await p.export({format:'png',slide:p.slides.items[i],scale:1.5});await fs.writeFile(path.join(pngs,`slide-${String(i+1).padStart(2,'0')}.png`),new Uint8Array(await blob.arrayBuffer()));console.log('Rendered',filename,i+1)}
const pdfRun=spawnSync(path.join(RUNTIME,'python/python.exe'),[path.join(import.meta.dirname,'rendered-pdf.py'),pngs,path.join(OUT,filename+'.pdf')],{encoding:'utf8',windowsHide:true});if(pdfRun.status!==0)throw Error(pdfRun.stderr);
await fs.writeFile(path.join(TMP,filename+'.proto.json'),JSON.stringify(p.toProto()));
const chartOwners=slides.flatMap((s,i)=>s.layout==='chart'?[i+1]:[]),tableOwners=slides.flatMap((s,i)=>['matrix','api'].includes(s.layout)?[i+1]:[]);
const validated=path.join(TMP,'validated',filename+'-'+Date.now()+'.pptx');await fs.mkdir(path.dirname(validated),{recursive:true});
const receipt=path.join(TMP,filename+'.'+RUN+'.validation.json');
const result=await finalizePresentation({workspaceDir:ROOT,candidatePath:candidate,finalPath:validated,pythonExecutable:path.join(RUNTIME,'python/python.exe'),integrityValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_layout_geometry.py'),explicitTotalSlideCount:slides.length,requiredNativeTableOwnerSlides:tableOwners,requiredNativeChartOwnerSlides:chartOwners,...(chartOwners.length?{chartSources:{'ppt/slides/charts/chart1.xml':'Source: isolated UI fixture in capture-product.mjs. Eight demo orders, five active and three paid.'},materializeLiteralChartWorkbooks:true}:{}),layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry',...tableOwners.flatMap(n=>['--require-native-table-slide',String(n)])],fontPolicy:{basis:'design',families:[C.font]},verifyArtifactToolImport:true,receiptPath:receipt});
await fs.copyFile(receipt,path.join(TMP,filename+'.validation.json'));
await fs.copyFile(validated,path.join(OUT,filename+'.pptx'));
console.log('Finalized',filename,JSON.stringify(result));
return{filename,slides:slides.length};}
const selection=process.argv[2]||'all';const results=[];
if(selection==='all'||selection==='product')results.push(await deck(productSlides,'DineFlow_Product_Showcase','vi'));
if(selection==='all'||selection==='portfolio')results.push(await deck(portfolioSlides,'DineFlow_Technical_Portfolio_EN','en'));
await fs.writeFile(path.join(OUT,'source/deck-content.json'),JSON.stringify({sourceCommit:SOURCE_COMMIT,demoUrl:DEMO_URL,brand:C,productSlides,portfolioSlides},null,2));
console.log('Completed',JSON.stringify(results));
