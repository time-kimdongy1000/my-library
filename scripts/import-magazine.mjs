import {mkdir,readFile,writeFile,mkdtemp,rename,rm,access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import {directory,validate,hash} from './magazine-shelf.mjs'

const [metaFile,pdfFile]=process.argv.slice(2)
if (!metaFile||!pdfFile) throw Error('node scripts/import-magazine.mjs 승인정보.json 승인본.pdf')
const issue=JSON.parse(await readFile(metaFile,'utf8'))
validate(issue)
const pdf=await readFile(pdfFile)
if (!pdf.subarray(0,5).equals(Buffer.from('%PDF-'))||hash(pdf)!==issue.approvedSha256) throw Error('승인본 해시 불일치')
const dest=path.join(directory,issue.id)
async function exists(p){try{await access(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
if (await exists(dest)){
 const stored=JSON.parse(await readFile(path.join(dest,'issue.json'),'utf8'))
 if (JSON.stringify(stored)!==JSON.stringify(issue)||hash(await readFile(path.join(dest,'article.pdf')))!==issue.approvedSha256) throw Error('같은 호 ID에 다른 판본이 있습니다.')
 await access(path.join(dest,'cover.png'))
 console.log('이미 등록된 승인본:',issue.id)
} else {
 await mkdir(directory,{recursive:true})
 const temp=await mkdtemp(path.join(path.dirname(directory.replace(/[\\/]$/,'')),'.import-'))
 try {
  await writeFile(path.join(temp,'article.pdf'),pdf)
  execFileSync('pdftoppm',['-f','1','-l','1','-singlefile','-scale-to','960','-png',path.join(temp,'article.pdf'),path.join(temp,'cover')],{windowsHide:true})
  await writeFile(path.join(temp,'issue.json'),JSON.stringify(issue,null,2)+'\n')
  await rename(temp,dest)
  console.log('등록 완료:',issue.id)
 } finally {await rm(temp,{recursive:true,force:true})}
}
