// Copies the game into dist/ without its tools, ready for any static web host.
//   node tools/build-site.mjs [output folder]
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),game=path.join(root,'game'),out=path.resolve(process.argv[2]||path.join(root,'dist'))
if(out===root||(game+path.sep).startsWith(out+path.sep)||(out+path.sep).startsWith(game+path.sep))throw Error('Give an output folder outside the game folder')
fs.rmSync(out,{recursive:true,force:true})
fs.cpSync(game,out,{recursive:true,filter:f=>path.relative(game,f).split(path.sep)[0]!=='tools'})
const page=path.join(out,'index.html'),was=fs.readFileSync(page,'utf8'),head='</title>'
if(was.split(head).length!==2)throw Error('index.html has no single title')
const about='A 3D golf game in the browser for one player, or two players taking turns on one device. 18-hole courses, match play, driving range, putting drills and 36 mini golf holes to play from above or in 3D.'
fs.writeFileSync(page,was.replace(head,head+`<meta name="description" content="${about}"><meta property="og:title" content="Total Golf"><meta property="og:description" content="${about}">`))
fs.writeFileSync(path.join(out,'.nojekyll'),'')
const files=fs.readdirSync(out,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
const size=files.reduce((n,e)=>n+fs.statSync(path.join(e.parentPath,e.name)).size,0)
console.log(`${files.length} files, ${(size/1048576).toFixed(1)} MB in ${out}`)
