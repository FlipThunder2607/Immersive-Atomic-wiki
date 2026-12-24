/* Progress map of Immersive Atomic. Source: docs/CATALOGO-ITENS-E-MAQUINAS.md and the mod's code.
   UPDATE AT THE END OF EVERY VERSION: meta (version, date), each node's status and its recipe/info text.
   Statuses: 'No jogo' (works in the game), 'Registrado' (exists, nothing uses it yet), 'Definido' (process agreed, no
   code yet), 'Previsto' (planned, details open), 'Em aberto' (undecided); 'IE' and 'Vanilla' are outside the mod.
   Quantities are game design values, not real chemical procedures. */
window.IN_GRAPH={width:2820,height:2000,nodes:[],edges:[],
  meta:{version:'0.2.1',next:'0.2.2',updated:'23/12/2026'}};
(()=>{const g=IN_GRAPH;
const n=(id,name,x,y,kind,img,recipe,info,status='Previsto',extra={})=>g.nodes.push({id,name,x,y,kind,img,recipe,info,status,...extra});
// u: a module of entidades.js placed on the map, with what is particular to this use
const u=(id,ent,x,y,own={})=>g.nodes.push({id,x,y,...IN_USE(ent,own)});
const item=(id,name,x,y,img,recipe,info,status='Registrado',extra={})=>n(id,name,x,y,'item',img,recipe,info,status,extra);
// Fluids show the game's own animated texture (copied to fluidos/ by ferramentas/texturas_v2.py)
const fluid=(id,name,x,y,file,recipe,info,status='Registrado')=>n(id,name,x,y,'fluid','fluidos/'+file+'_still.png',recipe,info,status);
const m=(id,name,x,y,recipe,info,status,extra={})=>n(id,name,x,y,'machine',null,recipe,info,status,extra);
// via: the edge's own points, where the automatic elbow would run over another edge
const e=(a,b,type='main',label='',via=null)=>g.edges.push({a,b,type,label,via});
const ico=s=>'x16/'+s+'.png', ie=s=>'progressao/assets/'+s+'.png';
const concept={concept:'../linha-geral/yellowcake-machines-concept-v1.png',conceptNote:'Prancha conceitual da linha; ainda sem modelo 3D desta máquina.'};

// ---------- Line 1 ----------
u('u','po-de-uranio-ie',95,480);
u('m1','processamento-quimico',300,480,{recipe:'Lote: 8 pós de urânio + 4 reagentes + 8.000 mB de água → 8.000 mB de polpa. Com licor reciclado (efluente químico ou pobre) no lugar de até 4.000 mB da água, o lote gasta 1 reagente a menos com o efluente químico ou 2 com o pobre.',info:'Reator por lotes: os sólidos entram e a bomba enche (4 s; o reciclado entra primeiro), o agitador reage (32 s), a polpa escoa (8 s). Tanques de água, de licor reciclado e de polpa de 16.000 mB; a água e o efluente têm cada um a sua porta. Máquinas lado a lado se juntam e dividem os dois.'});
u('polpa','polpa-de-uranio',510,480);
u('m2','filtro-prensa',715,480,{recipe:'Lote: 8.000 mB de polpa → 6.000 mB de solução bruta + 2 rejeitos minerais úmidos. Também filtra lama neutralizada: 8.000 mB → 6.000 mB de água comum + 2 tortas de neutralização.',info:'32 panos nas placas + 32 reservas (64 usos cada). Fechar (água ou óleo hidráulico) → pressurizar e filtrar → abrir. A cada 4 lotes lava os panos com 1.000 mB de solução de lavagem → 1.000 mB de efluente + 1 rejeito. 19.040 IF/lote com água, 8.720 com óleo.'});
u('bruta','solucao-bruta',925,480);
u('m3','separacao-quimica',1130,480,{recipe:'Solução bruta + solução de lavagem (+ reposição de solvente) → solução purificada + efluente químico.',info:'Dois misturadores-decantadores. Extração: 6.000 mB de bruta + 3.600 de solvente. Lavagem: 3.600 de solvente carregado + 2.000 de lavagem. Decantação de 30 s por lote. Reservatório pulmão de 8.000 mB: a porta só completa até 3.600; perda de 150 mB de solvente por lote (zircônio 200).'});
u('pura','solucao-purificada',1340,480);
u('m4','precipitacao',1545,480,{recipe:'Lote: 8.000 mB de solução purificada + 4 agentes precipitantes → 8 concentrados úmidos + 6.000 mB de licor de precipitação (2 min, 64.000 IF).',info:'Tanque agitado: a solução enche o tanque → o agente é dosado e o agitador mistura (80 s, 32 IF/t) → a bomba leva a polpa ao filtro de tambor, que segura o sólido enquanto o líquido sai como licor de precipitação (40 s, 16 IF/t). Leito de cristais: lotes seguidos do mesmo material precipitam até 25% mais rápido, e o leito cheio poupa um agente. Hélice, tambor e líquido animados.'});
u('umido','concentrado-umido',1755,480);
u('m5','secador-industrial',1960,480);
u('yellow','yellowcake',2170,480,{recipe:'Sai do secador industrial: 8 por lote.',info:'Fim da linha 1: concentrado de urânio, não combustível enriquecido.'});
u('drum','tambor-de-concentrado',2390,480,{recipe:'Bancada, como o barril de metal do IE em aço: 3 lajes de chapa de aço em cima, 5 blocos de chapa de aço nos lados e embaixo, e um bloco de manipulação radioativa no meio.',info:'Tambor de aço lacrado: 1 slot, só yellowcake, até 64. Quebrado, guarda o conteúdo (como a shulker box) e vira um único item para carregar, estocar ou mandar por esteira; funil, esteira e tubos enchem e esvaziam; o comparador lê o nível. A próxima linha só vai aceitar yellowcake em tambores.'});
['u','m1','polpa','m2','bruta','m3','pura','m4','umido','m5','yellow','drum'].forEach((id,i,arr)=>{if(i)e(arr[i-1],id)});

// ---------- Inputs ----------
u('sulfur','enxofre-ie',95,90);
u('nitrate','nitrato-ie',305,90);
u('reagent','reagente-de-processamento',300,280,{ingredients:[['enxofre','2'],['nitrato','2']],yield:'4 reagentes'});
u('water','agua',95,280,{recipe:'Encanamento ou recipiente; também a água recuperada da filtração da lama.',info:'8.000 mB por lote do processamento químico (menos com licor reciclado); também na solução de lavagem e no concreto.'});
u('filter','filtro',715,260,{grid:['progressao/assets/madeira.png','progressao/assets/tecido.png','progressao/assets/madeira.png','progressao/assets/vareta.png','progressao/assets/tecido.png','progressao/assets/vareta.png','progressao/assets/madeira.png','progressao/assets/tecido.png','progressao/assets/madeira.png'],yield:'1 filtro'});
u('worn','filtro-usado-esgotado',715,90);
u('bio','biodiesel-ie',920,80);
u('mixer','misturador-ie',1240,80,{recipe:'Solvente: 1.000 mB de biodiesel + 1 pó de nitrato → 1.000 mB (3.200 IF). Lavagem: 1.000 mB de água + 1 pó de nitrato → 1.000 mB (1.600 IF); ou 2.000 mB de licor de precipitação + 1 pó de nitrato → 2.000 mB.',info:'Prepara os dois líquidos da separação química. Modelo: o Misturador do IE.',step:'No jogo'});
u('water2','agua',1450,80,{recipe:'Encanamento ou recipiente.',info:'A água da solução de lavagem, no Misturador do IE.',alias:'water'});
u('solvent','solvente-de-extracao',1350,280);
u('wash','solucao-de-lavagem',1130,280);
u('hydOil','oleo-hidraulico',510,280,{recipe:'Refinaria do IE: óleo de rícino + fosfato de tricresila (receita ainda não feita).',info:'Fluido hidráulico do filtro-prensa: 5 mB por fechamento, fecha em 1,5 s. A água serve para começar, mas mal: 100 mB, 6 s e o triplo da energia dos atuadores.'});
u('agent','agente-precipitante',1545,260,{ingredients:[['x16/cal.png','2'],['nitrato','2']],yield:'4 agentes'});
u('coke','forno-de-coque-ie',1130,935);
u('lime','cal',925,935,{recipe:'Forno de Coque do IE: 1 diorito → 1 cal (900 t); 1 calcário → 2, se algum mod tiver calcário.',info:'Cáustica. Neutraliza o efluente e o rejeito; entra no agente precipitante.'});
e('sulfur','reagent','supply','',[[95,155],[95,185],[280,185],[280,215]]);e('nitrate','reagent','supply');e('reagent','m1','supply');e('water','m1','supply','',[[95,345],[95,362],[270,362],[270,415]]);e('filter','m2','supply');e('hydOil','m2','supply','hidráulica',[[510,345],[510,362],[680,362],[680,415]]);e('water','m2','supply','',[[95,345],[95,362],[680,362],[680,415]]);e('wash','m2','supply','lavagem',[[1078,280],[790,280],[790,415]]);e('m2','eff','waste','lavagem',[[790,545],[790,590],[1340,590],[1340,650]]);e('filter','worn','recycle');e('bio','mixer','supply');e('water2','mixer','supply');e('mixer','solvent','supply','',[[1315,145],[1315,190],[1350,190],[1350,215]]);e('mixer','wash','supply','',[[1165,145],[1165,190],[1130,190],[1130,215]]);e('solvent','m3','supply','',[[1350,345],[1350,380],[1160,380],[1160,415]]);e('wash','m3','supply');e('agent','m4','supply');
e('nitrate','mixer','supply','',[[357,90],[400,90],[400,165],[1100,165],[1100,115],[1155,115]]);
e('nitrate','agent','supply','',[[357,90],[400,90],[400,165],[1545,165],[1545,195]]);

// ---------- Residues, recovery and treatment ----------
u('residue','rejeito-mineral-umido',715,715);
u('nres','rejeito-neutralizado',715,935,{ingredients:[['x16/rejeito_mineral_umido.png','4'],['x16/cal.png','1']],yield:'4 rejeitos neutralizados'});
u('crushRes','triturador-ie',510,715,{recipe:'1 rejeito neutralizado → 1 areia + 15% pepita de ferro + 10% argila + 3% pepita de urânio (3.200 IF).',info:'Reaproveita o que a lixiviação deixou no sólido: ganga (areia), minerais de ferro, argila e um pouco de urânio. O urânio é só um bônus.',step:'No jogo'});
u('resOut','areia-e-pepitas',300,715);
u('liquor','licor-de-precipitacao',1760,280);
e('m4','liquor','waste','',[[1620,415],[1620,280],[1708,280]]);e('liquor','mixer','recycle','licor',[[1760,215],[1760,175],[1300,175],[1300,145]]);
u('eff','efluente-quimico',1340,715);
u('extract','extratora-de-metais',1545,935,{recipe:'Lote: 12.000 mB de efluente → 12.000 mB de efluente pobre + 6 depósitos metálicos mistos (7 com placas de chumbo-prata, 8 com electrum).',info:'Cuba eletrolítica com 6 placas: encher → preparar (5 s) → recuperar (1 min, 512 IF/t com aço) → drenar (1.000 mB/s) enquanto as placas sobem e o raspador as limpa na bandeja; as placas só descem com a cuba cheia de novo. O transformador gasta 20 a 26 mB de óleo isolante por lote e sem ele a máquina para.'});
u('deposit','deposito-metalico-misto',1760,935);
u('recovery','triturador-ie',1960,935,{recipe:'1 depósito → escória + 20% ferro, 12% alumínio, 8% cobre, 6% chumbo, 4% níquel, 2% urânio, 30% argila (4.800 IF).',info:'Os metais que estavam dissolvidos no efluente voltam como pepitas.',step:'No jogo'});
u('nuggets','metais-recuperados',2170,935);
u('poor','efluente-pobre',1545,1180);
u('neutral','misturador-ie',1130,1180,{name:'Neutralização • IE',recipe:'Misturador do IE: 1.000 mB de efluente químico OU efluente pobre + 1 cal → 1.000 mB de lama neutralizada (1.600 IF).',info:'Os metais precipitam com a cal. Modelo: o Misturador do IE.',step:'No jogo'});
u('sludge','lama-neutralizada',925,1180);
u('filterSludge','filtro-prensa',715,1180,{name:'Filtração da lama',recipe:'No filtro-prensa: 8.000 mB de lama neutralizada → 2 tortas + 6.000 mB de água comum.',info:'O mesmo filtro-prensa e os mesmos filtros; um tipo de alimentação por vez.'});
u('cake','torta-de-neutralizacao',510,1180);
u('block','aglomerado-impuro',510,935,{grid:['rejeito_neutralizado','rejeito_neutralizado','','rejeito_neutralizado','rejeito_neutralizado','','','',''],yield:'Aglomerado impuro'});
u('concrete','misturador-ie',300,1180,{name:'Concreto • IE',recipe:'Misturador do IE: 500 mB de água + 2 areias + 1 torta + 1 cascalho → 500 mB de concreto (3.200 IF).',info:'A torta no lugar da argila da receita do IE. Modelo: o Misturador do IE.',step:'No jogo'});
u('reuse','agua-recuperada',95,1180);
u('plates','placas-de-eletrodo',1545,715,{crafts:[{title:'Placa de aço',grid:['progressao/assets/vareta.png','progressao/assets/chapa_cobre.png','progressao/assets/vareta.png','','progressao/assets/chapa_aco.png','','','progressao/assets/chapa_aco.png',''],yield:'1 placa de aço'},{title:'Placa de chumbo-prata',ingredients:[['x16/eletrodo_aco.png','1'],['progressao/assets/chapa_chumbo.png','2'],['progressao/assets/chapa_prata.png','1']],yield:'1 placa de chumbo-prata'},{title:'Placa revestida de electrum',ingredients:[['x16/eletrodo_chumbo_prata.png','1'],['progressao/assets/chapa_electrum.png','3']],yield:'1 placa de electrum'}]});
u('condensate','agua-do-secador',1960,715);
e('m2','residue','waste');e('residue','nres','main');e('coke','lime','supply');e('lime','nres','supply');e('nres','block','recycle');e('nres','crushRes','recycle','',[[663,915],[620,915],[620,735],[595,735]]);e('crushRes','resOut','recycle');
e('m3','eff','waste','',[[1130,545],[1130,597],[1315,597],[1315,650]]);e('m5','condensate','waste');e('eff','extract','waste','',[[1392,715],[1430,715],[1430,935],[1460,935]]);e('extract','deposit','main');e('deposit','recovery','main');e('recovery','nuggets','main');e('extract','poor','waste');e('poor','neutral','recycle');e('eff','neutral','waste','',[[1340,780],[1340,1030],[1160,1030],[1160,1115]]);e('lime','neutral','supply','',[[925,1000],[925,1050],[1100,1050],[1100,1115]]);e('neutral','sludge','main');e('sludge','filterSludge','main');e('filterSludge','cake','main');e('cake','block','recycle');e('cake','concrete','recycle');e('filterSludge','reuse','recycle','',[[715,1245],[715,1290],[95,1290],[95,1245]]);e('plates','extract','supply');
// Back to machine 1, each by its own lane: the effluent above the residue row, the depleted effluent round the bottom
// and up the far left, the recovered water up the left
e('eff','m1','recycle','licor reciclado',[[1288,715],[1235,715],[1235,605],[330,605],[330,545]]);
e('poor','m1','recycle','licor reciclado',[[1545,1245],[1545,1330],[25,1330],[25,600],[285,600],[285,545]]);
e('reuse','m1','recycle','',[[95,1115],[95,620],[260,620],[260,545]]);e('condensate','m1','recycle','água',[[1880,715],[1880,612],[355,612],[355,545]]);

// ---------- Line 2: enrichment (its start). line:2 keeps these off the wiki's purification chart ----------
const L2={line:2};
u('sulfurA','enxofre',95,1520,{info:'1 por ciclo da Unidade de Ácido Sulfúrico; um bloco vale 9 ciclos.',line:2,alias:'sulfur'});
u('acidUnit','unidade-de-acido-sulfurico',300,1520,{recipe:'Ciclo (provisório, 5 s, 3.200 IF): 1 enxofre + 500 mB de água → 500 mB de ácido sulfúrico + 250 mB de vapor. Um bloco de enxofre faz um ciclo 9 vezes mais longo, com 9 vezes a água e a produção.',info:'O processo de contato: o fusor derrete o enxofre com o vapor da caldeira e ele queima com chama azul, dentro do queimador, no ar do soprador, a caldeira de recuperação esfria o gás e faz vapor, as três camadas de catalisador do conversor fazem trióxido de enxofre e a torre de absorção o transforma em ácido sulfúrico; o gás limpo sai pela chaminé. Com o tanque de vapor cheio, a válvula de alívio do tambor solta o excesso. Chama na janela do queimador, sons e fumaça só com a máquina rodando. Estrutura 5×9×8 (187 blocos). Modelo do usuário.',line:2});
u('waterA','agua',300,1720,{recipe:'Encanamento ou recipiente.',info:'Entra no alto da torre de absorção: 500 mB por ciclo.',line:2,alias:'water'});
u('sacid','acido-sulfurico',510,1520,{recipe:'Sai da Unidade de Ácido Sulfúrico: 500 mB por ciclo.',info:'Corrosivo e oxidante. Vai para o Forno de Ácido Fluorídrico.',line:2});
u('steam','vapor',510,1720,{recipe:'Subproduto da caldeira de recuperação: 250 mB por ciclo.',info:'Quente. Funciona nas máquinas a vapor de outros mods; com o tanque cheio a máquina solta o excesso pela válvula de alívio.',line:2});
u('fluorite','fluorita',510,1900,{recipe:'Minério de fluorita do Overworld (camadas 10 a 60): quebrado dá 1 a 2 cristais. Também na Escavadeira do IE.',info:'Fluoreto de cálcio. Vale a fluorita de qualquer mod (oreFluorite, gemFluorite).',line:2});
u('crushF','triturador-ie',715,1900,{recipe:'1 minério de fluorita → 3 pós de fluorita; 1 cristal → 1 pó.',info:'O Triturador do IE moe a fluorita para o forno.',step:'No jogo',line:2});
u('fluoriteDust','po-de-fluorita',715,1720,{recipe:'Sai do Triturador do IE (3 por minério, 1 por cristal).',info:'Fluoreto de cálcio em pó: o que o Forno de Ácido Fluorídrico usa, 1 por ciclo. Vale o de qualquer mod (dustFluorite).',line:2});
u('hfk','forno-de-acido-fluoridrico',715,1520,{recipe:'Ciclo (provisório, 10 s, 12.800 IF): 1 pó de fluorita + 500 mB de ácido sulfúrico → 500 mB de ácido fluorídrico + 1 gesso. Recuperação: 1.000 mB de ácido diluído + 250 mB de ácido sulfúrico → 400 mB de ácido fluorídrico.',info:'Forno rotativo: o elevador de canecas leva a fluorita até a cabeça de alimentação, onde entra o ácido, reagem no tambor aquecido que gira (coroa dentada, pinhão e roletes), o gás passa pelo lavador e pelo condensador até o tanque e o gesso sai na cabeça de descarga. Bobinas e aquecedores acesos, tambor, pinhão e roletes girando, LEDs e manômetros nos painéis das coifas, sons do tambor, do acionamento e das bobinas. Estrutura 5×9×5 (153 blocos). Modelo do usuário.',line:2});
u('hf','acido-fluoridrico',925,1520,{recipe:'Sai do Forno de Ácido Fluorídrico: 500 mB por ciclo.',info:'Corrosivo e tóxico. Entra no Hidrofluoretador e na Unidade de Fluoração.',line:2});
u('gyp','gesso',925,1720,{recipe:'Subproduto do Forno de Ácido Fluorídrico: 1 por ciclo.',info:'Três usos: no Forno a Arco do IE com pó de coque volta a cal e enxofre (2 gessos → 2 cais + 1 enxofre); no Misturador do IE substitui a argila no concreto e rende 750 mB; 4 fazem o Bloco de Gesso, que vira ladrilho, tijolos, laje e escada como o aglomerado.',line:2});
u('h2','hidrogenio',1340,1720,{recipe:'Sai do Eletrolisador: água ou vapor → hidrogênio + oxigênio.',info:'Reduz o yellowcake na Unidade de Redução. Inflamável.',line:2});
u('elz','eletrolisador',1550,1720,{recipe:'Ciclo (12,5 s): 500 mB de água → 1.000 mB de hidrogênio + 500 mB de oxigênio + 5 mB de água pesada, 1.024 IF/t. Com vapor são 768 IF/t, mas sem água pesada.',info:'O transformador, em óleo isolante, alimenta duas baterias de células; os gases se formam nelas e sobem para os tanques. Gasta cerca de 11 mB de óleo por ciclo e sem ele para. Hidrogênio cheio para a máquina; o oxigênio que sobra é solto e a água pesada que sobra se perde. As células brilham em azul enquanto roda. Estrutura 5×9×5 (176 blocos).',line:2});
u('waterE','agua-ou-vapor',1550,1900,{line:2});
u('heavyW','agua-pesada-2',1760,1900,{info:'Só com água, não com vapor. O que sobra com o tanque cheio se perde. Uso previsto: um reator a água pesada.',line:2});
u('o2','oxigenio',1760,1720,{info:'Com o tanque cheio a válvula de alívio do Eletrolisador solta o excesso. Uso previsto: bônus opcional na queima da Unidade de Ácido Sulfúrico (ainda não). Oxidante.',line:2});
u('drumA','tambor-de-concentrado',1130,1720,{recipe:'Da linha 1, cheio de yellowcake.',info:'Guarda e transporta o yellowcake; a Unidade de Redução só recebe yellowcake em tambores.',line:2,alias:'drum'});
u('convRed','unidade-de-reducao',1130,1520,{line:2});
u('convHidro','hidrofluoretador',1340,1520,{line:2});
u('convFluor','unidade-de-fluoracao',1550,1520,{line:2});
u('uf6n','hexafluoreto-natural',1760,1520,{recipe:'Saída da conversão → Unidade de Enriquecimento.',info:'UF₆ com a proporção natural de urânio-235. Lilás claro ao branco, com cristais hexagonais.',line:2});
u('enrB','unidade-de-enriquecimento-1-modulo',1970,1520,{line:2});
u('deconv','unidade-de-desconversao',2180,1720,{recipe:'1.000 mB de hexafluoreto empobrecido + 500 mB de vapor → 2 óxidos de urânio empobrecido + 600 mB de ácido fluorídrico (10 s, 192 IF/t).',info:'O vapor quebra o hexafluoreto no reator de hidrólise; o pó passa pelo forno rotativo, aquecido pelo forno elétrico, e sai como óxido estável, e o ácido fluorídrico volta para a linha.',line:2});
u('uf6d','hexafluoreto-empobrecido',2180,1520,{info:'Pouco urânio-235; vai para a Desconversão.',line:2});
g.nodes.filter(x=>['sacid','steam','hf'].includes(x.id)).forEach(x=>x.line=2);
e('sulfurA','acidUnit','supply');e('waterA','acidUnit','supply');e('acidUnit','sacid');e('acidUnit','steam','waste','',[[300,1585],[300,1640],[440,1640],[440,1720],[458,1720]]);
e('sacid','hfk');e('fluorite','crushF','supply');e('crushF','fluoriteDust');e('fluoriteDust','hfk','supply');e('hfk','hf');e('hfk','gyp','waste','',[[715,1585],[715,1640],[860,1640],[860,1720],[873,1720]]);
e('hf','convHidro','','',[[925,1455],[925,1420],[1340,1420],[1340,1455]]);e('hf','convFluor','supply','',[[925,1455],[925,1400],[1550,1400],[1550,1455]]);e('drumA','convRed','supply');e('h2','convRed','supply');e('convRed','convHidro');e('convHidro','convFluor');e('elz','h2');e('waterE','elz','supply');e('elz','o2','waste');e('elz','heavyW');e('convFluor','uf6n');e('uf6n','enrB');e('enrB','uf6d','waste');e('uf6d','deconv','waste');
})();
