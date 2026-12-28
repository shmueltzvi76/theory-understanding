import fs from 'fs';import * as st from '/home/claude/app/js/speechtext.js';
const X=JSON.parse(fs.readFileSync('texts.json')),o={};for(const k of ['main','deep'])for(const t in X[k])o[t]=st.cyrb53(t);fs.writeFileSync('hash4.json',JSON.stringify(o));console.log(Object.keys(o).length,new Set(Object.values(o)).size)
