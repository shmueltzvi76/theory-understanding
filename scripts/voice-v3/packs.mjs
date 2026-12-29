// voice/v5/yaelnew/packs.json: which clip belongs to which licence bank and content layer, with its size.
// {banks, topics, groups:[[questions, explanation, deep-dive, screens (bank masks), topic mask, "hash.size36 hash.size36 ..."]]}
import fs from 'fs';import * as st from '/home/claude/app/js/speechtext.js';
const A='/home/claude/app/',V5=A+'voice/v5/yaelnew/',V4=A+'voice/v4/yael/',X=JSON.parse(fs.readFileSync('texts2.json')),Q=JSON.parse(fs.readFileSync(A+'data/questions.json'));
const banks=['B','A','C1','C','D','1','A3'],topics=['law','signs','safety','vehicle','ebike'],Y=JSON.parse(fs.readFileSync('topics.json')),M={};
const early=new Set(topics.flatMap(t=>Y[t].e)),all=(1<<topics.length)-1;
const add=(t,l,b)=>{const h=st.cyrb53(t);(M[h]||=[0,0,0,0,0])[l]|=1<<b},top=(t,k)=>{const h=st.cyrb53(t);if(M[h])M[h][4]|=1<<k};
const qTexts=q=>[`${q.q}. ${q.a.map((a,j)=>`אפשרות ${'אבגד'[j]}: ${a}`).join('. ')}.`,q.q,...q.a.flatMap(a=>'אבגד'.split('').map(L=>`אפשרות ${L}. ${a}`))].flatMap(st.speechChunks).flatMap(st.voiceParts);
banks.forEach((b,i)=>{for(const q of Q.filter(q=>q.L.includes(b)))for(const t of qTexts(q))add(t,0,i);
 for(const k of ['main','deep'])for(const t of X[k][b]||[])add(t,early.has(t)||t==='לא נענתה. התשובה הנכונה'?1:2,i);for(const t of X.screens[b]||[])add(t,3,i)});
for(const q of Q)for(const t of qTexts(q))top(t,topics.indexOf(q.t));topics.forEach((k,i)=>{for(const t of [...Y[k].e,...Y[k].d])top(t,i)});
let noT=0;for(const m of Object.values(M))if((m[0]||m[1]||m[2])&&!m[4]){m[4]=all;noT++}
const f={};for(const x of JSON.parse(fs.readFileSync(V4+'index.json')))f[x.split('-')[0]]=V4+x+'.opus';for(const x of JSON.parse(fs.readFileSync(V5+'index.json')))f[x.split('-')[0]]=V5+x+'.opus';
const G={};let miss=0,n=0,tot={};
for(const[h,m]of Object.entries(M)){if(!f[h]){miss++;continue}const z=fs.statSync(f[h]).size;(G[m.join()]||=[]).push(h+'.'+z.toString(36));n++;m.slice(0,4).forEach((k,l)=>banks.forEach((b,i)=>{if(k>>i&1)tot[b+l]=(tot[b+l]||0)+z}))}
fs.writeFileSync(V5+'packs.json',JSON.stringify({banks,topics,groups:Object.entries(G).map(([k,v])=>[...k.split(',').map(Number),v.join(' ')])}));
console.log('clips',n,'missing',miss,'of index unused',Object.keys(f).filter(h=>!M[h]).length,'no topic',noT,'groups',Object.keys(G).length,'KB',fs.statSync(V5+'packs.json').size>>10);
for(const b of banks)console.log(b,[0,1,2,3].map(l=>Math.round((tot[b+l]||0)/1e5)/10));
