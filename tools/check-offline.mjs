// Simulate a subdirectory deployment, no network, an interrupted release, and retry.
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {createHash,webcrypto} from 'node:crypto'
const project=fileURLToPath(new URL('../',import.meta.url))
const base=existsSync(resolve(project,'dist/index.html'))?resolve(project,'dist'):project
const read=name=>readFileSync(resolve(base,name))
const scope='https://example.org/legato_music/'
const cache=new Map()
const caches={keys:async()=>[],open:async()=>({
 keys:async()=>[...cache.keys()].map(url=>({url})),
 put:async(k,r)=>cache.set(k,r),
 match:async k=>cache.get(k)?.clone(),
 delete:async k=>cache.delete(k.url)
})}
const source=read('sw.js').toString()
let online=true,broken=false,requests=0
function worker(script,active=false){
 const handlers={}
 const self={registration:{scope,active},clients:{claim:async()=>{},matchAll:async()=>[]},
 skipWaiting:async()=>{}, addEventListener:(name,handler)=>handlers[name]=handler}
 const fetch=async url=>{
   requests++
   assert(online,'offline request')
   assert(url.startsWith(scope))
   const path=url.slice(scope.length).split('?')[0]
   return new Response(broken&&path==='app.js'?'truncated':read(path))
 }
 vm.runInNewContext(script,{URL,self,Response,caches,crypto:webcrypto,fetch,setTimeout:fn=>fn()})
 return (name,path='')=>new Promise((done,fail)=>{
   handlers[name]({request:new Request(scope+path),waitUntil:done,respondWith:done})
 })
}
const old=worker(source)
await old('install')
await old('activate')
const count=cache.size
assert(count>150)
online=false
for(const url of cache.keys()){
 const file=url.slice(scope.length).split('?')[0]
 const response=await old('fetch',file)
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file))
}
assert.equal(await(await old('fetch','')).text(),read('index.html').toString())
online=true
const hash=createHash('sha256').update(read('app.js')).digest('hex')
const update=worker(source.replace(hash,'0'.repeat(64)),true)
await assert.rejects(update('install'))
assert.equal((await old('fetch','app.js')).status,200)
requests=0
await worker(source,true)('install')
assert.equal(requests,0)
console.log(count+' offline assets verified. Invalid update rejected. Cache reuse passed.')
