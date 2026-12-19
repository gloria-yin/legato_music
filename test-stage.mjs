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

Object.assign(globalThis,{location:window.location,innerWidth:1280,innerHeight:800,cancelAnimationFrame(){}})
$('main').innerHTML='<div class="bar"><strong></strong></div><span id="end"></span>'
const {loadScore}=await import('./src/reader.js')
const {midiXml}=await import('./src/midi.js')
state.kit=v
function read(xml,part=-1,raw=null){
 state.current={xml,names:['one','two','three']}
 state.part=part
 state.midiTempo=raw
 loadScore(0)
 return {bpm:state.score.header.tempos.map(e=>e.bpm),times:state.bars.map(b=>b.time),duration:state.duration,tracks:state.tracks.map(t=>t.notes.map(n=>n.time))}
}
let checked=0
for(let i=0;i<8;i++){
 const xml=example(i),full=read(xml)
 assert(Math.abs(full.bpm[0]-books[i][4])<0.001)
 for(let j=0;j<all('part',parse(xml)).length;j++){
  let solo=read(xml,j)
  console.log(i,j,solo.bpm,solo.duration.toFixed(3),solo.times.length)
  assert.deepEqual(solo.bpm,full.bpm)
  assert.deepEqual(solo.times,full.times)
  assert(Math.abs(solo.duration-full.duration)<0.001)
  assert.deepEqual(solo.tracks[0],full.tracks[j])
  checked++
 }
}
console.log('PASS: 8 full scores,',checked,'parts')
const x=example(2),remove=x.replace(/<direction>.*?<\/direction>/g,'')
let change=remove.replace('</attributes>','</attributes><sound tempo="60"/>').replace('<measure number="3">','<measure number="3"><sound tempo="90"/>')
let full=read(change),solo=read(change,1)
assert.deepEqual(full.bpm,[60,90]);assert.deepEqual(solo.bpm,full.bpm);assert.deepEqual(full.times,solo.times)
assert.equal(full.times[2],8);assert.equal(full.times[3],8+4*60/90)
let late=remove.replace(/(<part id="[^"]+">[\s\S]*?<\/part>)([\s\S]*?<\/attributes>)/,'$1$2<sound tempo="82"/>')
assert.deepEqual(read(late).bpm,[82]);assert.deepEqual(read(late,0).bpm,[82])
let dotted=remove.replace('</attributes>','</attributes><direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>')
assert.deepEqual(read(dotted).bpm,[90])
assert.deepEqual(read(remove).bpm,[120])
let mid=remove.replace('</attributes>','</attributes><sound tempo="60"/><direction><direction-type><words>change</words></direction-type><offset sound="yes">4</offset><sound tempo="120"/></direction>')
assert.deepEqual(read(mid).times.slice(0,2),[0,3]);assert.deepEqual(read(mid,1).times.slice(0,2),[0,3])
const m=new Midi(),track=m.addTrack()
for(let i=0;i<12;i++)track.addNote({midi:60+i,ticks:i*m.header.ppq,durationTicks:m.header.ppq})
const data=[{q:0,bpm:90},{q:4,bpm:60},{q:8,bpm:120}]
let midi=read(midiXml(m),-1,data)
assert.deepEqual(midi.bpm,[90,60,120]);assert.deepEqual(midi.times,[0,8/3,8/3+4])
assert.deepEqual(new Midi(state.score.toArray()).header.tempos.map(e=>Math.round(e.bpm)),[90,60,120])
console.log('PASS: tempo changes, second part only, dotted note, default, within-bar, MIDI and export')
