(()=>{'use strict';
// Map engine: IN_MAP_MOUNT(host, graph, options) draws one interactive map. The guide page mounts IN_GRAPH on #in-progress
// with the defaults below; the wiki (design/wiki) mounts one map per page with its own graph, base path and views.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors={main:'#d8b45f',supply:'#7ba8c9',waste:'#c58b60',recycle:'#9cba77'};
// Progress of the mod's own steps (IE and vanilla left out): how many work in the game, per status
const STATUS=['A refazer','No jogo','Em produção','Registrado','Definido','Previsto','Em aberto'],slug=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,'-');
const GUIDE={title:'Do minério ao concentrado',intro:'Explore os processos do Immersive Atomic. Passe o mouse para ver a receita; clique para fixar os detalhes.',
  base:'',lanes:[[20,'Insumos e preparo'],[375,'Linha 1 · concentrado não enriquecido'],[625,'Subprodutos, recuperação e tratamento'],[1395,'Linha 2 · enriquecimento (começo)']],
  views:[{id:'line',label:'Linha principal',zoom:.8,center:[1050,475]},{id:'supply',label:'Insumos',zoom:.85,center:[750,230]},{id:'waste',label:'Resíduos',zoom:.75,center:[1260,1010]},{id:'line2',label:'Linha 2',zoom:.8,center:[720,1610]}],
  start:{zoom:.65,center:[900,460]},height:null,catalog:'../../docs/CATALOGO-ITENS-E-MAQUINAS.md'};
const textures=new Map();
function loadModel(id){if(!textures.has(id)){const m=IN_MODELS[id];textures.set(id,Promise.all(m.textures.map(src=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=src;}))));}return textures.get(id);}
// Drawing a model face by face costs a lot (thousands of clipped, transformed images), so each picture is drawn once:
// kept in memory (shots), in the browser's storage for the next visits (only the still views), and the drawing of the
// ones not ready yet waits in a queue and is done in slices of a few milliseconds per frame, so a page shows at once,
// the menu and the links answer at once, and the models come in after it.
const shots=new Map(),queue=[];let pumping=false;
const shotKey=(id,W,H,yaw)=>'inm5|'+id+'|'+(IN_MODELS[id].quads.length)+'|'+IN_MODELS[id].quads[0].p.join(';')+IN_MODELS[id].quads.map(q=>q.uv[0]).join().length+(IN_MODELS[id].source||'')+'|'+W+'x'+H+'|'+yaw.toFixed(3);
function paint(canvas,pic){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(pic,0,0);canvas.dataset.rendered='true';}
function pump(){if(pumping||!queue.length)return;pumping=true;requestAnimationFrame(()=>{pumping=false;const job=queue[0];let done=true;try{done=job();}catch(e){done=true;}if(done)queue.shift();pump();});}
// drawModel returns step(ms): draws the next faces for about that long and answers whether the picture is finished
function drawModel(target,model,images,yaw,id,view){const ctx=target.getContext('2d'),W=target.width,H=target.height;ctx.clearRect(0,0,W,H);ctx.imageSmoothingEnabled=false;
// Our machines come from Blockbench with the front on -Z: turned half round so they face the viewer, like IE's.
if(/\.bbmodel$|^modelo do jogo/.test(model.source||''))yaw+=Math.PI;
const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(.48),sp=Math.sin(.48);
const proj=p=>{const x=p[0]*cy-p[2]*sy,z=p[0]*sy+p[2]*cy;return [x,-p[1]*cp+z*sp,p[1]*sp+z*cp];};
let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
const faces=model.quads.map(q=>{const pts=q.p.map(proj);pts.forEach(p=>{xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1]);});return {q,pts,z:pts.reduce((a,p)=>a+p[2],0)/4};}).sort((a,b)=>a.z-b.z);
const scale=Math.min((W-18)/(xmax-xmin),(H-16)/(ymax-ymin)),ox=(W-(xmax-xmin)*scale)/2-xmin*scale,oy=(H-(ymax-ymin)*scale)/2-ymin*scale;
const vz=view?view.z:1,vx0=view?view.x:0,vy0=view?view.y:0;
let next=0;return ms=>{const end=performance.now()+ms;while(next<faces.length){if(next%32===0&&performance.now()>end)return false;const {q,pts}=faces[next++];const im=images[q.t];if(!im)continue;const p=pts.map(v=>[W/2+(ox+v[0]*scale-W/2)*vz+vx0,H/2+(oy+v[1]*scale-H/2)*vz+vy0]);const u=q.uv.map(v=>[v[0]*im.width,v[1]*im.height]);const ux=u[1][0]-u[0][0],uy=u[1][1]-u[0][1],vx=u[3][0]-u[0][0],vy=u[3][1]-u[0][1],det=ux*vy-uy*vx;if(Math.abs(det)<1e-8)continue;
const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],bx=p[3][0]-p[0][0],by=p[3][1]-p[0][1];const A=(ax*vy-bx*uy)/det,B=(ay*vy-by*uy)/det,C=(bx*ux-ax*vx)/det,D=(by*ux-ay*vx)/det;
ctx.save();ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.clip();ctx.setTransform(A,B,C,D,p[0][0]-A*u[0][0]-C*u[0][1],p[0][1]-B*u[0][0]-D*u[0][1]);ctx.drawImage(im,0,0);ctx.restore();}
return true;};}
function renderModel(canvas,id,yaw=-.78,live=false){const model=IN_MODELS[id];if(!model)return;if(live&&live.z){const view=live;loadModel(id).then(images=>{if(canvas.isConnected){drawModel(canvas,model,images,yaw,id,view)(Infinity);canvas.dataset.rendered='true';}});return;}const W=canvas.width,H=canvas.height,key=shotKey(id,W,H,yaw);
if(shots.has(key)){paint(canvas,shots.get(key));return;}
// dragging: drawn straight away, not kept (every angle would be a new picture)
if(live){loadModel(id).then(images=>{if(canvas.isConnected){drawModel(canvas,model,images,yaw,id)(Infinity);canvas.dataset.rendered='true';}});return;}
let stored=null;try{stored=localStorage.getItem(key);}catch(e){}
if(stored){const im=new Image();im.onload=()=>{shots.set(key,im);if(canvas.isConnected)paint(canvas,im);};im.src=stored;return;}
loadModel(id).then(images=>{let off=null,step=null;queue.push(()=>{if(shots.has(key)){if(canvas.isConnected)paint(canvas,shots.get(key));return true;}
  if(!step&&!canvas.isConnected)return true;   // its page was left before it began: the next visit asks again
  if(!step){off=document.createElement('canvas');off.width=W;off.height=H;step=drawModel(off,model,images,yaw,id);}
  if(!step(8))return false;
  shots.set(key,off);if(W<=300)try{localStorage.setItem(key,off.toDataURL());}catch(e){}   // the small ones; the big infobox views stay in memory only
  if(canvas.isConnected)paint(canvas,off);return true;});pump();});}
// Drag (or the turn button) rotates a model canvas
function spinModel(canvas,id,button,zoomIn,zoomOut){let angle=-.78,px=null,py=null,pan=false;const v={z:1,x:0,y:0};
const plain=()=>v.z===1&&!v.x&&!v.y,draw=(live)=>renderModel(canvas,id,angle,plain()?live:{...v});
const at=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];};
// zoom by f keeping the canvas point (mx,my) where it is
const zoom=(f,mx=canvas.width/2,my=canvas.height/2)=>{const z=Math.max(1,Math.min(6,v.z*f)),k=z/v.z,cx=canvas.width/2,cy=canvas.height/2;
  v.x=(mx-cx)-((mx-cx)-v.x)*k;v.y=(my-cy)-((my-cy)-v.y)*k;v.z=z;if(z===1){v.x=0;v.y=0;}draw(true);};
draw(false);
if(button)button.onclick=()=>{angle+=Math.PI/2;draw(false)};
if(zoomIn)zoomIn.onclick=()=>zoom(1.25);if(zoomOut)zoomOut.onclick=()=>zoom(1/1.25);
canvas.addEventListener('wheel',e=>{e.preventDefault();const [mx,my]=at(e);zoom(e.deltaY<0?1.15:1/1.15,mx,my);},{passive:false});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.ondblclick=()=>{v.z=1;v.x=0;v.y=0;draw(false);};
canvas.onpointerdown=e=>{px=e.clientX;py=e.clientY;pan=e.button===2||e.shiftKey;canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(px===null)return;if(pan&&v.z>1){const r=canvas.getBoundingClientRect(),k=canvas.width/r.width;v.x+=(e.clientX-px)*k;v.y+=(e.clientY-py)*k;}
  else if(!pan)angle+=(e.clientX-px)/110;px=e.clientX;py=e.clientY;draw(true)};
canvas.onpointerup=canvas.onpointercancel=()=>{px=null;if(plain())draw(false);};}
function mount(host,G,options={}){const o={...GUIDE,...options},byId=new Map(G.nodes.map(n=>[n.id,n]));let zoom=.65,pinned=false,selected=null,hideTimer;
// o.t translates the interface texts (the wiki's language switch); the guide keeps Portuguese
const T=o.t||(x=>x),off=new AbortController(),src=p=>/^(data:|https?:)/.test(p)?p:o.base+p;
host.innerHTML=`<header class="in-top"><div><h2>${esc(o.title)}</h2><p>${esc(o.intro)}</p><div class="in-progressbar"></div></div><div class="in-tools">${o.views.map(v=>`<button data-view="${v.id}">${esc(v.label)}</button>`).join('')}</div></header><div class="in-search"><input type="search" aria-label="${T('Buscar item ou máquina')}" placeholder="${T('Buscar item ou máquina…')}"><button data-zoom="out" aria-label="${T('Diminuir zoom')}">−</button><button data-zoom="in" aria-label="${T('Aumentar zoom')}">+</button><button data-view="all">${T('Ver tudo')}</button><span class="in-key"><span style="--c:#d8b45f">${T('Processo')}</span><span style="--c:#7ba8c9">${T('Insumo')}</span><span style="--c:#c58b60">${T('Resíduo')}</span><span style="--c:#9cba77">${T('Reuso')}</span></span></div><div class="in-viewport" tabindex="0" aria-label="${T('Mapa de processos. Use as barras de rolagem, arraste o fundo ou use os botões de navegação.')}"><div class="in-space"><div class="in-world">${o.lanes.map(([top,text,left])=>`<div class="in-lanes" style="top:${top}px${left?`;left:${left}px`:''}">${esc(text)}</div>`).join('')}<svg class="in-lines" aria-hidden="true"></svg></div></div><div class="in-empty" hidden>${T('Nenhum item encontrado.')}</div></div><footer class="in-bottom"><span>${T('Arraste o fundo para explorar · Tab para navegar · Esc fecha os detalhes')}</span><span>${T('Quantidades provisórias')}${o.catalog?` · <a href="${o.catalog}">${T('Catálogo de referência')}</a>`:''}</span></footer>`;
const viewport=host.querySelector('.in-viewport'),space=host.querySelector('.in-space'),world=host.querySelector('.in-world'),svg=host.querySelector('svg');
world.style.width=svg.style.width=G.width+'px';world.style.height=svg.style.height=G.height+'px';if(o.height)viewport.style.height=o.height+'px';
document.getElementById('in-detail')?.remove();
const tip=document.createElement('aside');tip.id='in-detail';tip.hidden=true;tip.setAttribute('role','dialog');tip.setAttribute('aria-label',T('Receita e informações'));document.body.append(tip);
{const seen=new Set(),own=o.own||G.nodes.filter(x=>STATUS.includes(x.status)&&x.line!==2&&!x.alias&&!/_\d+$/.test(x.id)).filter(x=>{const k=x.ent||x.name.toLowerCase();if(seen.has(k))return false;seen.add(k);return true;}),done=own.filter(x=>x.status==='No jogo'||x.status==='A refazer').length,meta=G.meta||{};
host.querySelector('.in-progressbar').innerHTML=own.length?`${meta.version?`<div class="in-version">${T('Versão')} ${esc(meta.version)} · ${T('próxima')}: ${esc(T(meta.next||'?'))} · ${T('atualizado em')} ${esc(meta.updated||'?')}</div>`:''}<div class="in-bar" role="img" aria-label="${done} / ${own.length}">${STATUS.map(s=>{const k=own.filter(x=>x.status===s).length;return k?`<span class="st-${slug(s)}" data-st="${esc(s)}" style="flex:${k}" title="${esc(T(s))}: ${k}"></span>`:''}).join('')}</div><div class="in-legend">${STATUS.map(s=>`<span class="st-${slug(s)}" data-st="${esc(s)}">${esc(T(s))}: ${own.filter(x=>x.status===s).length}</span>`).join('')}<b>${Math.round(100*done/own.length)}% ${T('funciona no jogo')}</b></div>`:'';
// A colour of the bar or the legend under the mouse picks out the chart's steps in that status (the others dim)
host.querySelectorAll('.in-progressbar [data-st]').forEach(el=>{el.addEventListener('mouseenter',()=>{const st=el.dataset.st;host.classList.add('in-st-focus');host.querySelectorAll('.in-node').forEach(b=>{const n=byId.get(b.dataset.id),on=n&&n.status===st;b.classList.toggle('dim',!on);b.classList.toggle('hl',!!on);});});el.addEventListener('mouseleave',()=>{host.classList.remove('in-st-focus');host.querySelectorAll('.in-node').forEach(b=>b.classList.remove('dim','hl'));});});}
svg.innerHTML='<defs>'+Object.entries(colors).map(([k,c])=>`<marker id="in-arrow-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" style="fill:${c};stroke:none"/></marker>`).join('')+'</defs>';
G.edges.forEach((edge,i)=>{const a=byId.get(edge.a),b=byId.get(edge.b);if(!a||!b)return;let d;const wa=a.kind==='machine'?85:52,wb=b.kind==='machine'?85:52;
// An edge with 'via' follows its own points (set in dados.js where the automatic elbow would run over another edge)
if(edge.via)d='M '+edge.via.map(p=>p.join(' ')).join(' L ');
else if(Math.abs(a.y-b.y)<60){const dir=Math.sign(b.x-a.x);d=`M ${a.x+wa*dir} ${a.y} H ${b.x-wb*dir}`;}
else if(Math.abs(a.x-b.x)<100){const dir=Math.sign(b.y-a.y);d=`M ${a.x} ${a.y+65*dir} V ${b.y-65*dir}`;}
else{const dir=Math.sign(b.y-a.y),yy=(a.y+b.y)/2+(i%3-1)*14;d=`M ${a.x} ${a.y+65*dir} V ${yy} H ${b.x} V ${b.y-65*dir}`;}
const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);path.setAttribute('stroke',colors[edge.type]);path.setAttribute('class',edge.type);path.setAttribute('marker-end',`url(#in-arrow-${edge.type})`);svg.append(path);});
function imageHTML(n){if(n.model&&n.kind!=='fluid')return `<canvas width="${n.kind==='machine'?300:200}" height="200" data-model="${n.model}" aria-label="${T('Modelo 3D de')} ${esc(n.name)}"></canvas>`;if(n.kind==='fluid'&&n.img)return `<span class="in-fluid" style="background-image:url('${encodeURI(src(n.img))}')"></span>`;if(n.img||n.concept)return `<img src="${encodeURI(src(n.img||n.concept))}" alt="${esc(n.name)}" onerror="this.outerHTML='<span class=in-q>${n.kind==='machine'?'⚙':'?'}</span>'">`;return `<span class="in-q" aria-label="${T(n.glyph?'Símbolo':'Imagem ainda não disponível')}">${n.glyph?esc(n.glyph):n.kind==='machine'?'⚙':'?'}</span>`;}
G.nodes.forEach(n=>{const b=document.createElement('button');b.type='button';b.className='in-node '+n.kind+' st-'+slug(n.status);b.dataset.id=n.id;b.style.left=n.x+'px';b.style.top=n.y+'px';b.setAttribute('aria-label',n.name+' — '+T(n.status));const step=n.step&&n.step!=='No jogo'&&n.step!==n.status?n.step:null;
  b.innerHTML=`<span class="in-frame">${step?`<span class="in-step st-${slug(step)}" title="${esc(T('Receita')+': '+T(step))}"></span>`:''}${imageHTML(n)}${n.kind==='machine'?`<span class="in-stamp">${T(n.model?'modelo 3D':n.concept?'conceito':n.status)}</span>`:''}</span><span class="in-label">${esc(n.name)}</span>`;world.append(b);b.addEventListener('mouseenter',()=>{clearTimeout(hideTimer);if(!pinned)show(n,b,false)});b.addEventListener('mouseleave',()=>{if(!pinned)hideTimer=setTimeout(close,250)});b.addEventListener('focus',()=>{if(!pinned)show(n,b,false)});b.addEventListener('click',()=>{pinned=true;show(n,b,true)});});
world.querySelectorAll('canvas').forEach(c=>renderModel(c,c.dataset.model));
function close(){pinned=false;tip.hidden=true;host.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'));}
// A crafting recipe of a node (its own grid/ingredients, or each of crafts: {title, grid|ingredients, yield})
const craft=c=>(c.title&&(c.grid||c.ingredients)?`<p class="in-craft-title">${esc(T(c.title))}</p>`:'')+(c.grid?'<div class="in-craft">'+c.grid.map(s=>`<span>${s?`<img src="${src(s.includes('/')?s:'x16/'+s+'.png')}" alt="${esc(s.replace(/^.*\//,'').replace('.png','').replaceAll('_',' '))}">`:''}</span>`).join('')+'</div><p>'+T('Resultado')+': '+esc(T(c.yield))+'</p>':'')+(c.ingredients?'<div class="in-ingredients">'+c.ingredients.map(([s,k])=>`<span><img src="${src(s.includes('/')?s:'progressao/assets/'+s+'.png')}" alt="${esc(s.replace(/^.*\//,'').replace('.png','').replaceAll('_',' '))}">× ${k}</span>`).join('')+'</div><p>'+T('Resultado')+': '+esc(T(c.yield))+'</p>':'');
function show(n,button,pin){selected=n;host.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'));button.classList.add('selected');tip.innerHTML=`<button class="in-close" aria-label="${T('Fechar detalhes')}">×</button><h3>${esc(n.name)}</h3><div class="in-status">${n.step&&n.step!=='No jogo'&&n.step!==n.status?esc(T({machine:'Máquina',fluid:'Fluido'}[n.kind]||'Item')+': '+T(n.status)+' · '+T('Receita')+': '+T(n.step)):esc(T(n.status))}${pin?' · '+T('painel fixado'):''}</div>${n.model?`<div class="in-model"><canvas width="620" height="410" aria-label="${T('Modelo 3D. Arraste para girar.')}"></canvas></div><div class="in-hint">${T('Arraste o modelo para girar')} · <button class="in-turn">${T('Girar 90°')}</button></div>`:n.concept?`<img class="in-concept" src="${encodeURI(src(n.concept))}" alt="${T('Conceito da máquina')}" onerror="this.remove()"><p class="in-hint">${esc(T(n.conceptNote))}</p>`:n.img?`<div class="in-item">${n.kind==='fluid'?`<span class="in-fluid" style="background-image:url('${encodeURI(src(n.img))}')"></span>`:`<img src="${encodeURI(src(n.img))}" alt="${esc(n.name)}" onerror="this.remove()">`}</div>`:''}<h4>${T('Receita / origem')}</h4><p>${esc(n.recipe)}</p>${n.uses?`<h4>${T('Leva')}</h4><div class="in-uses">${n.uses.map(([s,l])=>`<span><img src="${encodeURI(src(s))}" alt="">${esc(T(l))}</span>`).join('')}</div>`:''}${[n,...(n.crafts||[])].map(craft).join('')}<h4>${T('Como funciona')}</h4><p>${esc(n.info)}</p>${o.link&&o.link(n)?`<p><a href="${o.link(n)}">${T('Abrir a página →')}</a></p>`:''}<p class="in-hint">${T('Valores de balanceamento provisórios.')} ${T(pin?'Esc fecha o painel.':'Clique no nó para fixar e interagir.')}</p>`;
tip.hidden=false;tip.querySelector('.in-close').onclick=close;
const rect=button.getBoundingClientRect();let left=rect.right+16;if(left+355>innerWidth-12)left=Math.max(12,rect.left-371);tip.style.left=left+'px';tip.style.top=Math.max(12,Math.min(rect.top,innerHeight-tip.offsetHeight-12))+'px';
if(n.model)spinModel(tip.querySelector('canvas'),n.model,tip.querySelector('.in-turn'));}
tip.onmouseenter=()=>clearTimeout(hideTimer);tip.onmouseleave=()=>{if(!pinned)hideTimer=setTimeout(close,250)};
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()},{signal:off.signal});document.addEventListener('pointerdown',e=>{if(!tip.contains(e.target)&&!host.contains(e.target))close()},{signal:off.signal});
function setZoom(z,center){const cx=center?.[0]??(viewport.scrollLeft+viewport.clientWidth/2)/zoom,cy=center?.[1]??(viewport.scrollTop+viewport.clientHeight/2)/zoom;zoom=Math.max(.3,Math.min(1.5,z));world.style.transform=`scale(${zoom})`;space.style.width=G.width*zoom+'px';space.style.height=G.height*zoom+'px';viewport.scrollLeft=cx*zoom-viewport.clientWidth/2;viewport.scrollTop=cy*zoom-viewport.clientHeight/2;}
host.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>setZoom(zoom*(b.dataset.zoom==='in'?1.2:1/1.2)));
const fit=()=>setZoom(Math.min(1,viewport.clientWidth/G.width,viewport.clientHeight/G.height),[G.width/2,G.height/2]);
function view(name){close();const v=o.views.find(x=>x.id===name);if(v)setZoom(v.zoom,v.center);else fit();}
host.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();host.querySelector('input').oninput=e=>{const q=norm(e.target.value);const found=G.nodes.filter(n=>norm(n.name+' '+n.recipe).includes(q));world.querySelectorAll('.in-node').forEach(b=>b.classList.toggle('dim',q&&!found.some(n=>n.id===b.dataset.id)));host.querySelector('.in-empty').hidden=found.length>0;if(q&&found.length){setZoom(Math.max(zoom,.65),[found[0].x,found[0].y]);}};
let drag=null;viewport.addEventListener('pointerdown',e=>{if(e.target.closest('button')||e.pointerType==='touch')return;drag={x:e.clientX,y:e.clientY,l:viewport.scrollLeft,t:viewport.scrollTop};viewport.setPointerCapture(e.pointerId);viewport.classList.add('dragging');if(!pinned)close();});viewport.addEventListener('pointermove',e=>{if(drag){viewport.scrollLeft=drag.l-e.clientX+drag.x;viewport.scrollTop=drag.t-e.clientY+drag.y}});['pointerup','pointercancel'].forEach(ev=>viewport.addEventListener(ev,()=>{drag=null;viewport.classList.remove('dragging')}));
if(o.start)setZoom(o.start.zoom,o.start.center);else fit();
// opens the chart on one node, with its details pinned
function focus(id){const n=byId.get(id),b=[...world.querySelectorAll('.in-node')].find(b=>b.dataset.id===id);if(!b)return;setZoom(Math.max(zoom,.65),[n.x,n.y]);pinned=true;show(n,b,true);}
return {graph:G,view,focus,renderModel,destroy(){off.abort();tip.remove();host.innerHTML=''}};}
window.IN_MAP_MOUNT=mount;window.IN_RENDER_MODEL=renderModel;window.IN_SPIN_MODEL=spinModel;
const host=document.getElementById('in-progress');if(host&&window.IN_GRAPH&&!host.hasAttribute('data-manual'))window.IN_MAP=mount(host,IN_GRAPH);
})();
