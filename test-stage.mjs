import init from './lib/verovio-module.mjs'
import { VerovioToolkit } from './lib/verovio.mjs'
import {example} from './src/demo.js'
import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
const dom=new JSDOM('<main></main><dialog></dialog><aside></aside>',{url:'https://localhost/'})
for(const k of ['document','localStorage','XMLSerializer','DOMParser','window'])globalThis[k]=dom.window[k]
const v=new VerovioToolkit(await init())
const {parse,serial,all,$}=await import('./src/ui.js')

import {Midi} from './lib/vendor.js'
const {state}=await import('./src/state.js')
const {subset}=await import('./src/notation.js')
const {books}=await import('./src/demo.js')
function run(xml,part){
 state.current={xml}
 assert(v.loadData(subset(part)))
 let m=new Midi(Buffer.from(v.renderToMIDI(),'base64')),t=v.renderToTimemap({includeMeasures:true})
 return {m,t}
}

for(let i=0;i<8;i++){
 let xml=example(i)
 for(let j=-1;j<all('part',parse(xml)).length;j++){
 let {m,t}=run(xml,j)
 console.log(i,j,books[i][4],m.header.tempos.slice(0,3).map(e=>e.bpm.toFixed(1)),m.duration.toFixed(2),t.at(-1).tstamp,t.at(-1).qstamp,m.tracks.map(t=>t.notes.length),t.filter(t=>t.measureOn).length)
 }}
for(let mark of ['','<sound tempo="72"/>','<direction><direction-type><metronome><beat-unit>eighth</beat-unit><beat-unit-dot/><per-minute>90</per-minute></metronome></direction-type></direction>']){
 let {m,t}=run(example(0).replace(/<direction>.*?<\/direction>/g,mark),-1)
 console.log('tempo',JSON.stringify(m.header.tempos.slice(0,2)),JSON.stringify(t.slice(0,2)),JSON.stringify(t.at(-1)))
}
