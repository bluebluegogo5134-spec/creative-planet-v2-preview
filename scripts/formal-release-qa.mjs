/**
 * Formal release gate with isolated, fabricated IndexedDB records. Does not touch any browser or repository.
 * Run: NODE_PATH=/path/to/node_modules FORMAL_QA_ENTRY=/path/to/assets/index-phase2-....js \
 *      node --test scripts/formal-release-qa.mjs
 * The entry must be the formal candidate's actual JS (or its same-revision `--test-api` artifact).
 * FORMAL_QA_BOOTSTRAP may point to the bundled formal preflight (export prepareFormalPhase2, bootstrapDatabase or default).
 * By default, the actual formal preflight is compiled and tested before mounting the audited runtime.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp,readFile,readdir,cp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const require=createRequire(import.meta.url)
require('fake-indexeddb/auto')
const Dexie=require('dexie').default
const fakeStorage=new Map()
globalThis.localStorage={
  getItem:key=>fakeStorage.get(key)??null,
  setItem:(key,value)=>fakeStorage.set(key,String(value)),
  removeItem:key=>fakeStorage.delete(key),
}
globalThis.document={createElement:()=>({relList:{supports:()=>true}})}
const FORMAL_DB='creativePlanetV2'
const TEST_DB='creativePlanetCustomizationPreview'
const LEGACY_KEY='creativePlanetSingleScreenV2'
const schema={
  projects:'id, status, updatedAt',
  sessions:'id, projectId, type, dateKey, weekStart, endedAt',
  weekPlans:'id, weekStart, dayIndex',
  weekReviews:'weekStart, updatedAt',
  appState:'key',
}
const tables=Object.keys(schema)
const createOldDB=name=>{
  const db=new Dexie(name)
  db.version(1).stores(schema)
  return db
}
const dayKey=timestamp=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(timestamp)
const shift=(key,amount)=>{
  const day=new Date(key+'T00:00:00Z')
  day.setUTCDate(day.getUTCDate()+amount)
  return day.toISOString().slice(0,10)
}
const today=dayKey(Date.now())
const week=shift(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7))
const previous=shift(week,-7)
const next=shift(week,7)
const stamp=key=>Date.parse(key+'T12:00:00+08:00')
const clone=value=>JSON.parse(JSON.stringify(value))
const uuid='formal-synthetic-project'
const project={id:uuid,name:'正式旧项目 仅测试',description:'故意不使用默认项目或 test 数据。',stage:'原阶段',nextAction:'接着写下一段',status:'active',createdAt:10,updatedAt:200}
const timer={status:'paused',timerId:'formal-synthetic-active-timer',projectId:uuid,type:'写作',goal:'未结算的计时',startedAt:stamp(today)-60000,pausedDurationMs:0,pausedAt:stamp(today)-2000}
const session=(id,type,dateKey,minutes)=>({
  id,projectId:type==='健身'?null:uuid,type,goal:'旧记录',done:id,nextAction:'原下一步',mood:'',
  startedAt:stamp(dateKey)-minutes*60000,endedAt:stamp(dateKey),durationMinutes:minutes,dateKey,
  weekStart:previous,source:'manual',createdAt:stamp(dateKey),updatedAt:stamp(dateKey)
})
const month=previous.slice(0,7)
const period={key:'month:'+month,kind:'month',periodStart:month+'-01',periodEnd:month+'-28',done:'旧的月复盘必须保留',nextGoal:'旧下月目标',createdAt:17,updatedAt:30}
const oldBackup={
  app:'creative-planet',schemaVersion:2,exportedAt:new Date(0).toISOString(),
  projects:[project],
  sessions:[...['写作','调研','剪辑','复盘'].map((type,i)=>session('formal-history-'+i,type,shift(previous,i),210)),
    session('formal-old-gym','健身',shift(previous,2),0)],
  weekPlans:[
    {id:week+':1',weekStart:week,dayIndex:1,dayLabel:'周二',type:'健身',periods:['晚上'],
      start:'18:00',end:'19:00',countsAsPlannedNode:false,note:'正式旧计划保留',updatedAt:30},
    {id:previous+':2',weekStart:previous,dayIndex:2,dayLabel:'周三',type:'创作',periods:['上午'],
      start:'09:00',end:'11:00',countsAsPlannedNode:true,note:'历史计划保留',updatedAt:31}
  ],
  weekReviews:[{weekStart:previous,done:'已保存的上周复盘',nextWeekGoal:'原下周目标',createdAt:20,updatedAt:35}],
  appState:[
    {key:'schemaVersion',value:2},{key:'legacyImported',value:false},
    {key:'currentProjectId',value:uuid},{key:'activeTimer',value:timer},
    {key:'periodReviews',value:{[period.key]:period}},{key:'initializedAt',value:12}
  ]
}

async function importCandidate(entry) {
  const candidateRoot=dirname(dirname(entry))
  const temporary=await mkdtemp(join(tmpdir(),'creative-formal-qa-'))
  const stagedAssets=join(temporary,'assets')
  await cp(join(candidateRoot,'assets'),stagedAssets,{recursive:true})
  await cp(join(candidateRoot,'phase2'),join(temporary,'phase2'),{recursive:true})
  let source=await readFile(entry,'utf8')
  if (!/export\s*\{P as db,L as store/.test(source)) {
    const mount='(0,v.createRoot)(document.getElementById(`root`)).render((0,R.jsx)(_.StrictMode,{children:(0,R.jsx)(wt,{})}));'
    assert.equal(source.split(mount).length,2,'candidate React mount seam not found; supply matching test-API artifact')
    source=source.replace(mount,'export {P as db,L as store,Ie as createBackup,Le as restoreBackup,fe as summarizeWeek,ct as normalizePlan};')
  }
  const stagedEntry=join(stagedAssets,'qa-runtime.mjs')
  await writeFile(stagedEntry,source)
  const runtime=await import(pathToFileURL(stagedEntry))
  const habits=await import(pathToFileURL(join(candidateRoot,'phase2','habits.mjs')))
  return {...runtime,habits,cleanup:()=>rm(temporary,{recursive:true,force:true})}
}

test('formal candidate can load old same-name database, preserve the past, and round-trip new local settings', async (t)=>{
  const staged=resolve('dist/phase2-release')
  const {release}=JSON.parse(await readFile(join(staged,'release.json'),'utf8'))
  const files=await readdir(join(staged,release,'assets'))
  const entry=process.env.FORMAL_QA_ENTRY ? resolve(process.env.FORMAL_QA_ENTRY) : join(staged,release,'assets',files.find(name=>/^index-phase2-[a-f0-9]+[.]js$/.test(name)))
  assert.ok(entry,'Set FORMAL_QA_ENTRY to the hashed candidate entry referenced by formal index.html.')
  const {db,store,createBackup,restoreBackup,summarizeWeek,normalizePlan,habits,cleanup}=await importCandidate(entry)
  t.after(async()=>{db.close();await cleanup()})
  await t.test('release targets original formal DB, not sibling test DB',()=>{
    assert.equal(db.name,FORMAL_DB,'Wrong IndexedDB name means existing formal users would see different data.')
    assert.equal(db.verno,1,'Same layout is otherwise v1-compatible; review an intentional schema bump separately.')
    const storageLayout=database=>Object.fromEntries(database.tables.map(table=>[table.name,{
      primary:table.schema.primKey.keyPath,indexes:Object.keys(table.schema.idxByName).sort()
    }]))
    const expected=createOldDB(FORMAL_DB)
    assert.deepEqual(storageLayout(db),storageLayout(expected))
  })
  // Seed via the old runtime shape on the candidate DB name so the independent data assertions
  // still run against an unpromoted test entry; only a FORMAL_DB candidate can pass the release gate.
  const old=createOldDB(db.name)
  const sibling=createOldDB(db.name===FORMAL_DB?TEST_DB:FORMAL_DB)
  t.after(()=>{old.close();sibling.close()})
  await old.transaction('rw',old.tables,async()=>{
    for (const table of tables) await old.table(table).bulkPut(clone(oldBackup[table]))
  })
  await sibling.appState.put({key:'isolated-sibling',value:'keep-this-database-separate'})
  old.close()
  await t.test('native startup preserves old active timer, project, review, and gym data',async()=>{
    await store.getState().init()
    const state=store.getState()
    assert.equal(state.error,null)
    assert.equal(state.currentProjectId,uuid)
    assert.equal(state.projects.some(row=>row.id===uuid),true)
    assert.equal(state.sessions.length,oldBackup.sessions.length)
    assert.equal(state.activeTimer.status,'paused')
    assert.equal(state.activeTimer.timerId,timer.timerId)
    assert.equal(state.activeTimer.projectId,uuid)
    assert.deepEqual((await db.weekReviews.get(previous)),oldBackup.weekReviews[0])
    assert.deepEqual((await db.appState.get('periodReviews')).value,{[period.key]:period})
    const summary=summarizeWeek(state.sessions,previous,state.goals)
    assert.equal(summary.creativeMinutes,840)
    assert.equal(summary.nodeCount,4)
    assert.equal(summary.gymCount,1)
    assert.equal(summary.passed,true)
    assert.equal(await db.appState.get('isolated-sibling'),undefined)
  })
  await t.test('existing JSON backup restores and new multi-habit, plan, goals, and history round-trip',async()=>{
    await restoreBackup(clone(oldBackup))
    assert.equal((await db.weekReviews.get(previous)).done,oldBackup.weekReviews[0].done)
    assert.equal((await db.weekPlans.get(week+':1')).note,'正式旧计划保留')
    const repo=habits.makeHabitsRepository(db)
    assert.deepEqual((await repo.get()).items.map(x=>x.name),['健身'])
    const original=(await repo.get()).items[0]
    const read={id:'habit:qa-read',name:'阅读',icon:'read',count:2,active:true}
    await repo.change(data=>habits.configureHabits(data,{enabled:true,items:[{...original,name:'散步',icon:'walk'},read]},
      {weekStart:week,nextWeek:next}))
    await repo.change(data=>habits.addHabitCheckIn(data,original.id,today,1234,'checkin:qa-walk'))
    await repo.change(data=>habits.addHabitCheckIn(data,read.id,today,1235,'checkin:qa-read'))
    await store.getState().saveGoal({effectiveWeek:next,minutes:900,nodes:5,days:4,minutesEnabled:true,nodesEnabled:true,daysEnabled:true})
    assert.equal(store.getState().error,null)
    const plan=normalizePlan(await db.weekPlans.toArray(),week)
    plan[1].habitIds=[original.id,read.id]
    await store.getState().saveWeekPlan(plan)
    assert.equal(store.getState().error,null)
    const backup=clone(await createBackup())
    await assert.rejects(restoreBackup({...backup,sessions:[{}]}))
    assert.ok(await db.sessions.get('formal-old-gym'),'malformed import must not clear existing data')
    await restoreBackup(backup)
    assert.deepEqual((await db.weekPlans.get(week+':1')).habitIds,[original.id,read.id])
    assert.equal((await db.weekPlans.get(week+':1')).note,'正式旧计划保留')
    const config=await repo.get()
    assert.deepEqual(config.checkins.map(x=>x.name),['散步','阅读'])
    assert.equal(habits.countHabit(config,original.id,previous,shift(previous,6),await db.sessions.toArray()),1)
    assert.equal(habits.countHabit(config,original.id,week,shift(week,6),await db.sessions.toArray()),1)
    assert.equal(habits.habitTargetsForWeek(config,previous).items[0].name,'健身')
    assert.equal(habits.habitViewForWeek(config,week,week).items[0].name,'散步')
    const historic=summarizeWeek(await db.sessions.toArray(),previous,store.getState().goals)
    assert.equal(historic.passed,true)
    assert.equal((await db.weekReviews.get(previous)).nextWeekGoal,'原下周目标')
    assert.deepEqual((await sibling.appState.get('isolated-sibling')).value,'keep-this-database-separate')
  })
  await t.test('legacy browser with only old localStorage still imports its project and review',async(t)=>{
    await db.transaction('rw',db.tables,async()=>{
      for (const table of db.tables) await table.clear()
    })
    fakeStorage.set(LEGACY_KEY,JSON.stringify({
      projects:[{id:'formal-v1-only',name:'早期本地项目',next:'原待办',stage:'旧阶段'}],
      currentProject:'formal-v1-only',
      logs:[{projectId:'formal-v1-only',type:'写作',date:today,minutes:65,done:'仍要有原记录'}],
      review:{done:'从旧本地版迁移',goal:'继续做手账'}
    }))
    let bootstrapPath=process.env.FORMAL_QA_BOOTSTRAP
    if(!bootstrapPath) {
      const bootstrapDir=await mkdtemp(join(tmpdir(),'creative-formal-bootstrap-'))
      t.after(()=>rm(bootstrapDir,{recursive:true,force:true}))
      bootstrapPath=join(bootstrapDir,'preflight.mjs')
      const viteRequire=createRequire(require.resolve('vite/package.json'))
      const {rolldown}=await import(pathToFileURL(viteRequire.resolve('rolldown')))
      const compiled=await rolldown({input:resolve('src/data/prepare-phase2.ts'),platform:'node'})
      try {await compiled.write({file:bootstrapPath,format:'esm'})} finally {await compiled.close()}
    }
    const preflight=await import(pathToFileURL(resolve(bootstrapPath)))
    const bootstrap=preflight.prepareFormalPhase2??preflight.bootstrapDatabase??preflight.default
    assert.equal(typeof bootstrap,'function','missing formal preflight export')
    await bootstrap(Date.now())
    store.setState({ready:false,busy:false})
    await store.getState().init()
    assert.equal(store.getState().error,null)
    assert.equal(store.getState().currentProjectId,'formal-v1-only','Retain the original formal V1 importer before promoting.')
    assert.equal((await db.weekReviews.get(week)).done,'从旧本地版迁移')
    assert.equal((await db.sessions.toArray()).find(row=>row.projectId==='formal-v1-only').durationMinutes,65)
  })
})
