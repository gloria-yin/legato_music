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

const rests=parse(change)
for(let m of all('measure',all('part',rests)[1]).slice(0,5)){
 all('note',m).forEach(n=>n.remove())
 m.append(document.importNode(parse('<note><rest measure="yes"/><duration>8</duration><type>whole</type></note>').documentElement,true))
}
const xml=serial(rests),normal=read(xml),compressed=read(xml,1)
console.log('compressed',compressed.times.slice(0,7),normal.times.slice(0,7))
assert.deepEqual(compressed.times,normal.times)
assert.deepEqual(compressed.tracks[0],normal.tracks[1])
console.log('PASS: multi-rest through tempo change')
const repeat=parse(change)
for(const part of all('part',repeat)){
 let ms=all('measure',part)
 ms[0].prepend(parse('<barline location="left"><repeat direction="forward"/></barline>').documentElement)
 ms[3].append(parse('<barline location="right"><repeat direction="backward"/></barline>').documentElement)
}
const repeated=read(serial(repeat))
assert.deepEqual(repeated.times,read(serial(repeat),1).times)
console.log('repeat',repeated.bpm,repeated.times.length)
assert.deepEqual(repeated.bpm,[60,90,60,90])
assert(state.bars.every(b=>b.page>0))
assert(Math.abs(repeated.times[6]-repeated.times[4]-8)<.0001)
assert.equal(state.bars[0].id,state.bars[4].id)
const {start,stop}=await import('./src/playback.js')
$('main').innerHTML+='<footer><button data-a="play"></button></footer><span id="dynamics"></span>'
const scheduled=[]
let frame
globalThis.requestAnimationFrame=fn=>{frame=fn;return 1}
globalThis.fetch=async()=>{throw Error('use fallback tone')}
const audioNode=()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){}},frequency:{},Q:{},connect(x){return x},disconnect(){},start(t){scheduled.push(t)},stop(){}})
const ctx={sampleRate:44100,createGain:audioNode,createOscillator:audioNode,createBiquadFilter:audioNode,currentTime:0}
read(mid);read(mid,1);state.ctx=ctx;state.cfg.follow=false
for(const source of ['score','piano']){
 for(const rate of [0.5,1,1.5]){
 state.current.audioSource=source;state.rate=rate;state.position=0;ctx.currentTime=0;scheduled.length=0
 await start()
 for(let i=0;i<500 && ctx.currentTime<5/rate;i++){ctx.currentTime+=.04;frame()}
 console.log(source,rate,scheduled.slice(0,4))
 assert(scheduled.length>=3)
 assert(Math.abs((scheduled[2]-scheduled[0])*rate-3)<.001)
 stop()
 }}
state.rate=1;state.position=0;state.metro=true;ctx.currentTime=0;await start()
assert.deepEqual(state.events.filter(e=>e.beat).slice(0,5).map(e=>e.time),[0,1,2,2.5,3])
stop()
console.log('PASS: both sound sources, 0.5x 1x 1.5x and metronome')
