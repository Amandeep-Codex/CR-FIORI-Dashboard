// Read the first worksheet, including shared strings and Excel serial dates.
async function workbook(file) {
  if(file.size>10000000) throw Error('Select an XLSX file under 10 MB.')
  const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer)
  const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true)
  const decode=b=>new TextDecoder().decode(b)
  let end=bytes.length-22
  while(end>=0 && u32(end)!==0x06054b50) end--
  if(end<0) throw Error('Select an unencrypted .xlsx workbook.')
  const files=new Map()
  let p=u32(end+16)
  for(let i=0;i<u16(end+10);i++){
    const name=decode(bytes.slice(p+46,p+46+u16(p+28)))
    files.set(name,p)
    p+=46+u16(p+28)+u16(p+30)+u16(p+32)
  }
  async function xml(name){
    const pos=files.get(name)
    if(pos===undefined) throw Error('Missing worksheet data.')
    const offset=u32(pos+42), start=offset+30+u16(offset+26)+u16(offset+28)
    let data=bytes.slice(start,start+u32(pos+20))
    if(u16(pos+10)){
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      const parts=[]
      let size=0
      for await(const chunk of stream){
        if((size+=chunk.length)>20000000) throw Error('Worksheet too large.')
        parts.push(chunk)
      }
      data=new Uint8Array(await new Blob(parts).arrayBuffer())
    }
    const doc=new DOMParser().parseFromString(decode(data),'application/xml')
    if(doc.querySelector('parsererror')) throw Error('Invalid workbook XML.')
    return doc
  }
  const book=await xml('xl/workbook.xml')
  const id=book.querySelector('sheet').getAttribute('r:id')
  const rel=await xml('xl/_rels/workbook.xml.rels')
  const path=[...rel.querySelectorAll('Relationship')].find(r=>r.id===id || r.getAttribute('Id')===id).getAttribute('Target')
  const sheet=await xml(path.startsWith('/')?path.slice(1):'xl/'+path)
  const strings=files.has('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).querySelectorAll('si')].map(s=>s.textContent):[]
  const epoch=/^(true|1)$/.test(book.querySelector('workbookPr')?.getAttribute('date1904'))?24107:25569
  let indexes
  const rows=[], seen=new Set()
  for(const row of sheet.querySelectorAll('sheetData row')){
    const vals={}
    for(const c of row.querySelectorAll('c')){
      const t=c.getAttribute('t'), v=c.querySelector('v')?.textContent
      if(t==='e') throw Error('Excel error in '+c.getAttribute('r'))
      vals[c.getAttribute('r').replace(/[0-9]/g,'')]=(t==='s'?strings[v]:t==='inlineStr'?c.textContent:v)?.trim()||''
    }
    if(!Object.values(vals).some(Boolean)) continue
    if(!indexes){
      indexes=columns.map(h=>{
        const keys=Object.keys(vals).filter(k=>vals[k].toLowerCase()===h.toLowerCase())
        if(keys.length!==1) throw Error('Expected one column named '+h)
        return keys[0]
      })
      continue
    }
    const r=indexes.map(k=>vals[k]||'')
    if(/^\d+(\.\d+)?$/.test(r[3])) r[3]=new Date((Math.floor(+r[3])-epoch)*86400000).toISOString().slice(0,10)
    if(r[4] && +r[4]>=0 && +r[4]<1) r[4]=new Date(Math.round(+r[4]*86400)*1000).toISOString().slice(11,19)
    if(/^\d\d:\d\d$/.test(r[4])) r[4]+=':00'
    r[5]=statuses.find(s=>s.toLowerCase()===r[5].toLowerCase())||r[5]
    const error=seen.has(r[1])?'Duplicate CR number '+r[1]:validate(r)
    if(error) throw Error('Row '+row.getAttribute('r')+' – '+error)
    seen.add(r[1])
    rows.push(r)
  }
  if(!rows.length) throw Error('No requests found.')
  return rows
}
