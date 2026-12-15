import React,{useState} from 'react'
import Papa from 'papaparse'
import excel from 'read-excel-file'
import {today,isAmount} from './core.mjs'
const fmt=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' so‘m'
function date(v){
 if(v instanceof Date)return v.toISOString().slice(0,10)
 let a=String(v).match(/^(\d{2,4})[./-](\d\d)[./-](\d{2,4})(?:,|\s|T|$)/)
 if(!a)return ''
 const s=(a[1].length===4?a.slice(1):a.slice(1).reverse()).join('-')
 return /^20\d\d-\d\d-\d\d$/.test(s)&&s<=today()&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)?s:''
}
function amount(v){
 let s=String(v??'').trim().replace(/(?:uzs|сум|so[‘’'ʻ]?m)$/i,'').replace(/\s/g,'').replace('−','-')
 if(/^[-+]?\d{1,3}(,\d{3})+(\.00)?$/.test(s))s=s.replaceAll(',','')
 if(!/^[+-]?\d+([.,]00?)?$/.test(s))return 0
 return Number(s.replace(',','.'))
}
async function pdfRows(f){
 const pdf=await import('/bank-pdf.mjs')
 pdf.GlobalWorkerOptions.workerSrc='/bank-worker.mjs'
 const task=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,disableFontFace:true})
 const rows=[['Sana','Izoh','Summa']]
 try{
 const doc=await task.promise
 if(doc.numPages>60)throw Error()
 for(let k=1;k<=doc.numPages;k++){
 const pg=await doc.getPage(k),lines=[]
 for(const item of (await pg.getTextContent()).items){
 if(!item.str?.trim())continue
 const y=item.transform[5];let line=lines.find(l=>Math.abs(l.y-y)<2)
 if(!line){line={y,parts:[]};lines.push(line)}
 line.parts.push(item)
 }
 for(const l of lines.sort((a,b)=>b.y-a.y)){
 const s=l.parts.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str.trim()).join(' ')
 const m=s.match(/^(\d{2,4}[./-]\d\d[./-]\d{2,4})(?:\s+\d\d:\d\d(?::\d\d)?)?\s+(.+?)\s+([+−-]?\s*\d{1,3}(?:[ ,]\d{3})+|[+−-]?\s*\d+)([.,]\d\d)?(?:\s*UZS)?$/i)
 if(m&&!/\d\s*$/.test(m[2]))rows.push([m[1],m[2],m[3]+(m[4]||'')])
 }
 }
 return rows
 }finally{await task.destroy()}
}
async function table(f){
 if(f.size>5*1024*1024)throw Error()
 if(/\.xlsx$/i.test(f.name))return excel(f)
 if(/\.pdf$/i.test(f.name))return pdfRows(f)
 if(!/\.csv$/i.test(f.name))throw Error()
 const s=await f.text()
 const r=Papa.parse(s,{skipEmptyLines:'greedy',delimitersToGuess:[';',',','\t']})
 if(r.errors.some(e=>e.type==='Quotes'))throw Error()
 return r.data
}
const rules=[/sana|date|дата/i,/merchant|izoh|описание|название|магазин|description|do.?.?kon|nomi|назначение/i,/chiqim|debit|расход|дебет|списан|xarajat/i,/amount|summa|сумма/i,/type|turi|тип|вид операции/i,/currency|валют|valyuta/i]
const match=(r,i)=>r.findIndex(x=>rules[i].test(String(x)))
async function parseRows(data,c,mode,h){
 const status=h.findIndex(x=>/статус платежа/i.test(x)),fee=h.findIndex(x=>/^комиссия$/i.test(String(x).trim()))

 const count=new Map(),out=[]
 for(const r of data){
 const day=date(r[c[0]]),name=String(r[c[1]]??'').trim().replace(/(?:\d[ -]?){12,19}/g,'••••').slice(0,100)
 const n=amount(r[c[2]]),type=String(r[c[3]]??''),unit=String(r[c[4]]??'').trim()
 const sign=type.trim().replace(/[−–]/g,'-')
 if(sign==='+'||mode==='click'&&sign!=='-'||status>=0&&!/^успешно провед[её]н$/i.test(String(r[status]).trim()))continue
 if(!day||!name||!isAmount(Math.abs(n))||/kirim|refund|возврат|зачисл|приход|credit|cashback|qaytar|поступлен|пополн|income/i.test(type+' '+name)||unit&&!/^(uzs|860|сум|so[‘’'ʻ]?m)$/i.test(unit)||mode==='minus'&&n>=0||mode==='plus'&&n<=0)continue
 const raw=JSON.stringify([day,name.toLowerCase().replace(/\s+/g,' '),Math.abs(n),r[c[0]]])
 const number=(count.get(raw)||0)+1;count.set(raw,number)
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw+'#'+number))
 const id='bank-'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
 out.push({id,title:name,day,time:Date.parse(day+'T12:00:00+05:00'),amount:Math.abs(n),items:[],similar:number>1})
 const commission=amount(r[fee])
 if(mode==='click'&&isAmount(commission))out.push({...out.at(-1),id:id+'-fee',amount:commission,title:('Komissiya · '+name).slice(0,100)})
 }
 return out
}
export default function Bank({v,act,busy}){
 const [data,D]=useState([]),[c,C]=useState([]),[mode,M]=useState('minus'),[list,L]=useState([]),[note,N]=useState(''),[loading,B]=useState(false)
 const seen=new Set(v.mine.map(e=>e.id))
 const chosen=list.filter(x=>x.checked&&!seen.has(x.id))
 const clear=()=>{D([]);L([]);N('')}
 async function load(f){
 if(!f)return
 clear();B(true)
 try{
 const rows=await table(f)
 let k=rows.findIndex(r=>match(r,0)>=0)
 if(k<0)k=0
 const h=rows[k]
 if(!h||h.length<3||rows.length<=k+1||rows.length>5001)throw Error()
 const debit=match(h,2)
 C([match(h,0),match(h,1),debit>=0?debit:match(h,3),match(h,4),match(h,5)])
 M(match(h,4)>=0&&rows.slice(k+1).some(r=>/^[-−–+]$/.test(String(r[match(h,4)]).trim()))?'click':debit>=0?'plus':'minus');D(rows.slice(k))
 }catch{N('Fayl o‘qilmadi. Ustun nomlari bor CSV yoki XLSX tanlang. PDF matnli va jadvali sodda bo‘lishi kerak.')}
 finally{B(false)}
 }
 async function preview(){
 B(true)
 try{
 const a=await parseRows(data.slice(1),c,mode,data[0]);L(a)
 N((mode==='click'?'Click · Kirimlar va kasrli summalar chiqarib tashlandi. O‘tkazmalarni tekshiring. Komissiya alohida tanlanadi. ':'')+a.length+' ta mos qator topildi. Sana, izoh va summalarni asl ko‘chirma bilan solishtiring. Ayrim qatorlar tushib qolishi mumkin.')
 }catch{N('Ustunlarni tekshiring.')}finally{B(false)}
 }
 function save(){
 if(!chosen.length||!confirm(chosen.length+' ta shaxsiy xarajat · '+fmt(chosen.reduce((s,x)=>s+x.amount,0))+' saqlansinmi?'))return
 const personal=chosen.map(({similar,checked,...x})=>({...x,title:x.title.trim(),payer:v.me,author:v.me,people:[v.me]}))
 act({op:'importPrivate',confirm:true,file:{house:v.house,uid:v.db.profiles[v.me].uid,personal}})
 }
 return <details className="card mt-4" onToggle={e=>{if(!e.currentTarget.open&&!loading)clear()}}>
 <summary style={{cursor:'pointer',fontWeight:700,color:'#5743ca'}}>Bank ko‘chirmasidan xarajat qo‘shish</summary>
 <div className="stack mt-4">
 <p>Fayl shu qurilmada o‘qiladi. Faqat belgilangan xarajatlar shaxsiy hisobingizga yoziladi.</p>
 <small>CSV (UTF-8), Excel (.xlsx, birinchi varaq) yoki matnli PDF · 5 MB gacha. Faqat so‘mdagi butun summalar. PDF uchun har qatorda sana, nom va bitta summa kerak.</small>
 <label className="btn secondary">Fayl tanlash<input hidden type="file" accept=".csv,.xlsx,.pdf" disabled={busy||loading} onChange={e=>{load(e.target.files[0]);e.target.value=''}}/></label>
 {data.length>0&&<>
 {['Sana','Do‘kon yoki izoh','Xarajat summasi','Operatsiya turi','Valyuta'].map((x,i)=><label className="field" key={x}>{x}<select style={{width:'100%',padding:10,border:'1px solid #cecce3',borderRadius:10}} disabled={loading||busy} value={c[i]} onChange={e=>{C(c.map((n,j)=>j===i?+e.target.value:n));L([]);N('')}}><option value="-1">{i<3?'Tanlang':'Mavjud emas'}</option>{data[0].map((h,j)=><option value={j} key={j}>{String(h||j+1)}</option>)}</select></label>)}
 <label className="field">Chiqim qanday yozilgan?<select value={mode} disabled={loading||busy} onChange={e=>{M(e.target.value);L([]);N('')}}><option value="click">Click · operatsiya turi «−»</option><option value="minus">Manfiy (−25 000)</option><option value="plus">Musbat (25 000) · kirimlarni tekshiring</option></select></label>
 <button className="btn secondary" disabled={busy||loading||(mode==="click"&&c[3]<0)||c.slice(0,3).includes(-1)||new Set(c.filter(n=>n>=0)).size!==c.filter(n=>n>=0).length} onClick={preview}>Xarajatlarni aniqlash</button>
 </>}
 <p role="status">{loading?'O‘qilmoqda…':note}</p>
 {!!list.length&&<>
 <div style={{maxHeight:380,overflowY:'auto'}}>
 {list.map((x,i)=>{const done=seen.has(x.id),same=x.similar||v.mine.some(e=>e.day===x.day&&e.amount===x.amount)
 return <div key={x.id} style={{borderBottom:'1px solid #ddd',padding:'12px 0'}}>
 <label className="inlinecheck"><input type="checkbox" checked={!done&&!!x.checked} disabled={busy||done} onChange={()=>L(list.map((o,j)=>i===j?{...o,checked:!x.checked}:o))}/>{x.day} · {fmt(x.amount)}</label>
 <label className="field"><input aria-label="Xarid nomi" value={x.title} maxLength={100} disabled={busy||done} onChange={e=>L(list.map((o,j)=>i===j?{...o,title:e.target.value}:o))}/></label>
 <small>{done?'Avval saqlangan':same?'O‘xshash xarid bor. Takror emasligini tekshiring.':''}</small></div>})}
 </div>
 <button className="btn primary" disabled={busy||!chosen.length||chosen.length>100||chosen.some(x=>!x.title.trim())} onClick={save}>Saqlash · {chosen.length} ta · {fmt(chosen.reduce((s,x)=>s+x.amount,0))}</button>
 <small>Bir safarda 100 tagacha. Keraksiz shaxsiy ma’lumotlarni izohdan olib tashlang.</small>
 </>}
 {!!data.length&&<button className="link" disabled={loading||busy} onClick={clear}>Faylni yopish</button>}
 </div></details>
}
