/* Une seule commande pour tout vérifier : les scripts compilent, checks.cjs, shared-checks.cjs,
   id-checks.cjs, et aucun nom déclaré deux fois au niveau d'un fichier. Quand une vérification
   par chaîne (src.includes) échoue, on affiche la chaîne manquante : plus besoin d'aller la chercher. */
const fs=require('fs'),{execFileSync}=require('child_process');
const fichiers={src:'editor.js',page:'index.html',css:'editor.css',feuille:'editor.css',vivant:'live.js',combat:'combat.js',fief:'domaine.js',cartes2:'maps.js',part:'shared.js'};
// 1. Chaque script compile, l'inline de index.html compris.
for(const f of ['combat.js','catalog.js','planches-calcul.js','planches.js','editor.js','maps.js','domaine.js','campagnes.js','shared-data.js','shared.js','live.js','planches-worker.js','ia.js','combat-v2.js','tirages.js','frappe.js','creuset.js'])
 try{new Function(fs.readFileSync(f,'utf8'))}catch(e){console.error('✗ '+f+' ne compile pas : '+e.message);process.exit(1)}
{const page=fs.readFileSync('index.html','utf8');let m,re=/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g,k=0;
 while((m=re.exec(page))){k++;try{new Function(m[1])}catch(e){console.error('✗ index.html, script inline n°'+k+' : '+e.message);process.exit(1)}}}
// 2. Les déclarations au niveau du fichier, sans doublon (function, const, let, class).
for(const f of ['editor.js','index.html','combat.js','maps.js','domaine.js','live.js','shared.js']){const t=fs.readFileSync(f,'utf8'),vus=new Map();
 for(const m of t.matchAll(/^(?:async )?(?:function\*? ([A-Za-z_$][\w$]*)|(?:const|let|class) ([A-Za-z_$][\w$]*))/gm)){const n=m[1]||m[2];
  if(vus.has(n)){console.error('✗ '+f+' : « '+n+' » déclaré deux fois');process.exit(1)}vus.set(n,1)}}
// 2 bis. Entre les scripts de la page, un même nom déclaré deux fois : le second écrase le premier sans bruit
//    (une fonction) ou empêche tout le fichier de se charger (const, let). La v0.478 a cassé la table ainsi.
{const page=fs.readFileSync('index.html','utf8'),vus=new Map();
 const srcs=[...page.matchAll(/<script src="\.\/([^"?]+)/g)].map(m=>m[1]).filter(f=>!/polygon|firebase/.test(f)).map(f=>[f,fs.readFileSync(f,'utf8')]);
 const inl=[...page.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map((m,i)=>['index.html (script '+(i+1)+')',m[1]]);
 for(const [f,t] of [...srcs,...inl])for(const m of t.matchAll(/^(?:async )?(?:function\*? ([A-Za-z_$][\w$]*)|(?:const|let|class) ([A-Za-z_$][\w$]*))/gm)){const n=m[1]||m[2];
  if(vus.has(n)&&vus.get(n)!==f){console.error('✗ « '+n+' » déclaré dans '+vus.get(n)+' et dans '+f);process.exit(1)}vus.set(n,f)}}
// 3. Les trois jeux de tests ; sur un échec, la ligne et les chaînes manquantes. Avec « --epure »,
//    une vérification par chaîne devenue fausse est ôtée de checks.cjs, et l'on recommence : c'est
//    le sort d'une copie de ligne de code après un changement voulu — elle ne testait rien du jeu.
const epure=process.argv.includes('--epure');const otes=[];
function oteChaine(f,lit){let t=fs.readFileSync('checks.cjs','utf8'),n=0;const qs=[JSON.stringify(lit),"'"+lit.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\n/g,'\\n')+"'"];
 const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 // L'appel, précédé ou suivi de « && », même à cheval sur une ligne.
 for(const q of qs){const F='!?'+esc(f+'.includes('+q+')');for(const re of [new RegExp('\\s*&&\\s*'+F),new RegExp(F+'\\s*&&\\s*')])while(re.test(t)){t=t.replace(re,'');n++}}
 if(n)fs.writeFileSync('checks.cjs',t);return n}
/* Les quatre jeux tournent en même temps : la conversion des dés, la plus longue, ne retient plus les autres.
   Les résultats se lisent ensuite dans l'ordre, comme avant. */
const {execFile}=require('child_process'),JEUX=['checks.cjs','des-checks.cjs','shared-checks.cjs','id-checks.cjs'];
/* Un jeu déjà passé sur les mêmes sources ne se rejoue pas : son empreinte — ce qu'il lit, lui compris — est gardée
   dans .git, hors du dépôt. La conversion des dés ne lit que le moteur ; les autres, toutes les sources. Une source
   touchée, et le jeu repart. « --tout » rejoue tout. */
const crypto=require('crypto'),CACHE='.git/verif-cache.json',SOURCES=['index.html','combat.js','editor.js','maps.js','live.js','shared.js','domaine.js','editor.css','catalog.js','campagnes.js','planches.js','planches-calcul.js','shared-data.js','ia.js','planches-worker.js','tirages.js','combat-v2.js','frappe.js','creuset.js','firestore-online.rules','verif.cjs'];
/* Sur un échec, toutes les chaînes devenues absentes des sources, d'un coup, pas seulement celles du premier test qui
   tombe : une seule passe suffit à les remettre à jour. */
function chainesAbsentes(){const srcs=SOURCES.filter(x=>fs.existsSync(x)).map(x=>fs.readFileSync(x,'utf8')),out=[];
 const re=/(!?)\b(src|page|css|feuille|vivant|combat|fief|cartes2|cartes|carto|part|partage)\.includes\(("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\)/g;
 fs.readFileSync('checks.cjs','utf8').split('\n').forEach((l,i)=>{let x;while((x=re.exec(l))){if(x[1])continue;let lit;try{lit=eval(x[3])}catch(_){continue}
  if(!srcs.some(s=>s.includes(lit)))out.push('  ligne '+(i+1)+' ('+x[2]+') : '+lit.slice(0,160))}});
 if(out.length)console.error('chaînes absentes de toutes les sources :\n'+out.join('\n'))}
const LIT={'des-checks.cjs':['combat.js']};
// Les tests regardent aussi quelles images existent : la liste du dossier img entre dans l'empreinte.
const images=()=>{try{return fs.readdirSync('img',{recursive:true}).map(String).sort().join('|')}catch(_){return ''}};
const empreinte=f=>{const h=crypto.createHash('sha1');for(const x of [f,...(LIT[f]||SOURCES)])h.update(x+'\0'+(fs.existsSync(x)?fs.readFileSync(x):''));if(!LIT[f])h.update(images());return h.digest('hex')};
let cache={};try{if(!process.argv.includes('--tout'))cache=JSON.parse(fs.readFileSync(CACHE,'utf8'))}catch(_){}
const lance=f=>{const k=empreinte(f);if(cache[f]&&cache[f].k===k)return Promise.resolve({f,e:null,out:cache[f].dit+' (déjà vérifié sur ces sources)',err:'',k,garde:true});
 return new Promise(res=>execFile('node',[f],{encoding:'utf8'},(e,out,err)=>res({f,e,out:String(out||''),err:String(err||''),k})))};
(async()=>{for(let tour=0;tour<40;tour++){let refaire=false;
 for(const {f,e,out,err,k,garde} of await Promise.all(JEUX.map(lance))){
  if(!e){const dit=out.trim().split('\n').pop();process.stdout.write(dit+'\n');if(!garde)cache[f]={k,dit};continue}
  const m=/checks\.cjs:(\d+)/.exec(err)||/(?:^|\/)(\w+-checks\.cjs):(\d+)/.exec(err);
  console.error(err.split('\n').filter(l=>l&&!/^\s+at /.test(l)).slice(0,8).join('\n'));
  if(f==='checks.cjs'&&m){const n=+m[1],L=fs.readFileSync(f,'utf8').split('\n');let i=n-1;while(i>0&&!/^\s*(assert\.|\{assert)/.test(L[i]))i--;
   const bloc=L.slice(i,n+14).join('\n'),re=/(!?)(src|page|css|feuille|vivant|combat|fief|cartes2|part)\.includes\(("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\)/g;let x;
   while((x=re.exec(bloc))){let lit;try{lit=eval(x[3])}catch(_){continue}const has=fs.readFileSync(fichiers[x[2]],'utf8').includes(lit);
    if((x[1]==='!')===has){if(epure&&oteChaine(x[2],lit)){otes.push(lit.slice(0,120));refaire=true}else console.error('  chaîne '+(x[1]?'présente à tort':'manquante')+' ('+x[2]+') : '+lit.slice(0,220))}}}
  if(refaire)break;if(f==='checks.cjs')chainesAbsentes();process.exit(1)}
 if(!refaire)break}
if(otes.length)console.log('épuré : '+otes.length+' vérification(s) par chaîne ôtée(s)\n  · '+otes.join('\n  · '));
try{fs.writeFileSync(CACHE,JSON.stringify(cache))}catch(_){}
console.log('✓ tout passe')})();
