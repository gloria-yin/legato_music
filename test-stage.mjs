import init from './lib/verovio-module.mjs'
import { VerovioToolkit } from './lib/verovio.mjs'
import {example} from './src/demo.js'
import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
const dom=new JSDOM('<main></main><dialog></dialog><aside></aside>',{url:'https://localhost/'})
for(const k of ['document','localStorage','XMLSerializer','DOMParser','window'])globalThis[k]=dom.window[k]
const v=new VerovioToolkit(await init())
const {parse,serial,all,$}=await import('./src/ui.js')
const source=example(0).replace('<note>', '<note id="alpha">')
v.setOptions({transpose:'2',svgViewBox:true,header:'none',footer:'none',breaks:'auto'})
assert(v.loadData(source))
let d=parse(v.getMEI());console.log(serial($('staffGrp',d)).slice(0,850),serial($('note',d)))
let n=$('note',d)
for(let i=1;i<=2;i++){let a=d.createElementNS(n.namespaceURI,'verse');a.setAttribute('n',String(i));a.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:id','lglabel'+i);let b=d.createElementNS(n.namespaceURI,'syl');b.textContent=i===1?'do':'mi';a.append(b);n.append(a)}
v.setOptions({transpose:''});assert(v.loadData(serial(d)))
const svg=parse(v.renderToSVG(1));console.log(serial($('.note',svg)).slice(-1200),serial($('.verse',svg)),serial($('note',parse(v.getMEI()))))
