// Checks the wiki before a commit. Run from anywhere:
//   node wiki/tools/check.cjs              loads every data script like the browser does, then checks ids, edges, images,
//                                          3D models, English texts and the mod's fluids; exits 1 on errors
//   node wiki/tools/check.cjs --stamp      also writes ?v=<content hash> on every script and style in index.html
//   node wiki/tools/check.cjs --snapshot f writes every graph's nodes as the pages show them (both languages) to f, to diff
//                                          a refactor's before and after
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const WIKI = path.resolve(__dirname, '..'), BASE = 'recursos/itens-e-fluidos/';
const MOD = path.resolve(WIKI, '../codigo-atual-ImmersiveNuclear/src/main/resources/assets/immersiveatomic');   // absent on a bare wiki clone
const args = process.argv.slice(2), errors = [], warnings = [];

// The scripts in index.html, in its order
const html = fs.readFileSync(path.join(WIKI, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"?]+)(?:\?v=[^"]*)?"/g)].map(m => m[1]);
const ctx = {console, localStorage: {getItem: () => null, setItem() {}}};
ctx.window = ctx;
vm.createContext(ctx);
for(const f of scripts)
{
	if(f === 'wiki.js' || f.endsWith('mapa.js'))
	{
		try
		{
			new vm.Script(fs.readFileSync(path.join(WIKI, f), 'utf8'), {filename: f});    // the page code needs a DOM: compiled, not run
		}
		catch(e)
		{
			errors.push(f + ': ' + e.message);
		}
		continue;
	}
	try
	{
		vm.runInContext(fs.readFileSync(path.join(WIKI, f), 'utf8'), ctx, {filename: f});
	}
	catch(e)
	{
		console.error(f + ': ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n'));
		process.exit(1);
	}
}
const G = ctx.IN_GRAPH, W = ctx.IN_WIKI, EN = ctx.IN_WIKI_EN || {}, MODELS = ctx.IN_MODELS || {};

// Every graph: the map and each page's own plan
const graphs = [['map', G]].concat(W.pages.filter(p => p.graph && p.graph.plan).map(p => [p.id, p.graph.plan]),
	W.pages.filter(p => p.graph && p.graph.draw).map(p => [p.id + ' (drawn)', p.graph.draw]));
const imgOf = n => [n.img, n.concept, ...(n.grid || []).filter(Boolean).map(s => s.includes('/') ? s : 'x16/' + s + '.png'),
	...(n.ingredients || []).map(([s]) => s.includes('/') ? s : 'progressao/assets/' + s + '.png')].filter(Boolean);
for(const [name, g] of graphs)
{
	const ids = new Set();
	for(const n of g.nodes)
	{
		if(ids.has(n.id))
			errors.push(`${name}: duplicate node id ${n.id}`);
		ids.add(n.id);
		for(const f of imgOf(n))
			if(!/^(data:|https?:)/.test(f) && !fs.existsSync(path.join(WIKI, BASE, f)))
				errors.push(`${name}: ${n.id} image missing: ${f}`);
		if(n.model && !MODELS[n.model])
			errors.push(`${name}: ${n.id} 3D model missing: ${n.model}`);
	}
	for(const e of g.edges)
		if(!ids.has(e.a) || !ids.has(e.b))
			errors.push(`${name}: edge ${e.a} > ${e.b} to a node that does not exist`);
}
// Pages: graphs taken from other pages, extra nodes, images, English
const pageIds = new Set(W.pages.map(p => p.id));
for(const p of W.pages)
{
	if(p.parent && !pageIds.has(p.parent))
		errors.push(`page ${p.id}: parent ${p.parent} does not exist`);
	if(p.graph && p.graph.from)
	{
		const src = W.pages.find(q => q.id === p.graph.from);
		const have = new Set(src && src.graph && src.graph.plan ? src.graph.plan.nodes.map(n => n.id) : []);
		(p.graph.ids || []).filter(id => !have.has(id)).forEach(id => errors.push(`page ${p.id}: node ${id} is not in ${p.graph.from}`));
	}
	// the page's lists: each box or node of its plan, each recipe group of its sheet
	const have = new Set(p.graph && p.graph.plan ? p.graph.plan.nodes.map(n => n.id) : []);
	for(const l of p.lists || [])
	{
		[].concat(l.kids || [], ...(l.rows || [])).filter(id => !have.has(id)).forEach(id => errors.push(`page ${p.id}: list with ${id}, not in its plan`));
		if(l.sheet && !((ctx.IN_SHEETS || {})[l.sheet[0]] || {recipes: []}).recipes[l.sheet[1]])
			errors.push(`page ${p.id}: no recipe group ${l.sheet.join(' ')}`);
	}
	if(!(EN.pages || {})[p.id] && !p.home)
		warnings.push(`page ${p.id}: no English text`);
	for(const im of [].concat(p.images || [], p.image || []))
		if(im && im.src && !fs.existsSync(path.join(WIKI, im.src)))
			errors.push(`page ${p.id}: image missing: ${im.src}`);
	if(p.graph && p.graph.plan)
	{
		const en = (EN.plan || {})[p.id] || {};
		[...p.graph.plan.nodes, ...(p.graph.draw ? p.graph.draw.nodes : [])].filter(n => !en[n.id] && !n.ent && !/_\d+$/.test(n.id)).forEach(n => warnings.push(`page ${p.id}: node ${n.id} has no English text`));
	}
}
Object.entries(ctx.IN_ENT || {}).filter(([, e]) => !(e.en || [])[0]).forEach(([id]) => warnings.push(`module ${id}: no English name`));
G.nodes.filter(n => !(EN.nodes || {})[n.id] && !n.ent).forEach(n => warnings.push(`map: node ${n.id} has no English text`));

// Machine sheets (fichas.js): every page and module exists, every text has both languages
Object.entries(ctx.IN_SHEETS || {}).forEach(([page, sheet]) => {
	if(!ctx.IN_WIKI.pages.some(p => p.id === page))
		errors.push(`sheet ${page}: no such page`);
	const ids = [...(sheet.ports || []).flatMap(p => p[1]), ...sheet.recipes.flatMap(([, ...rows]) => rows.flatMap(([a, b]) => [...a, ...b].map(t => t[0])))];
	ids.filter(id => typeof id === 'string' && id !== 'energia' && !(ctx.IN_ENT || {})[id]).forEach(id => errors.push(`sheet ${page}: no module ${id}`));
	(function walk(x) {
		if(!x || typeof x !== 'object')
			return;
		if('pt' in x || 'en' in x)
		{
			if(!x.pt || !x.en)
				errors.push(`sheet ${page}: a text without both languages: ${x.pt || x.en}`);
			return;
		}
		Object.values(x).forEach(walk);
	})(sheet);
});

// The mod's fluids: each one should be on some graph (by its texture)
if(fs.existsSync(MOD))
{
	const lang = fs.readFileSync(path.join(MOD, 'lang/en_us.lang'), 'utf8');
	const shown = new Set();
	graphs.forEach(([, g]) => g.nodes.forEach(n => imgOf(n).forEach(f => shown.add(path.basename(f).replace(/_still\.png$/, '')))));
	for(const m of lang.matchAll(/^fluid\.immersiveatomic\.(\w+)=(.*)$/gm))
		if(!shown.has(m[1]))
			warnings.push(`mod fluid not on any wiki graph: ${m[2].trim()} (${m[1]})`);
}

// --snapshot: what each graph shows, both languages (the same lookups as wiki.js)
const at = args.indexOf('--snapshot');
if(at >= 0)
{
	const pick = n => ({name: n.name, kind: n.kind, img: n.img || null, model: n.model || null, status: n.status, step: n.step || null, recipe: n.recipe, info: n.info});
	const out = {};
	for(const [name, g] of graphs)
	{
		const enOf = name === 'map' ? EN.nodes || {} : (EN.plan || {})[name.replace(' (drawn)', '')] || {};
		// English as wiki.js tr() picks it: the node's own text, else its module's
		const en = n => {const e = enOf[n.id], m = n.en || [], f = i => e && e[i] != null && e[i] !== '' ? e[i] : m[i] ?? null;
			return {name: f(0) || null, recipe: f(1), info: f(2)};};
		out[name] = Object.fromEntries(g.nodes.map(n => [n.id, {pt: pick(n), en: en(n)}]));
	}
	fs.writeFileSync(path.resolve(args[at + 1]), JSON.stringify(out, null, 1));
	console.log('snapshot', args[at + 1]);
}

// --stamp: cache busting by content
if(args.includes('--stamp'))
{
	const stamped = html.replace(/(<(?:script src|link rel="stylesheet" href)=")([^"?]+)(?:\?v=[^"]*)?"/g, (m, pre, f) =>
		fs.existsSync(path.join(WIKI, f)) ? `${pre}${f}?v=${crypto.createHash('sha1').update(fs.readFileSync(path.join(WIKI, f))).digest('hex').slice(0, 8)}"` : m);
	if(stamped !== html)
	{
		fs.writeFileSync(path.join(WIKI, 'index.html'), stamped);
		console.log('index.html: versions updated');
	}
}

warnings.forEach(w => console.log('warning: ' + w));
errors.forEach(e => console.error('ERROR: ' + e));
console.log(`${graphs.length} graphs, ${graphs.reduce((s, [, g]) => s + g.nodes.length, 0)} nodes, ${W.pages.length} pages: ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
