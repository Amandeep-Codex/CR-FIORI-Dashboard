// Keep calendar days in ISO format, independent of the browser's time zone.
let dateRange=null
const isoDay=d=>d.toISOString().slice(0,10)
const dayLabel=iso=>new Date(iso).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})
function updateDateFilter(){
  const button=$('#filter3')
  const [start,end]=dateRange||[]
  const label=!start?'All dates':start===end?dayLabel(start):dayLabel(start)+' – '+dayLabel(end)
  button.textContent=button.title=label
  button.setAttribute('aria-label','Creation Date, '+label)
  button.classList.toggle('applied',!!start)
}
function chooseDates(){
  const now=new Date()
  const today=isoDay(new Date(+now-now.getTimezoneOffset()*60000))
  const dates=new Map()
  for(const row of rows) dates.set(row[3],(dates.get(row[3])||0)+1)
  const months=new Set([...dates.keys()].map(d=>d.slice(0,7)))
  const latest=[...dates.keys()].sort().pop()||today
  let month=new Date((dateRange?.[0]||today).slice(0,7)+'-01')
  modal('Creation Date',`
    <div class="dateInputs">
      <label>From<input type="date" id="fromDay" min="0001-01-01" max="9999-12-31"></label>
      <label>To<input type="date" id="toDay" min="0001-01-01" max="9999-12-31"></label>
    </div>
    <div class="calendar">
      <div id="shortcuts"><button type="button" data-days="1">Today</button><button type="button" data-days="7">Last 7 days</button><button type="button" data-days="30">Last 30 days</button><button type="button" id="latestMonth">Latest CR month</button><button type="button" data-days="0">Clear dates</button></div>
      <div class="monthPair"><div><div class="monthBar"><button type="button" id="prevMonth" aria-label="Previous month">‹</button><strong id="monthTitle" aria-live="polite"></strong><button type="button" id="nextMonth" aria-label="Next month">›</button></div>
      <div id="days" class="dayGrid"></div></div>
      <div id="recentPanel" hidden><div class="monthBar"><strong id="recentTitle"></strong></div>
      <div id="recentDays" class="dayGrid"></div></div></div>
      <div class="dateHint" id="dateHint"><span>●</span> Hover over a marked date to see how many CRs were created.</div>
      <div class="dateHint" id="emptyMonth" hidden>No requests in <span id="blankTitle"></span>. <button type="button" id="jumpMonth"></button></div>
      <div id="rangeHint" aria-live="polite"></div>
    </div>`,'Apply',()=>{
      const start=from.value||to.value, end=to.value||from.value
      if(start>end)throw Error('Choose an end date on or after the start date.')
      dateRange=start?[start,end]:null
      dialog.close()
      render()
    })
  const from=$('#fromDay'), to=$('#toDay')
  from.value=dateRange?.[0]||''
  to.value=dateRange?.[1]||''
  function draw(){
    $('dialog p').textContent=''
    const start=from.value||to.value, end=to.value||start
    const prefix=isoDay(month).slice(0,7)
    $('#monthTitle').textContent=month.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})
    $('#prevMonth').disabled=prefix==='0001-01'
    $('#nextMonth').disabled=prefix==='9999-12'
    const hasRequests=months.has(prefix)
    const paired=!hasRequests && dates.size>0
    $('#recentPanel').hidden=!paired
    $('#recentTitle').textContent='Latest CRs · '+new Date(latest).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})
    function grid(first){
      let cells=['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>'<span>'+d+'</span>').join('')
      cells+='<span></span>'.repeat(first.getUTCDay())
      const day=new Date(first)
      while(day.getUTCMonth()===first.getUTCMonth()){
        const iso=isoDay(day), selected=iso>=start&&iso<=end
        const total=dates.get(iso)||0
        const summary=total+(total===1?' CR created':' CRs created')
        const classes=[total?'hasData':'',selected?'within':'',iso===start||iso===end?'edge':''].join(' ')
        const label=dayLabel(iso)
        const marker=total?'<span class="crDot" aria-hidden="true"></span><span class="crTip" aria-hidden="true">'+label+'&#10;'+summary+'</span>':''
        cells+='<button type="button" data-day="'+iso+'" '+(iso===today?'aria-current="date" ':'')+'class="'+classes+'" aria-pressed="'+selected+'" aria-label="'+label+(total?', '+summary:'')+'">'+day.getUTCDate()+marker+'</button>'
        day.setUTCDate(day.getUTCDate()+1)
      }
      return cells
    }
    $('#days').innerHTML=grid(month)
    $('#recentDays').innerHTML=paired?grid(new Date(latest.slice(0,7)+'-01')):''
    $('#dateHint').hidden=!dates.size
    $('#blankTitle').textContent=$('#monthTitle').textContent
    $('#emptyMonth').hidden=hasRequests
    $('#rangeHint').textContent=!start?'Select a start date.':!to.value?'Select an end date or apply for one day.':start>end?'End date must follow the start date.':'Both dates are included. Select another day to start over.'
  }
  $('#recentDays').onclick=$('#days').onclick=e=>{
    const day=e.target.dataset.day||e.target.closest?.('button')?.dataset.day
    if(!day)return
    if(!from.value||to.value){
      from.value=day
      to.value=''
    }else if(day<from.value){
      to.value=from.value
      from.value=day
    }else to.value=day
    draw()
    $('.dayGrid button[data-day="'+day+'"]')?.focus?.({preventScroll:true})
  }
  $('#latestMonth').hidden=!dates.size
  $('#jumpMonth').hidden=!dates.size
  $('#jumpMonth').textContent='Show '+new Date(latest).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})
  $('#jumpMonth').onclick=$('#latestMonth').onclick=()=>{
    month=new Date(latest.slice(0,7)+'-01')
    draw()
  }
  $('#shortcuts').onclick=e=>{
    const days=Number(e.target.dataset.days)
    if(!Number.isFinite(days))return
    from.value=days?isoDay(new Date(Date.parse(today)-(days-1)*86400000)):''
    to.value=days?today:''
    month=new Date((to.value||today).slice(0,7)+'-01')
    draw()
  }
  from.onchange=to.onchange=e=>{
    if(e.target.value && e.target.validity.valid)month=new Date(e.target.value.slice(0,7)+'-01')
    draw()
  }
  for(const [id,step] of [['#prevMonth',-1],['#nextMonth',1]]){
    $(id).onclick=()=>{month.setUTCMonth(month.getUTCMonth()+step);draw()}
  }
  draw()
}
