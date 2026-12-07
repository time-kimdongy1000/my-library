import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const directory = fileURLToPath(new URL('../public/magazines/', import.meta.url))
export const hash = bytes => createHash('sha256').update(bytes).digest('hex')
export function validate(issue) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(issue.id ?? '') ||
      !/^[a-f0-9]{64}$/.test(issue.approvedSha256 ?? '') ||
      !/^\d{4}-\d{2}-\d{2}$/.test(issue.publishedAt ?? '') ||
      !Number.isInteger(issue.number) || issue.number < 1 ||
      !['title','description','series','language'].every(k => typeof issue[k] === 'string' && issue[k].trim()))
    throw Error('발행 정보 또는 승인 해시가 올바르지 않습니다.')
}
const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
async function shelf() {
  const issues = []
  for (const entry of await readdir(directory,{withFileTypes:true})) {
    if (!entry.isDirectory()) continue
    const base = path.join(directory,entry.name)
    const issue = JSON.parse(await readFile(path.join(base,'issue.json'),'utf8'))
    validate(issue)
    const pdf = await readFile(path.join(base,'article.pdf'))
    if (entry.name !== issue.id || hash(pdf) !== issue.approvedSha256) throw Error('발행 파일 불일치: '+entry.name)
    const cover = await readFile(path.join(base,'cover.png'))
    if (cover.readUInt32BE(0)!==0x89504e47) throw Error('표지 누락: '+entry.name)
    issues.push(issue)
  }
  issues.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||b.number-a.number)
  const cards=issues.map(i=>{
    const base='/magazines/'+i.id+'/'
    return '<article id="'+i.id+'"><a class="cover" href="'+base+'article.pdf" aria-label="'+escape(i.title)+' PDF 읽기"><img src="'+base+'cover.png" alt="'+escape(i.title)+' 표지"></a><div><p class="series">'+escape(i.series)+' · '+i.number+'호</p><h2>'+escape(i.title)+'</h2><p>'+escape(i.description)+'</p><p class="date"><time>'+escape(i.publishedAt)+'</time> · '+escape(i.language==='ko'?'한국어':i.language)+' PDF</p><a class="read" href="'+base+'article.pdf">이번 호 읽기 ↗</a></div></article>'
  }).join('')
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>잡지 서가 | Pages Remain</title><link rel="canonical" href="https://pagesremain.com/magazines/"><link rel="stylesheet" href="/magazines/shelf.css"><main><nav><a href="/ko">← 나의 서가</a></nav><h1>잡지 서가</h1>'+cards+'</main></html>'
}
export function magazineShelf() {
  return {name:'magazine-shelf',
    configureServer(server){server.middlewares.use(async(req,res,next)=>{
      if(!['/magazines','/magazines/','/magazines/index.html'].includes(req.url?.split('?')[0])) return next()
      try {const html=await shelf();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)} catch(error){next(error)}
    })},
    async generateBundle(){this.emitFile({type:'asset',fileName:'magazines/index.html',source:await shelf()})}
  }
}
