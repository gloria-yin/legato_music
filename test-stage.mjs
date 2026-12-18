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

const {addressNotes,engraveNames,bindNames,toggleName}=await import('./src/solfege.js')
const {safeSVG}=await import('./src/notation.js')
const check=(src,mode,selection,edit,transpose='',part=-1)=>{
 let doc=parse(src);addressNotes(doc,part)
 v.setOptions({transpose,pageWidth:1150,pageHeight:1850})
 assert(v.loadData(serial(doc)))
 let initial=all('note[pname]',parse(v.getMEI())).length
 engraveNames(v,mode,selection,!!edit)
 const svgs=[]
 for(let i=1;i<=v.getPageCount();i++){
   let svg=safeSVG(v.renderToSVG(i));bindNames(svg,edit);svgs.push(svg)
 }
 const labels=svgs.flatMap(svg=>all('.singName',svg))
 console.log(mode,initial,labels.length,labels.slice(0,5).map(n=>[n.id,n.textContent.trim()]))
 assert.equal(all('note[pname]',parse(v.getMEI())).length,initial)
 if(edit)assert.equal(edit.pairs.size,initial)
 return labels
}
const edit={keys:new Set(),pairs:new Map()}
let labels=check(source,'manual',new Set(),edit)
let key=labels[0].id.slice(5)
let count=document.createElement('div');count.id='nameCount';document.body.append(count)
document.elementFromPoint=()=>edit.pairs.get(key).note
toggleName(edit,{});assert(edit.keys.has(key));assert.equal(count.textContent,'1')
toggleName(edit,{});assert(!edit.keys.size)
toggleName(edit,{})
let selected=check(source,'manual',edit.keys,null,'2')
assert.equal(selected.length,1);assert.equal(selected[0].textContent.trim(),'♭si')
assert(check(source,'bass',new Set(),null).length>0)
let chord=`<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>F</sign><line>4</line></clef></attributes>`+['C','E','G'].map((p,i)=>'<note>'+(i?'<chord/>':'')+'<pitch><step>'+p+'</step><octave>3</octave></pitch><duration>4</duration><type>whole</type>'+(!i?'<lyric number="1"><text>Word</text></lyric>':'')+'</note>').join('')+'</measure></part></score-partwise>'
const chordLabels=check(chord,'bass',new Set(),null)
assert.equal(chordLabels.length,3)
assert.equal(new Set(chordLabels.map(l=>$('text',l).getAttribute('y'))).size,3)
assert(v.renderToSVG(1).includes('Word'))
assert.equal(check(chord,'manual',new Set(['lgp3n1']),null,'',3)[0].textContent.trim(),'mi')
console.log('PASS: stage solfege')

Object.assign(globalThis,{location:window.location,innerWidth:1024,innerHeight:720,cancelAnimationFrame(){}})
const {state}=await import('./src/state.js')
const {enterStage,stageSettings,stageAction}=await import('./src/performance.js')
const {stageDraw}=await import('./src/performance-layout.js')
let persisted
state.db={transaction(){let t={objectStore:()=>({put(record){persisted=structuredClone(record)}})};queueMicrotask(()=>t.oncomplete());return t}}
state.current={id:'test',title:'Example',kind:'MusicXML',names:['Piano'],xml:chord}
state.cfg.stage={mode:'sheet',awake:false,nums:false}
state.bars=[{id:'0'}];state.vm=await init();state.kit=new VerovioToolkit(state.vm)
$('main').innerHTML='<div class="reader"></div>'
$('dialog').showModal=function(){this.open=true}
$('dialog').close=function(){this.open=false}
enterStage()
stageSettings()
$('#nameMode').value='manual';$('#nameMode').onchange()
assert.equal($('[data-a=applyStage]').textContent,'开始标注')
stageAction('applyStage')
assert.equal(state.stage.edit.pairs.size,3)
const pick=key=>{document.elementFromPoint=()=>state.stage.edit.pairs.get(key).note;toggleName(state.stage.edit,{})}
pick('lgp0n1');await stageAction('saveNames')
assert.equal(persisted.solfege.mode,'manual');assert.equal(state.stage.o.mode,'sheet')
assert.equal($('#roll .singName').textContent.trim(),'mi')
stageSettings();assert.equal($('[data-a=applyStage]').textContent,'使用已保存的标注')
stageAction('editNames');pick('lgp0n1');pick('lgp0n2');await stageAction('cancelNames')
assert.deepEqual(persisted.solfege.keys,['lgp0n1'])
stageSettings();stageAction('editNames');pick('lgp0n2');await stageAction('saveNames')
assert.deepEqual(persisted.solfege.keys,['lgp0n1','lgp0n2'])
for(const mode of ['off','bass','manual']){
 stageSettings();$('#nameMode').value=mode;stageAction('applyStage')
 assert.equal(all('#roll .singName').length,{off:0,bass:3,manual:2}[mode])
}
assert.equal(state.current.xml,chord)
console.log('PASS: settings, edit, save, reload, cancel, switch modes')
state.stage.stopTimer();clearTimeout(state.toastId)
