(()=>{'use strict';
// Immersive Atomic wiki: hash routes (#/page-id), the side menu, and one page at a time. Each page with a graph mounts
// its own map with IN_MAP_MOUNT (progressao/mapa.js); cards and infobox come from the same nodes.
// Two languages: Portuguese (the source texts) and English (en.js); the switch sits in the top right corner.
const W=IN_WIKI,SHEETS=window.IN_SHEETS||{},EN=window.IN_WIKI_EN||{},BASE='recursos/itens-e-fluidos/',CATALOG=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,'-');
const STATUS=['A refazer','No jogo','Em produção','Registrado','Definido','Previsto','Em aberto'];
// What each colour means (the user, 16/11/2026): green only when it works in the game; blue exists in the game but does not
// work yet; yellow decided but not in the game; grey a possibility; red nothing decided
const MEANING={'No jogo':'Funciona no jogo','A refazer':'Funciona no jogo, mas vai ser refeito','Em produção':'Sendo feito agora','Registrado':'Existe no jogo, mas ainda não funciona','Definido':'Já decidido, mas ainda não está no jogo','Previsto':'Uma possibilidade, ainda não decidida','Em aberto':'Nada definido ainda'};

// ---------- language ----------
const store={get(){try{return localStorage.getItem('in-wiki-lang')}catch(e){return null}},set(v){try{localStorage.setItem('in-wiki-lang',v)}catch(e){}}};
const themeStore={get(){try{return localStorage.getItem('in-wiki-theme')}catch(e){return null}},set(v){try{localStorage.setItem('in-wiki-theme',v)}catch(e){}}};
let THEME=themeStore.get()||'premium';document.documentElement.classList.toggle('premium',THEME==='premium');   // the premium theme (wiki_tema_IA.py) or the plain grey one
let LANG=store.get()||'en';
// Interface strings are looked up by their Portuguese text; anything without a translation stays in Portuguese
const T=s=>LANG==='en'&&EN.ui&&EN.ui[s]!=null?EN.ui[s]:s;

// The machine numbers (1, 2, 3, 3.5, 4, 5) are the project's internal control: the wiki shows the names only
const MACHINES={'1':['o','processamento químico'],'2':['o','filtro-prensa'],'3':['a','separação química'],'3.5':['a','extratora de metais'],'4':['a','precipitação'],'5':['o','secador industrial']};
const PREP={'':{o:'o',a:'a'},'à':{o:'ao',a:'à'},'na':{o:'no',a:'na'},'da':{o:'do',a:'da'},'das':{o:'do',a:'da'},'pela':{o:'pelo',a:'pela'}};
const cap=(s,up)=>up?s[0].toUpperCase()+s.slice(1):s;
function clean(t){return String(t??'').replace(/\s*Modelo do usuário\./g,'').replace(/^\d+(?:\.\d+)? · /,'').replace(/ \(3\.5\)/g,'')
  .replace(/(?:(à|na|da|das|pela|Na|Da) )?máquinas? (\d(?:\.5)?)(?: e (\d(?:\.5)?))?/g,(m,p='',a,b)=>{const pr=PREP[p.toLowerCase()]||PREP[''],one=n=>{const [g,name]=MACHINES[n]||['a','máquina '+n];return pr[g]+' '+name;};
    return cap(one(a),p&&p[0]!==p[0].toLowerCase())+(b?' e '+one(b):'');});}
// A node in the current language: English from en.js ([name, recipe, info]), else the Portuguese texts
const tr=(n,en)=>{if(LANG!=='en')return n;const m=n.en||[],f=i=>en&&en[i]!=null&&en[i]!==''?en[i]:m[i];
  return {...n,name:f(0)||T(n.name),recipe:f(1)!=null?f(1):T(n.recipe),info:f(2)!=null?f(2):T(n.info)};};
const cleanNode=n=>({...n,name:clean(n.name),recipe:clean(n.recipe),info:clean(n.info)});

// A sheet (fichas.js) in the current language: every {pt,en} becomes its text
const loc=x=>Array.isArray(x)?x.map(loc):x&&typeof x==='object'?x.pt!=null?x[LANG]:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,loc(v)])):x;
// All the words of a text, whatever its shape (the search)
const words=x=>Array.isArray(x)?x.map(words).join(' '):x&&typeof x==='object'?Object.values(x).map(words).join(' '):typeof x==='string'?x:'';
// Data of the current language, rebuilt when it changes
let G,byId,pages,pageById,machinePage;
function build(){INDEX=DEST=null;
  G={...IN_GRAPH,nodes:IN_GRAPH.nodes.map(n=>tr(cleanNode(n),(EN.nodes||{})[n.id]))};byId=new Map(G.nodes.map(n=>[n.id,n]));
  pages=W.pages.map(p=>{const en=LANG==='en'?(EN.pages||{})[p.id]||{}:{},q={...p,...en};
    if(q.facts&&p.facts){const card=p.facts.map(([k])=>CARD_FACTS.has(k));q.dataFacts=q.facts.filter((f,i)=>!card[i]);q.facts=q.facts.filter((f,i)=>card[i]);}
    if(p.graph&&p.graph.plan){const pe=(EN.plan||{})[p.id]||{},each=g=>g&&{...g,nodes:g.nodes.map(n=>tr(n,pe[n.id]))};q.graph={...p.graph,plan:each(p.graph.plan),draw:each(p.graph.draw)};}
    if(p.lists)q.lists=loc(p.lists);if(p.notice)q.notice=loc(p.notice);
    if(SHEETS[p.id]){q.sheet=loc(SHEETS[p.id]);q.lead=q.sheet.lead;}
    if(p.hazardTable&&LANG==='en'&&EN.hzTable)q.hazardTable=p.hazardTable.map((r,i)=>EN.hzTable[i]?[EN.hzTable[i][0],...r.slice(1,6),EN.hzTable[i][1]]:r);
    return q;});
  pageById=new Map(pages.map(p=>[p.id,p]));machinePage=new Map(pages.filter(p=>p.machine).map(p=>[p.machine,p]));
  pages.filter(p=>p.stationOf).forEach(p=>p.stationOf.forEach(id=>machinePage.set(id,p)));homes();}

// ---------- graphs ----------
// Shortcuts of the purification map (as in the guide)
const VIEWS=[{id:'line',label:'Linha principal',zoom:.8,center:[1050,475]},{id:'supply',label:'Insumos',zoom:.85,center:[750,230]},{id:'waste',label:'Resíduos',zoom:.75,center:[1260,1010]}];
const LANES=[[20,'Insumos e preparo'],[372,'Linha principal'],[632,'Subprodutos',112]];   // top, title, left (clear of the pipes)
// A subset of a graph, moved so its nodes start near the top-left corner; edges kept only between included nodes
// pos: nodes this page puts somewhere else (their edges lose the points made for the old place); add: edges only it draws
function subset(src,ids,{pos={},add=[]}={}){const set=new Set(ids),nodes=src.nodes.filter(n=>set.has(n.id)).map(n=>pos[n.id]?{...n,x:pos[n.id][0],y:pos[n.id][1]}:n),
  edges=[...src.edges.filter(e=>set.has(e.a)&&set.has(e.b)).map(e=>pos[e.a]||pos[e.b]?{...e,via:null}:e),...add.map(([a,b,type='main'])=>({a,b,type}))];
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const grow=(x,y,w,h1,h2)=>{x0=Math.min(x0,x-w);x1=Math.max(x1,x+w);y0=Math.min(y0,y-h1);y1=Math.max(y1,y+h2);};
  nodes.forEach(n=>grow(n.x,n.y,n.kind==='machine'?100:65,n.kind==='machine'?70:55,n.kind==='machine'?95:80));edges.forEach(e=>(e.via||[]).forEach(([x,y])=>grow(x,y,12,12,12)));
  const dx=30-x0,dy=30-y0,mv=([x,y])=>[x+dx,y+dy];
  return {meta:src.meta,width:Math.ceil(x1-x0+60),height:Math.ceil(y1-y0+60),nodes:nodes.map(n=>({...n,x:n.x+dx,y:n.y+dy})),edges:edges.map(e=>({...e,via:e.via&&e.via.map(mv)})),lanes:[]};}
// A machine with what goes in on the left and what comes out on the right
// A machine's node: in the graph of the topic that draws it (the line 2 topics have their own, with the machines not in
// the game yet), or else in the progress map
function srcOf(id){const q=pages.find(q=>q.graph&&q.graph.plan&&q.graph.plan.nodes.some(n=>n.id===id));return q?q.graph.plan:G;}
const nodeOf=id=>srcOf(id).nodes.find(n=>n.id===id)||byId.get(id);
function around(id){const src=srcOf(id),bi=new Map(src.nodes.map(n=>[n.id,n])),m=bi.get(id),ins=[],outs=[],types=new Map();
  src.edges.forEach(e=>{if(e.b===id&&!ins.includes(e.a)){ins.push(e.a);types.set(e.a,e.type);}});
  src.edges.forEach(e=>{if(e.a===id&&!outs.includes(e.b)&&!ins.includes(e.b)){outs.push(e.b);types.set(e.b,e.type);}});
  const STEP=170,rows=Math.max(1,ins.length,outs.length),H=rows*STEP+40,my=H/2,MX=500,nodes=[{...m,x:MX,y:my}],edges=[];
  const side=(list,x,dir)=>list.forEach((nid,i)=>{const y=my+(i-(list.length-1)/2)*STEP,k=(i-(list.length-1)/2)*Math.min(18,80/list.length),n=bi.get(nid);nodes.push({...n,x,y});
    const near=dir<0?x+(n.kind==='machine'?85:52):x-(n.kind==='machine'?85:52),bend=MX+dir*190,edge=MX+dir*85;
    const via=Math.abs(y-my)<5?[[near,y],[edge,my]]:[[near,y],[bend,y],[bend,my+k],[edge,my+k]];
    edges.push(dir<0?{a:nid,b:id,type:types.get(nid),via}:{a:id,b:nid,type:types.get(nid),via:via.reverse()});});
  side(ins,130,-1);side(outs,870,1);
  return {meta:G.meta,width:1000,height:H,nodes,edges,lanes:[]};}
function graphOf(p){const g=p.graph;if(p.sheet)return null;if(p.machine&&!g)return around(p.machine);   // a sheet has its tables instead (22/12/2026)
  if(!g||p.noChart||p.hazards)return null;
  if(g.draw)return subset(g.draw,g.draw.nodes.map(n=>n.id));
  // The purification chart: the whole map but the start of line 2 (line:2), which has its own pages
  if(g.all){const keep=new Set(G.nodes.filter(n=>n.line!==2).map(n=>n.id));
    return {...G,height:1420,nodes:G.nodes.filter(n=>keep.has(n.id)),edges:G.edges.filter(e=>keep.has(e.a)&&keep.has(e.b)),lanes:LANES.map(([top,t,left])=>[top,T(t),left]),full:true};}
  if(g.plan){const ids=g.plan.nodes.map(n=>n.id);return subset(g.plan,ids);}
  if(g.from){const plan=pageById.get(g.from).graph.plan;return subset(plan,g.ids,g);}
  return subset(G,g.ids,g);}
// Every thing of a page, drawn on its chart or listed in its tables
const nodesOf=p=>p.graph&&p.graph.plan&&(p.graph.draw||p.hazards)?p.graph.plan.nodes:(graphOf(p)||{nodes:[]}).nodes;

// ---------- pieces ----------
// Grades 0-4 per material and contamination type (the safety page)
function hazardTable(rows){const cell=v=>`<td class="gr g${v}"><span>${v}</span></td>`;
  return `<h3 class="sec">${T('Graus por material')}</h3><p class="body">${T('Proposta inicial, de 0 (nenhum) a 4 (máximo). O tooltip deve passar a mostrar só os tipos acima de 0, cada um com o seu grau.')}</p>
  <div class="tbl"><table class="hz"><tr>${['Material','☢ Radiológica','⚗ Química','☁ Particulada','⚠ Física','Observação'].map(h=>`<th>${T(h)}</th>`).join('')}</tr>${rows.map(([name,img,r,q,pa,f,note])=>`<tr><td class="mat">${img?(img.includes('fluidos/')?`<span class="fl" style="background-image:url('${encodeURI(src(img))}')"></span>`:`<img src="${encodeURI(src(img))}" alt="">`):'<span class="q">?</span>'}${esc(name)}</td>${cell(r)}${cell(q)}${cell(pa)}${cell(f)}<td class="note">${esc(note)}</td></tr>`).join('')}</table></div>`;}
const statusChip=s=>`<span class="chip st-${slug(s)}">${esc(T(s))}</span>`;
const src=p=>/^(data:|https?:)/.test(p)?p:BASE+p;
// An image that is gone (file removed from design/) falls back to the empty frame
const gone=`onerror="this.outerHTML='<span class=q>⚙</span>'"`;
function icon(n){if(n.model)return `<canvas width="120" height="80" data-model="${n.model}" aria-label="${T('Modelo 3D de')} ${esc(n.name)}"></canvas>`;
  if(n.kind==='fluid'&&n.img)return `<span class="fl" style="background-image:url('${encodeURI(src(n.img))}')"></span>`;
  if(n.img||n.concept)return `<img src="${encodeURI(src(n.img||n.concept))}" alt="" ${gone}>`;return `<span class="q">${n.glyph?esc(n.glyph):n.kind==='machine'?'⚙':'?'}</span>`;}
// The first sentence of a text (the catalog's machines: one short line each, the user 15/11/2026)
const firstSentence=t=>{const s=String(t||'').trim(),m=s.match(/^.*?[.!?](\s|$)/);return m?m[0].trim():s;};
// to: the catalog's destination of a card, {page, node}: the thing's own page, or the chart that draws it, opened on it
function card(n,short,to){const page=to?to.page:(n.page&&pageById.get(n.page))||(n.kind==='machine'&&machinePage.get(n.id)),tag=page?'a':'div',href=page?` href="#/${page.id}${to&&to.node?'/'+to.node:''}"`:'',where=to&&page?`<small class="where">→ ${esc(page.short||page.title)}</small>`:'';
  const body=short&&n.kind==='machine'?`<p>${esc(firstSentence(page&&!(to&&to.node)&&page.lead||n.info||n.recipe))}</p>`:`<p>${esc(n.recipe)}</p>${n.info&&n.info!==n.recipe?`<p class="more">${esc(n.info)}</p>`:''}`;
  return `<${tag} class="card${page?' link':''}"${href}><span class="ic">${icon(n)}</span><div><h4>${esc(n.name)}</h4>${statusChip(n.status)}${body}${where}</div></${tag}>`;}
// IE machines (and our recipes run in them, named "... • IE") only show in the organograms, never as cards or in the catalog
const ieMachine=n=>n.kind==='machine'&&(n.status==='IE'||/•\s*IE$/.test(n.name));
function cards(nodes,short,to){const groups=[['Máquinas do mod',n=>n.kind==='machine'&&!ieMachine(n)],['Itens',n=>n.kind==='item'&&!n.alias],['Fluidos',n=>n.kind==='fluid']];
  return groups.map(([title,f])=>{let list=nodes.filter(f);
    return list.length?`<h3 class="sec">${T(title)}</h3><div class="cards">${list.map(n=>card(n,short,to&&to.get(n))).join('')}</div>`:'';}).join('');}
const works=n=>n.status==='No jogo'||n.status==='A refazer';
// A status bar with its legend: how many steps are in each status, and the share already in the game
function bar(own,cls='bar'){const done=own.filter(works).length;
  return `<div class="${cls}" role="img" aria-label="${done} / ${own.length}">${STATUS.map(s=>{const k=own.filter(n=>n.status===s).length;return k?`<span class="st-${slug(s)}" style="flex:${k}" title="${esc(T(s))}: ${k}"></span>`:''}).join('')}</div>`;}
// 100 only when all of it works, 0 only when nothing does
const pct=own=>{const d=own.filter(works).length;return !own.length||!d?0:d===own.length?100:Math.min(99,Math.max(1,Math.round(100*d/own.length)));};
// IE and vanilla are left out, and so are the contamination leaves, which only point at materials counted elsewhere.
// What a topic counts (22/12/2026): each thing belongs to ONE topic, its home, and counts only there, however many charts draw
// it (the Assembly Station on the reactor's chart is not a piece of the reactor in the game). Home: the topic of the thing's
// own page, or else the first topic of HOME_ORDER that draws it on any of its pages. The bars, the percentages and the chip
// beside the titles all come from here, so they cannot disagree.
const HOME_ORDER=['purificacao','enriquecimento','automacao','suprimentos','apoio','combustivel','reator','energia','rejeitos','seguranca'];
const rootPage=p=>p.parent&&pageById.get(p.parent)?rootPage(pageById.get(p.parent)):p;
const keyOf=n=>n.kind+':'+(n.ent?IN_ENT[n.ent].name:n.name).toLowerCase();
const counts=n=>STATUS.includes(n.status)&&!n.alias&&!/_\d+$/.test(n.id);
const unique=list=>{const seen=new Set();return list.filter(n=>{const k=keyOf(n);if(seen.has(k))return false;seen.add(k);return true;});};
const thingOf=p=>p.machine?nodeOf(p.machine):p.ent?{id:p.id,kind:'machine',ent:p.ent,...IN_ENT[p.ent]}:null;   // the one thing a page is about
const drawn=p=>!p.graph||p.noProgress?[]:p.graph.all?G.nodes.filter(n=>n.line!==2):p.graph.plan?p.graph.plan.nodes:p.graph.from?[]:G.nodes.filter(n=>p.graph.ids.includes(n.id));
let HOME,OWN;
function homes(){HOME=new Map();OWN=new Map();
  const put=(n,p)=>{const k=keyOf(n),r=rootPage(p).id;if(!HOME.has(k))HOME.set(k,r);if(HOME.get(k)===r)OWN.set(r,[...(OWN.get(r)||[]),n]);};
  // 'about': an overview page that is the page of one thing (the Reactor), without being a machine's page
  pages.filter(p=>p.about).forEach(p=>HOME.set(keyOf({ent:p.about,...IN_ENT[p.about]}),rootPage(p).id));
  pages.forEach(p=>{const n=thingOf(p);if(n&&counts(n))put(n,p);});
  HOME_ORDER.forEach(r=>pages.filter(p=>rootPage(p).id===r).forEach(p=>drawn(p).filter(counts).forEach(n=>put(n,p))));
  OWN.forEach((list,r)=>OWN.set(r,unique(list)));}
// A page's own steps: the machine of a machine page, everything of a topic, or what a page inside it draws of its topic
function ownOf(p){const n=thingOf(p);if(n)return [n];if(!p.parent)return OWN.get(p.id)||[];
  const r=rootPage(p).id;return unique(nodesOf(p).filter(n=>counts(n)&&HOME.get(keyOf(n))===r));}
// The chip beside a title: the status of a machine; of a topic, how much of it works in the game
function pageChip(p){const own=ownOf(p),v=pct(own);if(!own.length)return '';
  return thingOf(p)||v===0||v===100?statusChip(pageStatus(p)):`<span class="tag">${v}% ${T('no jogo')}</span>`;}
function topicSteps(){const out=[];
  pages.filter(p=>!p.parent&&!p.home).forEach(p=>{const own=ownOf(p);if(own.length)out.push([p,own]);});
  return out.sort((a,b)=>lineOf(a[0])-lineOf(b[0]));}
// The topics' order everywhere (menu, home, progress): the lines as in the game's manual, then what serves all of them
const LINE=['purificacao','enriquecimento','combustivel','reator','energia','automacao','rejeitos','apoio','suprimentos','seguranca','catalogo','creditos'];
const lineOf=p=>LINE.indexOf(p.id);
const barKey=(all,what)=>`${bar(all)}<div class="legend">${STATUS.map(s=>{const k=all.filter(n=>n.status===s).length;return k?`<span class="st-${slug(s)}"><i></i>${esc(T(s))}: ${k}</span>`:''}).join('')}<b>${pct(all)}% ${T(what)}</b></div>`;
function progress(){const topics=topicSteps(),all=topics.flatMap(([,own])=>own);
  return `${barKey(all,'do mod funciona no jogo')}
  <h4 class="sub-sec">${T('Progresso por tópico')}</h4><div class="per-topic">${topics.map(([p,own])=>`<a href="#/${p.id}"><span class="pt-name">${esc(p.short||p.title)}</span>${bar(own,'bar mini')}<span class="pt-pct">${pct(own)}%</span></a>`).join('')}</div>`;}
const crumb=p=>{const path=[];for(let q=p;q;q=q.parent&&pageById.get(q.parent))path.unshift(q);return `<div class="crumb"><a href="#/inicio">${T('Início')}</a>${path.filter(q=>!q.home).map((q,i,a)=>' › '+(i<a.length-1?`<a href="#/${q.id}">${esc(q.title)}</a>`:esc(q.title))).join('')}</div>`;};
// A page's text: [title, plain text], or instead of the text one of {table:{head,rows}}, {steps:[...]} (in order) and
// {list:[[name, text]]}. A table cell may be [text, page id], a link.
const cell=c=>Array.isArray(c)?`<a href="#/${c[1]}">${esc(c[0])}</a>`:esc(c);
const table=({head,rows,foot})=>`<div class="tbl"><table class="info">${head?`<tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>`:''}${rows.map(r=>`<tr>${r.map((c,i)=>i?`<td>${cell(c)}</td>`:`<th scope="row">${cell(c)}</th>`).join('')}</tr>`).join('')}</table></div>${foot?`<p class="body foot">${esc(foot)}</p>`:''}`;
const steps=list=>`<ol class="do">${list.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`;
const notes=list=>`<dl class="notes">${list.map(([h,t])=>`<div><dt>${esc(h)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`;
const block=t=>typeof t==='string'?`<p class="body">${esc(t)}</p>`:t.table?table(t.table):t.steps?steps(t.steps):notes(t.list);
const text=list=>(list||[]).map(([h,t])=>`<h3 class="sec">${esc(h)}</h3>${block(t)}`).join('');
// ---------- machine sheets (fichas.js) ----------
const entName=id=>{const e=IN_ENT[id];return (LANG==='en'&&e.en&&e.en[0]||clean(e.name)).replace(/ • (IE|Vanilla)$/,'');};
// A thing of a recipe or port: icon, name and amount; it leads where its catalog card does. Plain text: a thing of IE's or vanilla
function thing([id,k]){if(id==='energia')return `<span class="thing"><span class="q">⚡</span>${T('Energia')}</span>`;
  const e=IN_ENT[id],fluid=e&&(e.kind==='fluid'||id==='agua'),n=k==null?'':`<b>${k.toLocaleString(LANG==='en'?'en-US':'pt-BR')}${fluid?' mB':''}</b> `;
  return e?thingBox({...e,ent:id,recipe:''},n+esc(entName(id))):`<span class="thing plain">${n}${esc(id)}</span>`;}
function thingBox(n,label){const d=n.ent&&destOf(n.ent),tag=d?'a':'span',ic=n.kind==='fluid'&&n.img?`<span class="fl" style="background-image:url('${encodeURI(src(n.img))}')"></span>`:n.img?`<img src="${encodeURI(src(n.img))}" alt="" onerror="this.remove()">`:'';
  return `<${tag} class="thing"${n.ent?` data-ent="${n.ent}"`:''}${d?` href="${d}"`:''}${n.recipe?` title="${esc(n.recipe)}"`:''}>${ic}<span>${label}</span></${tag}>`;}
const things=list=>list.map(thing).join('<i>+</i>');
function sheet(p){const s=p.sheet,sec=t=>`<h3 class="sec">${T(t)}</h3>`,led=(c,n,t)=>`<div><dt><span class="led ${c}"></span>${T(n)}</dt><dd>${T(t)}</dd></div>`;
  return (s.ports?sec('Por onde entra e sai')+`<p class="body">${T('De frente para a máquina. Na máquina, azul é entrada e laranja é saída.')}</p><div class="tbl"><table class="info ports"><tr><th></th><th>${T('O que')}</th><th>${T('Onde')}</th></tr>${s.ports.map(([dir,ids,where])=>`<tr><td><span class="port ${dir}">${T(dir==='in'?'Entra':'Sai')}</span></td><td>${ids.map(id=>thing([id])).join(' ')}</td><td>${esc(where)}</td></tr>`).join('')}</table></div>`:'')
    +(s.steps?sec('Como usar')+steps(s.steps):'')+(s.notes?sec('Bom saber')+notes(s.notes):'')
    +(s.leds?sec('Painel e redstone')+`<dl class="notes leds">${s.leds===true?led('on','Verde','trabalhando')+led('stop','Vermelho','com energia, mas parada')+led('off','Apagados','sem energia'):s.leds.map(([c,n,t])=>`<div><dt>${c.split(' ').map(k=>`<span class="led ${k}"></span>`).join('')}${esc(n)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl><p class="body">${s.ledNote?esc(s.ledNote)+' ':''}${T('Um sinal no bloco de redstone para a máquina; o martelo nele inverte isso.')}</p>`:'')
    +(s.use?sec('Consumo')+table(s.use):'')
    +sec('Receitas')+recipeTable(s.recipes);}
const recipeTable=groups=>`<div class="tbl"><table class="info recipes">${groups.map(([g,...rows])=>`<tr><th colspan="3">${esc(g)}</th></tr>${rows.map(([a,b])=>`<tr><td>${things(a)}</td><td class="to">→</td><td class="made">${things(b)}</td></tr>`).join('')}`).join('')}</table></div>`;
// ---------- lists of a page (instead of a chart that was only a list) ----------
// {title, note} and one of: sheet:[page, group], a recipe group of fichas.js; kids: the things under one or more boxes of the
// page's plan; head + rows: a table of node ids
function lists(p){const byId=new Map(nodesOf(p).map(n=>[n.id,n])),short=n=>esc(n.name.replace(/^(Módulo|Module|Gabarito|Jig): /,'')),box=(id,f=n=>esc(n.name))=>thingBox(byId.get(id),f(byId.get(id)));
  const under=k=>p.graph.plan.edges.filter(e=>[].concat(k).includes(e.a)).map(e=>e.b);
  return (p.lists||[]).map(l=>`<h3 class="sec">${esc(l.title)}</h3><p class="body">${esc(l.note)}</p>${l.sheet?recipeTable([loc(SHEETS[l.sheet[0]]).recipes[l.sheet[1]]]):l.kids?`<div class="picks made">${under(l.kids).map(id=>box(id)).join('')}</div>`
    :`<div class="tbl"><table class="info made"><tr>${l.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${l.rows.map(r=>`<tr>${r.map(id=>`<td>${box(id,short)}</td>`).join('')}</tr>`).join('')}</table></div>`}`).join('');}
// The contamination types (the safety page), from the same tree as before: type > subtypes > where each shows up
function hazards(p){if(!p.hazards)return '';const {nodes,edges}=p.graph.plan,byId=new Map(nodes.map(n=>[n.id,n])),to=(id,type)=>edges.filter(e=>e.a===id&&e.type===type).map(e=>byId.get(e.b));
  const leaf=n=>{const [,name,grade]=n.name.match(/^(.*?)(?: · \S+ (\d))?$/);return `<span class="hz-at"><span class="dot st-${slug(n.step||n.status)}"></span>${thingBox({...n,recipe:n.recipe},esc(name))}${grade?`<b class="gd g${grade}"><span>${grade}</span></b>`:''}</span>`;};
  return barKey(ownOf(p),'funciona no jogo')+`<p class="body">${T('O quadradinho diz se o aviso já existe no jogo: verde, já aparece no item; amarelo, combinado; cinza, para o futuro. O número é o grau, de 0 a 4.')}</p>`+p.hazards.map(id=>{const t=byId.get(id),prot=edges.filter(e=>e.b===id&&e.type==='supply').map(e=>byId.get(e.a));
    return `<h3 class="sec">${esc(t.glyph)} ${esc(t.name)}</h3><p class="body">${esc(t.recipe)} ${esc(t.info)}</p><div class="tbl"><table class="info hzt"><tr><th>${T('Tipo')}</th><th>${T('O que é')}</th><th>${T('Onde aparece')}</th></tr>${to(id,'main').map(n=>`<tr><th scope="row">${esc(n.name)}</th><td>${esc(n.recipe)}${n.info?' '+esc(n.info):''}</td><td>${to(n.id,'waste').map(leaf).join('')||'—'}</td></tr>`).join('')}</table></div>${prot.length?`<h4 class="sub-sec">${T('Proteção')}</h4>${notes(prot.map(n=>[n.name,n.recipe]))}`:''}`;}).join('');}
const refLinks=links=>links.map(([l,url])=>`<p class="body"><a href="${encodeURI(url)}" target="_blank" rel="noopener">${esc(l)} ↗</a></p>`).join('');
// A ref marked 'destaque' (the credits' Immersive Engineering) is drawn as a featured panel with its links as buttons
const refs=list=>(list||[]).map(([h,t,links,kind])=>kind==='destaque'
  ?`<section class="ref-hero"><div class="rh-badge">⚙</div><div class="rh-body"><small>${T('Feito sobre')}</small><h3>${esc(h)}</h3><p>${esc(t)}</p><div class="rh-links">${links.map(([l,url])=>`<a href="${encodeURI(url)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join('')}</div></div></section>`
  :`<h3 class="sec">${esc(h)}</h3><p class="body">${esc(t)}</p>${refLinks(links)}`).join('');
const alsoUsed=p=>p.alsoUsed&&p.alsoUsed.length?`<h3 class="sec">${T('Também usada em')}</h3><div class="kids">${p.alsoUsed.map(([to,t])=>`<a href="#/${to}">${esc(t)}</a>`).join('')}</div>`:'';
const children=p=>{const kids=pages.filter(q=>q.parent===p.id);return kids.length?`<h3 class="sec">${T('Nesta seção')}</h3><div class="kids">${kids.map(k=>`<a href="#/${k.id}">${esc(k.title)}${pageChip(k)}</a>`).join('')}</div>`:'';};

// The colour key with what each status means (sidebar and home page)
const statusKey=()=>STATUS.map(st=>`<div class="sk"><span class="dot st-${slug(st)}"></span><span><b>${esc(T(st))}</b><small>${esc(T(MEANING[st]))}</small></span></div>`).join('');
// ---------- pages ----------
function home(){const h=LANG==='en'&&EN.home?{...W.home,...EN.home}:W.home,meta=G.meta||{};
  return `<div class="crumb">${T('Início')}</div><h2 class="home-banner"><img src="recursos/banner.png" alt="Immersive Atomic" width="520" height="230"></h2><p class="lead">${esc(h.lead)}</p>
  ${startHere(h.start)}
  <h3 class="sec">${T('O que o mod traz')}</h3><div class="feat">${h.features.map(([t,d])=>`<div><h4>${esc(t)}</h4>${esc(d)}</div>`).join('')}</div>
  <h3 class="sec">${T('Tópicos')}</h3><div class="kids">${pages.filter(p=>!p.parent&&!p.home).sort((a,b)=>lineOf(a)-lineOf(b)).map(p=>`<a href="#/${p.id}">${esc(p.title)}${pageChip(p)}</a>`).join('')}</div>
  <h3 class="sec">${T('Progresso')}</h3><p class="body">${T('Versão')} ${esc(meta.version)} · ${T('próxima')}: ${esc(LANG==='en'?T(meta.next):clean(meta.next))} · ${T('atualizado em')} ${esc(meta.updated)}</p>${progress()}
  <h3 class="sec">${T('Legenda das cores')}</h3><div class="status-key">${statusKey()}</div>`;}
// "Getting started" on the home page: what the mod is, what to have from IE and the mod's lines (no status chips: the progress section shows that).
function startHere(s){if(!s)return'';
  return `<section class="start"><h3 class="sec">${T('Comece aqui')}</h3><p class="body">${esc(s.what)}</p><p class="body before">${esc(s.before)}</p>
  <h4 class="sub-sec">${T('As linhas do mod')}</h4><ol class="steps">${s.steps.map(([t,d,to])=>{return `<li><a href="#/${to}"><b>${esc(t)}</b><span>${esc(d)}</span></a></li>`;}).join('')}</ol></section>`;}
// The machine card (infobox) shows only what the machine is (size, forming, version, its fixed parts); recipes, cycles,
// energy, inputs and outputs go to the page body under 'Process data'. Keyed by the Portuguese labels of paginas.js.
const CARD_FACTS=new Set(['Estrutura','Tamanho','Base','Formar','Desde','Encaixe','Cabeça','Módulo','Tanques','Tanque','Panos','Decantadores','Cuba','Placas','Silo','2 bancos','4 bancos','6 bancos','Eletrodos','Lavador de gases','Fita']);
function machine(p){const n=nodeOf(p.machine);
  return `${crumb(p)}<aside class="infobox"><div class="ib-model">${n.model?`<canvas width="520" height="360" aria-label="${T('Modelo 3D. Arraste para girar.')}"></canvas><span class="ib-zoom"><button class="zin" title="${T('Aproximar (roda do mouse)')}">+</button><button class="zout" title="${T('Afastar')}">−</button></span><button class="turn">${T('Girar 90°')}</button>`:n.concept?`<img src="${encodeURI(src(n.concept))}" alt="${T('Conceito')}" ${gone}>`:'<span class="q">⚙</span>'}</div>
    <table><tr><th colspan="2">${esc(p.title)}</th></tr><tr><td>${T('Situação')}</td><td>${statusChip(n.status)}</td></tr>${(p.sheet?Object.entries(p.sheet.card).map(([k,v])=>[T(k),v]):p.facts||[]).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></aside>
  <h2 class="title">${esc(p.title)}${pageChip(p)}</h2><p class="lead">${esc(p.lead)}</p>
  ${p.sheet?sheet(p):`<h3 class="sec">${T('Receita / lote')}</h3><p class="body">${esc(n.recipe)}</p><h3 class="sec">${T('Como funciona')}</h3><p class="body">${esc(n.info)}</p>${p.dataFacts&&p.dataFacts.length?`<h3 class="sec">${T('Dados do processo')}</h3><p class="body">${p.dataFacts.map(([k,v])=>`<b>${esc(k)}:</b> ${esc(v)}`).join('<br>')}</p>`:''}`}${text(p.text)}
  <div class="clear"></div>${p.sheet?inLine(p):`<h3 class="sec">${T('Entradas e saídas')}</h3><section id="in-progress" data-manual></section>`}`;}
// From a sheet to the chart of its line, opened on the machine
function inLine(p){const ent=nodeOf(p.machine).ent,root=pageById.get(p.sheet.chart)||rootPage(p),at=[root,...pages.filter(q=>!q.machine&&q!==root)].map(q=>[q,q.machine?null:graphOf(q)]).map(([q,g])=>[q,g&&g.nodes.find(n=>n.ent===ent&&!n.alias)]).find(x=>x[1]);
  return at?`<p class="body"><a href="#/${at[0].id}/${at[1].id}">${T('Ver no organograma')}: ${esc(at[0].title)} →</a></p>`:'';}
function topic(p){return `${crumb(p)}<h2 class="title">${esc(p.title)}${pageChip(p)}</h2><p class="lead">${esc(p.lead)}</p>${p.notice?`<p class="body notice">${esc(p.notice)}</p>`:''}${p.graph&&!p.noChart&&!p.hazards?'<section id="in-progress" data-manual></section>':''}${hazards(p)}${lists(p)}${text(p.text)}${refs(p.refs)}`;}
function catalog(p){return `${crumb(p)}<h2 class="title">${esc(p.title)}</h2><p class="lead">${T('Tudo o que existe ou está previsto, do mesmo banco de dados dos mapas. Valores provisórios até o balanceamento.')}</p>
  <div class="filters"><input type="search" placeholder="${T('Buscar…')}" aria-label="${T('Buscar no catálogo')}"><span>${['Todos',...STATUS].map((s,i)=>`<button data-st="${i?s:''}"${i?'':' class="on"'}>${esc(T(s))}</button>`).join('')}</span></div><div id="cat"></div>`;}

let map=null;
const missing=p=>`<div class="crumb"><a href="#/inicio">${T('Início')}</a> › ${esc(p.title)}</div><h2 class="title">${esc(p.title)}</h2><p class="lead">${T('Esta wiki não tem nenhuma página neste endereço:')} <code>${esc(location.hash)}</code></p>
  <p class="body">${T('O endereço pode ter mudado ou estar digitado errado. Use a busca do menu, ou siga por aqui:')}</p><div class="kids"><a href="#/inicio">${T('Início')}</a><a href="#/catalogo">${esc(pageById.get('catalogo').title)}</a></div>`;
function render(){const id=/^#?\/?$/.test(location.hash)?'inicio':(location.hash.match(/^#\/([^/]+)/)||[])[1],at=(location.hash.match(/^#\/[\w-]+\/([\w-]+)/)||[])[1],p=pageById.get(id)||{id:'',missing:true,title:T('Página não encontrada')},main=document.querySelector('main');
  if(map){map.destroy();map=null;}
  const rootOf=q=>q.parent&&pageById.get(q.parent)?rootOf(pageById.get(q.parent)):q;document.body.dataset.topic=p.home||p.missing?'inicio':rootOf(p).id;   // the topic's wallpaper (wiki_tema_IA.py)
  main.innerHTML=p.missing?missing(p):p.home?home():p.catalog?catalog(p):p.machine?machine(p):topic(p);
  const g=graphOf(p),host=main.querySelector('#in-progress');
  if(g&&host){// opens whole when that stays readable, else at the purification's size (.65) from its start, with scrolling; 'See all' fits it
    const W=host.clientWidth-8,cap=Math.max(630,Math.min(980,innerHeight*.62)),fit=Math.min(1,W/g.width,cap/g.height),z=fit<.6?.65:fit,H=Math.round(Math.min(cap,Math.max(230,g.height*z+6))),link=n=>n.page&&n.page!==p.id?'#/'+n.page:n.kind==='machine'&&machinePage.get(n.id)&&machinePage.get(n.id)!==p?'#/'+machinePage.get(n.id).id:null;
    map=IN_MAP_MOUNT(host,g,g.full?{base:BASE,catalog:CATALOG,own:ownOf(p),t:T,title:T('Organograma da purificação'),intro:T('Explore os processos do Immersive Atomic. Passe o mouse para ver a receita; clique para fixar os detalhes.'),lanes:g.lanes,views:VIEWS.map(v=>({...v,label:T(v.label)})),link}:{base:BASE,catalog:CATALOG,t:T,title:T(p.machine?'Entradas e saídas':'Organograma'),
      own:ownOf(p),intro:T('Passe o mouse para ver a receita; clique para fixar os detalhes.'),lanes:g.lanes,views:[],start:fit<.6?{zoom:z,center:[W/2/z,H/2/z]}:null,height:H,link});}
  if(p.machine){const n=nodeOf(p.machine),cv=main.querySelector('.infobox canvas');if(cv){IN_SPIN_MODEL(cv,n.model,main.querySelector('.turn'),main.querySelector('.ib-zoom .zin'),main.querySelector('.ib-zoom .zout'));cv.title=T('Arraste para girar · roda do mouse para zoom · botão direito ou Shift para mover · duplo clique volta');}}
  if(g&&!p.home)main.insertAdjacentHTML('beforeend',(p.noCards||p.graph&&p.graph.draw?'':cards(g.nodes))+(p.links||[]).map(([to,t])=>`<p class="body"><a href="#/${to}">${esc(t)} →</a></p>`).join('')+alsoUsed(p)+children(p));
  if(p.sheet)main.insertAdjacentHTML('beforeend',alsoUsed(p));
  if(p.hazardTable)main.insertAdjacentHTML('beforeend',hazardTable(p.hazardTable));
  if(!g&&!p.home&&!p.catalog&&!p.machine&&!p.missing)main.insertAdjacentHTML('beforeend',children(p));   // a topic with no chart of its own still lists its pages
  if(p.catalog)catalogFilter(main);
  main.insertAdjacentHTML('beforeend',pager(p));
  main.querySelectorAll('.card canvas').forEach(c=>IN_RENDER_MODEL(c,c.dataset.model));
  menu(p);langSwitch();themeSwitch();document.querySelector('.menu-btn').textContent='☰ '+T('Tópicos e busca');
  document.documentElement.lang=LANG==='en'?'en':'pt-BR';
  document.title=(p.home?'':p.title+' · ')+'Immersive Atomic wiki';window.scrollTo(0,0);document.body.classList.remove('menu');
  if(at&&map&&g.nodes.some(n=>n.id===at)){host.scrollIntoView({block:'center'});map.focus(at);}
  else if(at){const n=nodesOf(p).find(n=>n.id===at),el=n&&n.ent&&(main.querySelector(`.made [data-ent="${n.ent}"]`)||main.querySelector(`[data-ent="${n.ent}"]`));if(el){el.classList.add('found');el.scrollIntoView({block:'center'});}}}   // #/page/node: the chart opened on that thing
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// ---------- previous / next, in the menu's order ----------
const kidsOf=p=>{const kids=pages.filter(q=>q.parent===p.id);return [...new Set(kids.map(k=>k.section||''))].flatMap(sec=>kids.filter(k=>(k.section||'')===sec));};
const withKids=p=>[p,...kidsOf(p).flatMap(withKids)];
const readingOrder=()=>[pageById.get('inicio'),...pages.filter(p=>p.group).sort((a,b)=>lineOf(a)-lineOf(b)).flatMap(withKids)];
function pager(p){const list=readingOrder(),i=list.indexOf(p);if(i<0)return '';
  const link=(q,cls,t)=>q?`<a class="${cls}" href="#/${q.id}"><small>${T(t)}</small><b>${esc(q.home?T('Início'):q.title)}</b></a>`:'';
  return `<nav class="pager" aria-label="${T('Página anterior e próxima')}">${link(list[i-1],'prev','← Anterior')}${link(list[i+1],'next','Próxima →')}</nav>`;}
// ---------- search of the whole wiki (side menu): the pages, and the catalog's things where their cards lead ----------
let DEST=null;   // where each thing's catalog card leads, by module
function destOf(id){if(!DEST){DEST=new Map();const {list,to}=catalogList();list.forEach(n=>{const d=to.get(n);DEST.set(keyOf(n),`#/${d.page.id}${d.node?'/'+d.node:''}`);});}
  return DEST.get(keyOf({ent:id,...IN_ENT[id]}));}
let INDEX=null;   // built on the first search, again when the language changes
function searchIndex(){if(INDEX)return INDEX;
  const list=readingOrder().filter(p=>!p.home).map(p=>({href:'#/'+p.id,title:p.title,names:[p.title,p.short],sub:p.parent?rootPage(p).title:T('Tópicos'),st:pageStatus(p),body:words([p.lead,p.text,p.facts,p.dataFacts,p.refs,p.sheet])})),byHref=new Map(list.map(e=>[e.href,e])),{list:things,to}=catalogList();
  things.forEach(n=>{const d=to.get(n),href=`#/${d.page.id}${d.node?'/'+d.node:''}`,own=d.own&&byHref.get(href),body=' '+(n.recipe||'')+' '+(n.info||'');
    if(own){own.names.push(n.name);own.body+=body;}else list.push({href,title:n.name,names:[n.name],sub:d.page.short||d.page.title,st:n.status,body});});
  list.forEach(e=>{e.names=e.names.filter(Boolean).map(norm);e.all=e.names.join(' ')+' '+norm(e.body);});return INDEX=list;}
// Every word typed has to be there; names that start with the text come first, then names that hold it, then texts
function search(q){q=norm(q).trim();const typed=q.split(/\s+/);
  const rank=e=>e.names.some(n=>n===q)?0:e.names.some(n=>n.startsWith(q))?1:typed.every(w=>e.names.some(n=>n.includes(w)))?2:3;
  return searchIndex().filter(e=>typed.every(w=>e.all.includes(w))).map(e=>[rank(e),e]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);}
function searchBox(nav){const input=nav.querySelector('.find input'),out=nav.querySelector('.find-out'),MAX=40;
  const draw=()=>{const q=input.value.trim();nav.classList.toggle('finding',!!q);if(!q){out.innerHTML='';return;}
    const found=search(q);out.innerHTML=`<p role="status">${found.length?`${found.length} ${T(found.length===1?'resultado':'resultados')}${found.length>MAX?` · ${T('mostrando os primeiros')} ${MAX}`:''}`:T('Nada encontrado.')}</p>`+found.slice(0,MAX).map(e=>`<a href="${e.href}">${e.st?`<span class="dot st-${slug(e.st)}" title="${esc(T(e.st))}"></span>`:'<span class="dot none"></span>'}<span><b>${esc(e.title)}</b><small>${esc(e.sub)}</small></span></a>`).join('');};
  input.oninput=draw;
  input.onkeydown=e=>{if(e.key==='Escape'){input.value='';draw();}else if(e.key==='Enter'){const a=out.querySelector('a');if(a)a.click();}};
  // the address of the page already open fires no hashchange
  out.onclick=e=>{const a=e.target.closest('a');if(a&&a.getAttribute('href')===location.hash){e.preventDefault();render();}};}
// The catalog: every thing of the mod on any chart, once each (22/12/2026), with where its card leads: its own page, or
// the chart that draws it. The contamination chart is left out: its boxes are categories, not things.
const NOT_THINGS=new Set(['maquinas','maquinas-e-instrumentos','materiais-da-receita','so-na-estacao','variaveis-do-jogador']);   // boxes that only explain a chart
function catalogList(){const spots=new Map(),own=new Map(),to=new Map();
  pages.forEach(p=>{const n=p.about?{ent:p.about,...IN_ENT[p.about]}:thingOf(p);if(n&&!own.has(keyOf(n)))own.set(keyOf(n),p);});
  pages.filter(p=>!p.noCards).forEach(p=>{const all=nodesOf(p);all.forEach(n=>{if(n.status==='IE'||n.status==='Vanilla'||/•\s*(IE|Vanilla)$/i.test(n.name)||n.id==='pmod'||NOT_THINGS.has(n.ent))return;
    const k=keyOf(n);if(!spots.has(k))spots.set(k,[]);
    // the best chart: of the thing's own topic, an overview before a machine's, a page before the whole topic, the smallest
    spots.get(k).push({n,p,rank:(rootPage(p).id===HOME.get(k)?0:1e5)+(p.machine?5e4:0)+(p.parent?0:2e4)+(n.alias?1e4:0)+(p.graph&&p.graph.draw&&!p.lists&&!p.graph.draw.nodes.some(d=>d.id===n.id)?3e4:0)+all.length});});});
  const list=[...spots].map(([k,all])=>{all.sort((a,b)=>a.rank-b.rank);
    const base=n=>!n.ent||n.name===(LANG==='en'?(IN_ENT[n.ent].en||[])[0]:clean(IN_ENT[n.ent].name)),named=all.filter(s=>base(s.n));
    const n=(named.length?named:all).map(s=>s.n).reduce((a,b)=>RANK.indexOf(b.status)<RANK.indexOf(a.status)?b:a);
    const linked=all.map(s=>pageById.get(s.n.page)).find(q=>q&&(n.kind==='machine'||!q.machine)),there=linked&&all.find(s=>s.p===linked);
    to.set(n,own.has(k)?{page:own.get(k),own:true}:there?{page:linked,node:there.n.id}:linked?{page:linked}:{page:all[0].p,node:all[0].n.id});return n;});
  return {list:list.sort((a,b)=>RANK.indexOf(a.status)-RANK.indexOf(b.status)),to};}
function catalogFilter(main){const out=main.querySelector('#cat'),input=main.querySelector('input'),{list:things,to}=catalogList();let st='';
  const draw=()=>{const q=norm(input.value),list=things.filter(n=>(!st||n.status===st)&&norm(n.name+' '+n.recipe+' '+n.info).includes(q));
    out.innerHTML=list.length?cards(list,true,to):`<p class="body">${T('Nada encontrado.')}</p>`;out.querySelectorAll('canvas').forEach(c=>IN_RENDER_MODEL(c,c.dataset.model));};
  input.oninput=draw;main.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{st=b.dataset.st;main.querySelectorAll('[data-st]').forEach(x=>x.classList.toggle('on',x===b));draw();});draw();}

// ---------- language switch (top right corner) ----------
// First visit: a note under the switches; gone for good once closed or once a switch is used
const hintStore={seen(){try{return localStorage.getItem('in-wiki-hint')==='1'}catch(e){return true}},done(){try{localStorage.setItem('in-wiki-hint','1')}catch(e){}}};
const prefsHint=()=>hintStore.seen()?'':`<div class="prefs-hint" role="note"><b>${T('Novo por aqui?')}</b> ${T('Escolha aqui o idioma da wiki e o visual: Padrão, cinza, ou Atômico, com madeira e cobre.')}<button type="button" class="hint-ok">${T('Entendi')}</button></div>`;
function themeSwitch(){let box=document.querySelector('.theme-sw');
  if(!box){box=document.createElement('div');box.className='theme-sw';(document.querySelector('nav.side .p-theme-sw')||document.body).append(box);}
  box.setAttribute('role','group');box.setAttribute('aria-label',T('Tema'));
  box.innerHTML=[['padrao',T('Padrão')],['premium',T('Atômico')]].map(([k,l])=>`<button type="button" data-theme="${k}"${k===THEME?' class="on" aria-pressed="true"':' aria-pressed="false"'}>${l}</button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.theme===THEME)return;THEME=b.dataset.theme;themeStore.set(THEME);hintStore.done();
    document.documentElement.classList.toggle('premium',THEME==='premium');themeSwitch();});}
function langSwitch(){let box=document.querySelector('.lang');
  if(!box){box=document.createElement('div');box.className='lang';(document.querySelector('nav.side .p-lang')||document.body).append(box);}
  box.setAttribute('role','group');box.setAttribute('aria-label',T('Idioma'));
  box.innerHTML=[['pt','PT-BR'],['en','EN']].map(([k,l])=>`<button type="button" data-lang="${k}"${k===LANG?' class="on" aria-pressed="true"':' aria-pressed="false"'}>${l}</button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.lang===LANG)return;LANG=b.dataset.lang;store.set(LANG);hintStore.done();build();render();});}

// ---------- side menu ----------
// Grouped by 'group' (top-level topics), each topic with its one-line 'desc'; inside a topic the pages are grouped by
// 'section'. A coloured square tells the status, an icon the kind of page (machine, overview). The current branch opens.
const opened=new Set();
// The dot: on a machine's page, the machine's own status (22/12/2026); on the others the LEAST developed status of the
// page's own things (16/11/2026, the user: green only when all of it works in the game).
const RANK=['No jogo','A refazer','Em produção','Registrado','Definido','Previsto','Em aberto'],chartStatus=new Map();
// except work in progress (purple), which wins over everything
const sumUp=list=>{list=list.filter(s=>RANK.includes(s));return !list.length?null:list.includes('Em produção')?'Em produção':RANK[Math.max(...list.map(s=>RANK.indexOf(s)))];};
// Where nothing works yet, the status most of it has: one open question does not make a planned topic 'nothing decided'
const mostOf=list=>RANK.map(s=>[s,list.filter(x=>x===s).length]).reduce((a,b)=>b[1]>a[1]?b:a,[null,0])[0];
const pageStatus=p=>{if(p.status)return p.status;if(!chartStatus.has(p.id)){const own=ownOf(p),st=own.map(n=>n.status);chartStatus.set(p.id,own.some(works)?sumUp(st):mostOf(st));}return chartStatus.get(p.id);};
const dot=p=>{const st=pageStatus(p);return st?`<span class="dot st-${slug(st)}" title="${esc(T(st))}"></span>`:'';};
const label=p=>esc(p.short||p.title);
function menu(cur){const nav=document.querySelector('nav.side'),root=q=>q.parent?root(pageById.get(q.parent)):q;if(cur&&cur.id!==menu.last){opened.add(root(cur).id);menu.last=cur.id;}
  const kid=(k,sub)=>`<a class="k${sub?' k2':''}${k===cur?' on':''}" href="#/${k.id}" title="${esc(k.title)}"><span class="ico">${k.machine||k.icon==='machine'?'⚙':'◇'}</span><span class="k-txt">${label(k)}</span>${dot(k)}</a>`+(sub?'':pages.filter(q=>q.parent===k.id).map(q=>kid(q,true)).join(''));   // a page's own sub-pages, indented under it
  const topic=t=>{const kids=pages.filter(q=>q.parent===t.id),open=opened.has(t.id),secs=[...new Set(kids.map(k=>k.section||''))];
    return `<div class="topic${open?' open':''}${t===cur?' on':''}"><div class="t-row np" data-topic="${t.id}"><a class="t-link" href="#/${t.id}">${dot(t)}<span class="t-txt"><b>${label(t)}</b>${t.desc?`<small>${esc(t.desc)}</small>`:''}</span></a>${kids.length?`<button class="tog" type="button" data-id="${t.id}" aria-expanded="${open}" aria-label="${T(open?'Fechar':'Abrir')} ${esc(t.title)}">${open?'▾':'▸'}</button>`:''}</div>
      ${kids.length&&open?`<div class="t-kids">${secs.map(sec=>`${sec?`<div class="sub">${esc(T(sec))}</div>`:''}${kids.filter(k=>(k.section||'')===sec).map(k=>kid(k)).join('')}`).join('')}</div>`:''}</div>`;};
  const tops=pages.filter(q=>q.group).sort((a,b)=>lineOf(a)-lineOf(b)),groups=[...new Set(tops.map(q=>q.group))];
  nav.innerHTML=`<a class="brand" href="#/inicio"><img class="logo" src="recursos/logo.png" alt=""><h1>Immersive Atomic</h1></a><div class="ver">${T('Addon do Immersive Engineering')} · ${esc(G.meta.version)}</div>
    <div class="prefs"><div class="pref"><span>${T('Idioma')}</span><div class="p-lang"></div></div><div class="pref"><span>${T('Tema')}</span><div class="p-theme-sw"></div></div></div>${prefsHint()}
    <div class="find"><input type="search" placeholder="${T('Buscar na wiki…')}" aria-label="${T('Buscar na wiki')}"></div><div class="find-out"></div>
    <a class="home${cur&&cur.home?' on':''}" href="#/inicio"><span class="ico">⌂</span>${T('Início')}</a>
    ${groups.map(g=>`<div class="grp">${esc(T(g))}</div>${tops.filter(q=>q.group===g).map(topic).join('')}`).join('')}
    <div class="side-key full"><b>${T('Legenda das cores')}</b>${statusKey()}<div class="kinds"><span><span class="ico">⚙</span>${T('máquina')}</span><span><span class="ico">◇</span>${T('visão geral')}</span></div></div>`;
  nav.classList.remove('finding');searchBox(nav);
  const ok=nav.querySelector('.hint-ok');if(ok)ok.onclick=()=>{hintStore.done();ok.parentNode.remove();};
  nav.querySelectorAll('.tog').forEach(b=>b.onclick=()=>{const id=b.dataset.id;opened.has(id)?opened.delete(id):opened.add(id);menu(cur);langSwitch();themeSwitch();});}
document.querySelector('.menu-btn').onclick=()=>document.body.classList.toggle('menu');
// The side menu's width: drag its right edge (the user: with many topics open it got narrow); kept for the next visit
(()=>{const layout=document.querySelector('.layout'),grip=document.createElement('div');grip.className='side-grip';grip.title=T('Arraste para ajustar');
  const setW=w=>{w=Math.max(220,Math.min(560,w));layout.style.setProperty('--side-w',w+'px');try{localStorage.setItem('in-wiki-side',w)}catch(e){}};
  try{const w=+localStorage.getItem('in-wiki-side');if(w)setW(w);}catch(e){}
  layout.append(grip);let x0=null,w0=0;
  grip.onpointerdown=e=>{x0=e.clientX;w0=document.querySelector('nav.side').getBoundingClientRect().width;grip.setPointerCapture(e.pointerId);document.body.classList.add('resizing');};
  grip.onpointermove=e=>{if(x0!==null)setW(w0+e.clientX-x0);};
  grip.onpointerup=grip.onpointercancel=()=>{x0=null;document.body.classList.remove('resizing');};})();
build();
addEventListener('hashchange',render);render();
})();
