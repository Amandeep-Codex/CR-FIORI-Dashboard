const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const statuses=['In process','Approved','Rejected']
const key='cr-manager.v2'
const order=[1,0,2,5,6,7,8,9,3,4]
const labels=columns.map(name=>name.replace(/(^| )\w/g,c=>c.toUpperCase()))
const locked=r=>r && ['Approved','Rejected'].includes(r[5])
const columnKey='cr-manager.v1.columns'
let selected=order, uiColumns
try {
  const stored=JSON.parse(localStorage.getItem(columnKey))
  const valid=order.filter(i=>Array.isArray(stored)&&stored.includes(i))
  if(valid.length) selected=valid
} catch {}
let rows=sample, list=false, model, tabs, submit
// Start the refreshed dataset once, then preserve subsequent user changes.
try {
  const saved=localStorage.getItem(key)
  if(saved===null){
    localStorage.setItem(key,JSON.stringify(sample))
    localStorage.removeItem('cr-manager.v1')
  }else rows=JSON.parse(saved)
} catch {}
const search=$('#search')
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
let sortField=3, direction=-1
function sortBy(i){
  direction=sortField===i?-direction:1
  sortField=i
  render()
}
function compareRows(a,b){
  const i=list?sortField:3
  const sign=list?direction:-1
  if(i===3)return sign*collator.compare(a[3]+a[4],b[3]+b[4])
  return sign*collator.compare(a[i],b[i])
}
function headingText(i){
  return labels[i]+' '+(i!==sortField?'↕':direction===1?'↑':'↓')
}
function sortHint(i){
  return 'Sort '+labels[i]+' '+(i===sortField&&direction===1?'descending':'ascending')
}
function columnHeading(i){
  if(!list)return '<th>'+labels[i]+'</th>'
  const state=i!==sortField?'none':direction===1?'ascending':'descending'
  return '<th aria-sort="'+state+'"><button class="sortHeading" data-sort="'+i+'" title="'+sortHint(i)+'">'+headingText(i)+'</button></th>'
}
$('thead').onclick=e=>{
  const field=e.target.closest('[data-sort]')?.dataset.sort
  if(field!==undefined)sortBy(Number(field))
}
const options=values=>values.map(v=>'<option>'+esc(v)+'</option>').join('')
const count=(i,v)=>rows.filter(r=>r[i]===v).length
const criteria=[5,6,0,7,8,9]
const selections=new Map(criteria.map(i=>[i,new Set()]))
const displayValue=value=>value||'No approver'
function filterLabels(i){
  const detail={0:2,7:6}[i]
  if(detail===undefined) return displayValue
  const related=new Map()
  for(const row of rows){
    if(!related.has(row[i])) related.set(row[i],new Set())
    related.get(row[i]).add(row[detail])
  }
  return value=>related.has(value)?value+' — '+[...related.get(value)].join(' / '):value
}
$('#filter3').onclick=chooseDates
function updateFilters(){
  updateDateFilter()
  for(const [i,values] of selections){
    const button=$('#filter'+i)
    const names=Array.from(values,displayValue)
    button.textContent=names.length>1?names[0]+' +'+(names.length-1):names[0]||'All'
    button.title=values.size?Array.from(values,filterLabels(i)).join(', '):'All'
    button.setAttribute('aria-label',labels[i]+', '+button.title)
    button.classList.toggle('applied',values.size>0)
  }
}
function chooseValues(i){
  const values=i===5?statuses:[...new Set(rows.map(r=>r[i]))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
  const current=selections.get(i)
  const captions=values.map(filterLabels(i))
  const choices=values.map((v,index)=>
    '<label><input type="checkbox" value="'+index+'" '+(current.has(v)?'checked':'')+'>'+esc(captions[index])+'</label>'
  ).join('')
  modal('Filter by '+labels[i],
    '<input id="findValue" type="search" aria-label="Find a value" placeholder="Find a value…">'+
    '<div class="selectionTools"><span id="selectionCount"></span><button type="button" id="clearValues">Clear selection</button></div>'+
    '<div class="chooser valueList">'+choices+'<div id="noValues" hidden>No matching values</div></div>',
    'Apply',()=>{
      selections.set(i,new Set(boxes.filter(box=>box.checked).map(box=>values[box.value])))
      dialog.close()
      render()
    })
  const boxes=Array.from(document.querySelectorAll('.valueList input'))
  function summarize(){
    const n=boxes.filter(box=>box.checked).length
    $('#selectionCount').textContent=n?n+' selected':'All values included'
  }
  $('.valueList').onchange=summarize
  $('#clearValues').onclick=()=>{
    boxes.forEach(box=>box.checked=false)
    summarize()
  }
  $('#findValue').oninput=e=>{
    const query=e.target.value.trim().toLowerCase()
    boxes.forEach(box=>box.parentElement.hidden=!captions[box.value].toLowerCase().includes(query))
    $('#noValues').hidden=boxes.some(box=>!box.parentElement.hidden)
  }
  $('#noValues').hidden=boxes.length>0
  summarize()
}
for(const i of criteria) $('#filter'+i).onclick=()=>chooseValues(i)
function validate(r){
  const missing=r.slice(0,9).findIndex(v=>!v)
  if(missing>=0) return columns[missing]+' is required.'
  if(!statuses.includes(r[5])) return 'Invalid status.'
  if(!/^\d{4}-\d\d-\d\d$/.test(r[3]) || isNaN(Date.parse(r[3])) || new Date(r[3]).toISOString().slice(0,10)!==r[3]) return 'Use a valid date (YYYY-MM-DD).'
  if(!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(r[4])) return 'Use a valid time (HH:MM:SS).'
}
let requestTable, selectedRequest, makeHeader, copyButton, columnsButton
function selectRequest(row){
  selectedRequest=row
  const tooltip=row?'Copy CR '+row[1]:'Copy CR — select a row first'
  if(copyButton){
    copyButton.setEnabled(!!row).setTooltip(tooltip)
    return
  }
  const button=$('#copySelected')
  button.disabled=!row
  button.title=tooltip
}
$('#copySelected').onclick=copySelection
function copySelection(){
  if(selectedRequest) edit(null,selectedRequest)
}
const monthType=$('#monthType'), monthStatus=$('#monthStatus')
const statusColors=['#ed8b00','#15996b','#e34d61']
function monthlyCounts(records,type,status){
  const months=new Map()
  for(const row of records){
    if((type&&type!==row[0])||(status&&status!==row[5]))continue
    const month=row[3].slice(0,7)
    if(!months.has(month))months.set(month,new Map())
    const types=months.get(month)
    if(!types.has(row[0]))types.set(row[0],{name:row[0],total:0,counts:[0,0,0]})
    const bar=types.get(row[0])
    bar.counts[statuses.indexOf(row[5])]++
    bar.total++
  }
  return [...months.keys()].sort().map(month=>{
    const bars=[...months.get(month).values()].sort((a,b)=>collator.compare(a.name,b.name))
    return {month,bars,total:bars.reduce((sum,b)=>sum+b.total,0)}
  })
}
function monthChoices(control,values){
  const previous=control.value
  control.innerHTML='<option value="">All</option>'+options(values)
  control.value=values.includes(previous)?previous:''
}
function drawMonthly(){
  monthChoices(monthType,[...new Set(rows.map(r=>r[0]))].sort(collator.compare))
  monthChoices(monthStatus,statuses)
  const caption=filterLabels(0)
  const months=monthlyCounts(rows,monthType.value,monthStatus.value)
  const peak=months.reduce((max,m)=>m.bars.reduce((n,b)=>Math.max(n,b.total),max),1)
  const step=Math.ceil(peak/5),limit=Math.ceil(peak/step)*step
  $('#monthLegend').innerHTML=statuses.map((s,i)=>`<span><i style="background:${statusColors[i]}"></i>${s}</span>`).join('')
  const ticks=Array.from({length:limit/step+1},(_,i)=>i*step)
  const grid=ticks.map(n=>`<i style="bottom:${100*n/limit}%"></i>`).join('')
  const axis=ticks.map(n=>`<span style="bottom:${100*n/limit}%">${n}</span>`).join('')
  const groups=months.map(({month,bars,total})=>{
    const label=new Date(month+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'})
    const columns=bars.map(({name,counts,total})=>{
      const segments=counts.map((n,i)=>{
        if(!n)return ''
        const hint=esc(label+' · '+caption(name)+' · '+statuses[i]+' · '+n+(n===1?' request':' requests'))
        return `<button type="button" data-month="${month}" data-type="${esc(name)}" data-status="${i+1}" title="${hint}" aria-label="${hint}" style="background:${statusColors[i]};height:${100*n/limit}%">${n/limit>.09?n:''}</button>`
      }).join('')
      return `<div class="crColumn"><div class="crStack">${segments}<b>${total}</b></div><span title="${esc(caption(name))}">${esc(name)}</span></div>`
    }).join('')
    return `<div class="monthGroup"><div class="monthColumns">${columns}</div><time datetime="${month}"><strong>${month.slice(0,4)}</strong> ${label.split(' ')[0]}<span>${total} CR${total===1?'':'s'}</span></time></div>`
  }).join('')
  $('#monthPlot').innerHTML=groups?`<div class="crAxis">${axis}</div><div class="crGroups"><div class="crGrid">${grid}</div>${groups}</div>`:'No requests match these filters.'
}
for(const control of [monthType,monthStatus])control.onchange=drawMonthly
$('#monthPlot').onclick=e=>{
  const data=e.target.closest('button')?.dataset
  if(!data)return
  const start=data.month+'-01', end=new Date(start)
  end.setUTCMonth(end.getUTCMonth()+1,0)
  navigate(true,Number(data.status),null,[start,isoDay(end)],data.type)
}
function render(){
  requestTable?.removeSelections(true)
  selectRequest(null)
  $('h1').textContent=list?'Request List':'Dashboard'
  $('#overview').hidden=list
  $('#monthly').hidden=list
  if(!list) drawMonthly()
  $('#filters').hidden=!list
  $('#all').hidden=list
  tabs?.setSelectedKey(String(+list))
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',+b.dataset.tab===+list))
  const types=[...new Set(rows.map(r=>r[6]))].sort()
  updateFilters()
  const n=rows.length, pct=num=>100*num/(n||1)
  const a=pct(count(5,statuses[0])), b=a+pct(count(5,statuses[1]))
  $('#overview').innerHTML='<div class="metrics">'+['Total Requests',...statuses].map((s,i)=>
    `<button data-status="${i}" class="k${i}"><span>${s}<b>${i?count(5,s):n}</b></span><i>${['▤','◷','✓','×'][i]}</i></button>`).join('')+
    `</div><div class="charts"><article><h2>Requests by Status</h2><div class="breakdown"><div class="ring" style="--a:${a}%;--b:${b}%;${n?'':'background:#eee'}"><div><b>${n}</b>Total</div></div><div class="legend">${statuses.map((s,i)=>`<button class="k${i+1}" data-status="${i+1}"><em></em>${s}<strong>${count(5,s)}</strong> ${Math.round(pct(count(5,s)))}%</button>`).join('')}</div></div></article>
    <article><h2>Requests by Object Type</h2><div class="bars">${types.sort((x,y)=>count(6,y)-count(6,x)).map(t=>`<button data-object="${esc(t)}">${esc(t)}<span><em style="width:${pct(count(6,t))}%"></em></span><strong>${count(6,t)}</strong></button>`).join('')||'No requests'}</div></article></div>`
  const query=search.value.trim().toLowerCase()
  const active=[...selections].filter(([,values])=>values.size)
  const filtered=rows.filter(r=>!list||(
    (!dateRange||(r[3]>=dateRange[0]&&r[3]<=dateRange[1])) &&
    active.every(([i,values])=>values.has(r[i])) &&
    r.join(' ').toLowerCase().includes(query)
  ))
  if(!selected.includes(sortField)){sortField=3;direction=-1}
  filtered.sort(compareRows)
  $('#heading').textContent=list?'Requests ('+filtered.length+')':'Recent Requests'
  const visible=list?filtered:filtered.slice(0,5)
  if(columnsButton) columnsButton.setVisible(list)
  else $('#choose').hidden=!list
  const fields=list?selected:order
  if(model){
    uiColumns.forEach((column,j)=>{
      const i=order[j]
      column.setVisible(fields.includes(i))
      const header=column.getHeader()
      if(list!==header.isA('sap.m.Button')){
        header.destroy()
        column.setHeader(makeHeader(i))
      }
      if(list)column.getHeader().setText(headingText(i)).setTooltip(sortHint(i))
    })
    model.setData({requests:rows,visible})
    return
  }
  $('thead').innerHTML='<tr><th aria-label="Select request"></th>'+fields.map(columnHeading).join('')+'<th></th></tr>'
  $('tbody').innerHTML=visible.map(r=>{
    const cells=fields.map(i=>{
      const value=esc(r[i]||'—')
      return '<td>'+(i===5?'<mark class="k'+(statuses.indexOf(r[i])+1)+'">'+value+'</mark>':value)+'</td>'
    })
    const radio='<td><input type="radio" name="request" aria-label="Select CR '+esc(r[1])+'"></td>'
    return '<tr data-id="'+esc(r[1])+'">'+radio+cells.join('')+'<td><button aria-label="Open request '+esc(r[1])+'">›</button></td></tr>'
  }).join('')||'<tr><td colspan="'+(fields.length+2)+'">No matching requests</td></tr>' 
}
function navigate(toList,status=0,type,period=null,crType=''){
  list=toList
  dateRange=period
  search.value=''
  sortField=3
  direction=-1
  for(const values of selections.values()) values.clear()
  if(crType) selections.get(0).add(crType)
  if(status) selections.get(5).add(statuses[status-1])
  if(type) selections.get(6).add(type)
  render()
}
$('#tabs').onclick=e=>{if(e.target.dataset.tab)navigate(e.target.dataset.tab==='1')}
$('#overview').onclick=e=>{
  const d=e.target.closest('button')?.dataset
  if(d)navigate(true,Number(d.status)||0,d.object)
}
$('#all').onclick=$('#clear').onclick=()=>navigate(true)
$('#filters').oninput=render
$('tbody').onclick=e=>{
  const id=e.target.closest('tr')?.dataset.id
  if(!id)return
  const row=rows.find(r=>r[1]===id)
  const radio=e.target.closest('td')?.querySelector('input[type=radio]')
  if(radio){
    radio.checked=true
    selectRequest(row)
  }else edit(row)
}
const dialog=$('dialog')
let iconPool, requestAction
const dialogIcons={
  Save:['save','M4 3h13l4 4v14H3V3h1M8 3v6h8V3M7 21v-8h10v8'],
  Delete:['delete','M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'],
  Cancel:['sys-cancel','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9l6 6m0-6-6 6'],
  Close:['decline','M5 5l14 14M19 5 5 19']
}
function footerAction(button,label){
  button.textContent=label
  button.classList.toggle('iconAction',!!requestAction)
  button.title=requestAction?label:''
  button.setAttribute('aria-label',label)
  if(!requestAction)return
  const [name,path]=dialogIcons[label]
  const info=iconPool?.getIconInfo(name)
  if(info){
    button.innerHTML='<span aria-hidden="true" class="sapUiIcon"></span>'
    button.firstChild.style.fontFamily=info.fontFamily
    button.firstChild.textContent=info.content
  }else{
    button.innerHTML='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
  }
}
function updateFooter(action){
  footerAction($('#remove'),'Delete')
  footerAction($('#cancel'),'Cancel')
  footerAction($('footer .primary'),action)
}
function modal(title,html,action,fn,request=false){
  $('dialog h2').textContent=title
  $('#fields').innerHTML=html
  $('#remove').hidden=true
  $('#remove').onclick=null
  $('#cancel').hidden=action==='Close'
  $('dialog p').textContent=''
  requestAction=request?action:null
  updateFooter(action)
  submit=fn
  if(!dialog.open)dialog.showModal()
}
$('form').onsubmit=e=>{
  e.preventDefault()
  try{submit()}catch(err){$('dialog p').textContent=err.message}
}
$('#cancel').onclick=()=>dialog.close()
$('#choose').onclick=chooseColumns
function chooseColumns(){
  modal('Choose Columns','<div class="grid chooser">'+order.map(i=>
    '<label><input type="checkbox" value="'+i+'" '+(selected.includes(i)?'checked':'')+'>'+labels[i]+'</label>'
  ).join('')+'</div>','Apply',()=>{
    const checked=Array.from(document.querySelectorAll('.chooser input:checked'),box=>Number(box.value))
    if(!checked.length) throw Error('Select at least one column.')
    localStorage.setItem(columnKey,JSON.stringify(checked))
    selected=checked
    dialog.close()
    render()
  })
}
function save(next){
  const byId=new Map(next.map(r=>[r[1],r]))
  if(rows.some(r=>locked(r)&&byId.get(r[1])!==r)) throw Error('Approved and rejected requests are read-only.')
  const stored=localStorage.getItem(key)
  if(stored && JSON.stringify(rows)!==stored) throw Error('Requests changed in another tab. Reload before saving.')
  localStorage.setItem(key,JSON.stringify(next))
  rows=next
  dialog.close()
  navigate(list)
}
function copyDraft(source,now=new Date()){
  const highest=rows.reduce((max,row)=>{
    const id=row[1]
    return /^\d+$/.test(id)&&BigInt(id)>max?BigInt(id):max
  },0n)
  const number=String(highest+1n).padStart(/^0\d+$/.test(source[1])?source[1].length:0,'0')
  const date=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  return [source[0],number,source[2],date,now.toTimeString().slice(0,8),statuses[0],source[6],source[7],source[8],'']
}
function edit(original,source){
  if(locked(original)){
    const details=order.map(i=>'<div><dt>'+labels[i]+'</dt><dd>'+esc(original[i]||'—')+'</dd></div>').join('')
    modal('Request Details','This request is read-only.<dl class="grid">'+details+'</dl>','Close',()=>dialog.close(),true)
    return
  }
  const now=new Date()
  const r=original||(source?copyDraft(source,now):['','','',new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10),now.toTimeString().slice(0,8),statuses[0],'','','',''])
  const title=source?'Copy CR '+source[1]:original?'Edit Request':'Create Request'
  modal(title,'<div class="grid">'+columns.map((name,i)=>
    '<label>'+(i===5?'Status':name)+(i===9?' (optional)':'')+(i===5?'<select>'+options(statuses)+'</select>':`<input type="${i===3?'date':i===4?'time':'text'}" ${i===4?'step="1"':''} ${i===9?'':'required'} value="${esc(r[i])}">`)+'</label>').join('')+'</div>','Save',()=>{
    const data=Array.from(document.querySelectorAll('.grid input,.grid select'),c=>c.value.trim())
    if(data[4].length===5)data[4]+=':00'
    const issue=validate(data)
    if(issue)throw Error(issue)
    if(rows.some(x=>x!==original&&x[1]===data[1]))throw Error('CR number already exists.')
    save([...rows.filter(x=>x!==original),data])
  },true)
  $('.grid select').value=r[5]
  if(source) $('.grid input')?.focus?.()
  if(!original)return
  $('#remove').hidden=false
  $('#remove').onclick=()=>modal('Delete Request','Delete request '+esc(r[1])+'?','Delete',()=>save(rows.filter(x=>x!==original)))
}
const create=()=>edit(), upload=()=>$('#file').click()
$('#create').onclick=create
$('#upload').onclick=upload
$('#help').onclick=()=>modal('Change Requests','Use Columns in the Request List to choose visible fields. Select a row using the circle on the left and choose the Copy CR icon above the table to create an editable draft from its saved data. Only In process requests can be edited or deleted. Changes are saved in this browser only. Upload an .xlsx file with the same headings as the <a href="Sample%20CR%20Data.xlsx" download>sample workbook</a>. Imports skip approved and rejected requests.','Close',()=>dialog.close())
$('#file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
    const incoming=await workbook(file)
    const merged=new Map(rows.map(r=>[r[1],r]))
    let skipped=0
    incoming.forEach(r=>{
      if(locked(merged.get(r[1]))) skipped++
      else merged.set(r[1],r)
    })
    const added=merged.size-rows.length
    modal('Import Excel',esc(file.name)+'<br><br>'+added+' new requests. '+(incoming.length-added-skipped)+' matching requests will be replaced by CR number. '+skipped+' approved or rejected requests will be skipped.','Import',()=>save([...merged.values()]))
  }catch(err){modal('Cannot import workbook',esc(err.message),'Close',()=>dialog.close())}
}
render()
let dark=false, themeEngine
try {dark=localStorage.getItem('cr-manager.theme')==='dark'} catch {}
function applyTheme(){
  document.documentElement.classList.toggle('crDark',dark)
  const toggle=$('#theme')
  toggle.textContent=dark?'☀':'☾'
  toggle.title=dark?'Switch to light mode':'Switch to dark mode'
  toggle.setAttribute('aria-pressed',String(dark))
  themeEngine?.setTheme(dark?'sap_horizon_dark':'sap_horizon')
}
$('#theme').onclick=()=>{
  dark=!dark
  applyTheme()
  try {localStorage.setItem('cr-manager.theme',dark?'dark':'light')} catch {}
}
applyTheme()
function initializeUI5(){
  sap.ui.require(['sap/ui/core/IconPool'],IconPool=>{
    iconPool=IconPool
    if(requestAction)updateFooter(requestAction)
  })
  sap.ui.require(['sap/ui/core/Theming'],Theming=>{
    themeEngine=Theming
    applyTheme()
  })
  sap.ui.require(['sap/m/Button','sap/m/IconTabHeader','sap/m/IconTabFilter','sap/ui/model/json/JSONModel','sap/m/Table','sap/m/Column','sap/m/Label','sap/m/ColumnListItem','sap/m/Text','sap/m/ObjectStatus'],(Button,Header,Tab,JSONModel,Table,Column,Label,Item,Text,Status)=>{
    model=new JSONModel()
    model.setSizeLimit(100000)
    tabs=new Header({select:e=>navigate(e.getParameter('key')==='1'),items:['Dashboard','Request List'].map((text,i)=>new Tab({key:String(i),text}))})
    for(const id of ['tabs','actions','tableActions','results']) document.getElementById(id).replaceChildren()
    tabs.placeAt('tabs','only')
    new Button({tooltip:'Upload Excel',icon:'sap-icon://upload',press:upload}).placeAt('actions','only')
    new Button({tooltip:'Create Request',icon:'sap-icon://add',type:'Emphasized',press:create}).placeAt('actions')
    copyButton=new Button({tooltip:'Copy CR',icon:'sap-icon://copy',enabled:false,press:copySelection})
    columnsButton=new Button({tooltip:'Columns',icon:'sap-icon://action-settings',visible:list,press:chooseColumns})
    copyButton.placeAt('tableActions','only')
    columnsButton.placeAt('tableActions')
    makeHeader=i=>list?new Button({type:'Transparent',press:()=>sortBy(i)}):new Label({text:labels[i]})
    uiColumns=order.map(i=>new Column({header:makeHeader(i)}))
    requestTable=new Table({
      mode:'SingleSelectLeft',rememberSelections:false,
      selectionChange:e=>selectRequest(e.getSource().getSelectedItem()?.getBindingContext()?.getObject()),
      fixedLayout:false,growing:true,growingThreshold:50,noDataText:'No matching requests',columns:uiColumns})
    const cells=order.map(i=>i===5
      ? new Status({text:'{5}',state:{path:'5',formatter:s=>['Warning','Success','Error'][statuses.indexOf(s)]||'None'}})
      : new Text({wrapping:false}).bindProperty('text',String(i)))
    requestTable.setModel(model).bindItems('/visible',new Item({type:'Navigation',press:e=>edit(e.getSource().getBindingContext().getObject()),cells}))
    requestTable.placeAt('results','only')
    render()
  })
}
const bootstrap=document.getElementById('sap-ui-bootstrap')
if(window.sap?.ui)initializeUI5()
else bootstrap.addEventListener('load',initializeUI5)
