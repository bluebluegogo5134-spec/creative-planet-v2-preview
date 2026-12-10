// Materialize the reviewed test release into this build, never fetch it from a visitor's browser.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const pin = '3acf5384f329d52062253dd93d29130b0567e82d'
// A formal-only edit also changes all site asset URLs, so installed copies can refresh safely.
const release = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).update(readFileSync(new URL('../assets/formal-home-lettering.webp',import.meta.url))).digest('hex').slice(0, 12)
const base = '/creative-planet-v2-preview/'
const oldBase = '/creative-planet-custom-test/'
const root = fileURLToPath(new URL('../', import.meta.url))
const tmp = mkdtempSync(join(tmpdir(), 'planet-approved-'))
const git = (cwd, ...args) => execFileSync('git', args, {cwd, maxBuffer:32*1024*1024})
try {
  const local = process.env.PLANET_TEST_CHECKOUT
  const repo = local ? resolve(local) : tmp
  if (!local) {
    git(repo, 'init', '-q')
    git(repo, 'fetch', '-q', '--depth=1', 'https://github.com/bluebluegogo5134-spec/creative-planet-custom-test.git', pin)
  }
  if (git(repo, 'rev-parse', `${pin}^{commit}`).toString().trim() !== pin) throw Error('Unexpected test release revision')
  const source = join(tmp, 'tree')
  mkdirSync(source)
  execFileSync('tar', ['-xf', '-', '-C', source], {input:git(repo, 'archive', pin)})
  const staging = join(root,'public','phase2-release')
  rmSync(staging, {recursive:true,force:true})
  const dest = join(staging,release)
  mkdirSync(dest,{recursive:true})
  const html = readFileSync(join(source,'index.html'),'utf8')
  const cleanPath = p => p.replace(oldBase,'').replace(/^\.\//,'').split('?')[0]
  const styles = [...html.matchAll(/<link rel="stylesheet"(?: crossorigin)? href="([^"]+)"/g)].map(m=>cleanPath(m[1]))
  const entries = [...html.matchAll(/<script type="module"(?: crossorigin)? src="([^"]+)"/g)].map(m=>cleanPath(m[1]))
  const entry = entries.find(p=>/assets\/index-phase2-[a-f0-9]+\.js$/.test(p))
  const hero = entries.find(p=>p.includes('hero-presentation'))
  if (!entry || !hero || styles.length !== 8) throw Error('Unexpected reviewed entry layout')
  const releaseBase = `${base}phase2-release/${release}/`
  const copy = (path) => {
    mkdirSync(dirname(join(dest,path)),{recursive:true})
    cpSync(join(source,path),join(dest,path),{recursive:true})
  }
  const write = (path,data) => {
    mkdirSync(dirname(join(dest,path)),{recursive:true})
    writeFileSync(join(dest,path),data)
  }
  const runtime = readFileSync(join(source,entry),'utf8')
  const voyage = runtime.match(/\.\/voyage-logbook-phase2-[a-f0-9]+\.js/)?.[0]?.slice(2)
  if (!voyage || runtime.split('creativePlanetCustomizationPreview').length!==2) throw Error('Unexpected formalization anchors')
  write(entry,runtime.replaceAll(oldBase,releaseBase).replace('creativePlanetCustomizationPreview','creativePlanetV2'))
  for (const path of [`assets/${voyage}`,hero,...styles]) {
    write(path,readFileSync(join(source,path),'utf8').replaceAll(oldBase,releaseBase))
  }
  for (const path of ['assets/activity','assets/hero-lettering','assets/nav','assets/review','assets/section-heroes','assets/feather-pen-original.png','assets/study-book-clean.png','assets/home-hero-warm-B-JWFyV4.webp','assets/watercolor-star-trail-D30Bo4z6.webp','phase2/assets/habits','phase2/assets/nav-home-observatory.webp','phase2/assets/nav-log-watercolor.webp','phase2/assets/plan-free-watercolor.webp','phase2/assets/settings-planet-watercolor.webp','phase2/assets/wenkai-light.woff2','phase2/assets/wenkai-OFL.txt']) copy(path)
  for (const file of readdirSync(join(source,'phase2'))) if (/^(?!.*\.test\.)[\w-]+\.mjs$/.test(file)) copy(`phase2/${file}`)
  const shell = readFileSync(join(dest,'phase2/shell.mjs'),'utf8')
  const testNotice = 'test 版 · 数据独立，不影响正式版'
  if (shell.split(testNotice).length!==2) throw Error('Unexpected settings notice')
  write('phase2/shell.mjs',shell.replace(testNotice,'设置和创作记录只保存在当前设备。'))
  write('phase2/assets/formal-home-lettering.webp',readFileSync(join(root,'assets/formal-home-lettering.webp')))
  copy('phase2/assets/author-inscription.webp')
  const profile = readFileSync(join(dest,'phase2/profile.mjs'),'utf8')
  const oldInscription = "h('img',{src:SIGNATURE,width:960,height:242,alt:SIGNATURE_TEXT,loading:'lazy',decoding:'async'}));"
  // Crop the original hand-drawn strokes in place. Preserve the approved type size,
  // break at the comma, and align the leading edges of the two lines.
  const newInscription = `h('div',{className:'p2-formal-note-layout'},
        h('svg',{className:'p2-formal-home-note',viewBox:'0 0 2192 272',role:'img',
          'aria-label':'不管我们出于谋生的需要在当下做着什么样的工作，都不能放弃我们所爱之事和我们的理想。'},
          ...[
            [0,0,1085,126,0,0],[0,137,1100,126,1092,0],
            [0,270,1070,130,5,140],[0,403,590,115,1080,140],
            [921,78,26,26,1668,227,true]
          ].map(([sx,sy,width,height,x,y,punctuation])=>h('svg',{
            key:x+':'+y,x,y,width,height,viewBox:[sx,sy,width,height].join(' '),overflow:'hidden','aria-hidden':true
          },h('image',{
            href:punctuation?new URL('./assets/author-inscription.webp',import.meta.url).href:new URL('./assets/formal-home-lettering.webp',import.meta.url).href,
            width:punctuation?960:1100,height:punctuation?242:518
          })))),
        h('div',{className:'p2-formal-note-credit',role:'img','aria-label':'——止住风尘'},
          h('span',{className:'p2-formal-note-dash','aria-hidden':true}),
          h('svg',{viewBox:'458 148 316 94','aria-hidden':true},
            h('image',{href:new URL('./assets/author-inscription.webp',import.meta.url).href,width:960,height:242})))));`
  if (profile.split(oldInscription).length!==2) throw Error('Unexpected home inscription')
  const note = profile.replace(oldInscription,newInscription)
    .replace(/^const SIGNATURE(?:_TEXT)? = .*;\n/gm,'')
  write('phase2/profile.mjs',note)
  const profileCssPath = 'phase2/profile.css'
  write(profileCssPath,readFileSync(join(dest,profileCssPath),'utf8') + "\n.p2-formal-note-layout { display:grid; gap:.4rem; width:min(100%,21.375rem); margin-top:.3rem; }\n.p2-formal-home-note { display:block; width:100%; height:auto; mix-blend-mode:multiply; }\n.p2-formal-note-credit { justify-self:end; display:flex; gap:.3rem; align-items:center; margin-inline-end:.1rem; }\n.p2-formal-note-credit svg { display:block; width:4.5rem; height:auto; overflow:hidden; }\n.p2-formal-note-dash { width:1.1rem; height:1px; background:#837364; opacity:.75; }\n")
  // Reduce only the homepage image visually, not the tap target or the other four icons.
  write('home-nav.css','.nav-item .nav-home-icon.phase2-nav-icon { width: 33px; height: 33px; margin: 2.5px 0; }\n')
  const rel = p => JSON.stringify(`./${p}`)
  write('start.mjs',`
const load = path => new Promise((resolve,reject) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL(path,import.meta.url).href;
  link.onload = resolve;
  link.onerror = () => reject(new Error('Stylesheet not available'));
  document.head.append(link);
});
export async function start() {
  await Promise.all([${[...styles,'home-nav.css'].map(rel).join(',')}].map(load));
  await import(${rel(hero)});
  await import(${rel(entry)});
}
`)
  writeFileSync(join(staging,'release.json'),JSON.stringify({release}))
  console.log(`Staged reviewed release ${pin} for ${base}`)
} finally {
  rmSync(tmp,{recursive:true,force:true})
}
