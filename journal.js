
function check(ok,message='Invalid request',code=400){if(!ok)throw Object.assign(new Error(message),{codeStatus:code})}
function date(d){
 check(typeof d==='string'&&/^(19|20)\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d),'Invalid date')
 return d
}

// Money enters as decimal strings and is stored as integer paise.
function paise(x){
 check(/^\d{1,10}(\.\d{1,2})?$/.test(String(x)),'Use non-negative rupee amounts with up to two decimals')
 let [r,f='']=String(x).split('.')
 return BigInt(r)*100n+BigInt(f.padEnd(2,'0'))
}
const gross=x=>(BigInt(x.exit)-BigInt(x.entry))*BigInt(x.qty)*(x.side==='SELL'?-1n:1n)
const sum=a=>a.reduce((n,x)=>n+x,0n)
function div(n,d){d=BigInt(d);return (n+(n<0n?-1n:1n)*(d/2n))/d}
function fixed(n){let a=n<0n?-n:n;return (n<0n?'-':'')+a/100n+'.'+String(a%100n).padStart(2,'0')}
function summary(days){
 const a=days.map(x=>x.amount),w=a.filter(x=>x>0n),l=a.filter(x=>x<0n),count=a.length,total=sum(a)
 return {count,total,wins:w.length,losses:l.length,rate:count?fixed(div(BigInt(w.length)*10000n,count))+'%':null,avg:count?div(total,count):null,avgWin:w.length?div(sum(w),w.length):null,avgLoss:l.length?div(sum(l),l.length):null,best:count?a.reduce((x,y)=>x>y?x:y):null,worst:count?a.reduce((x,y)=>x<y?x:y):null,factor:l.length?fixed(div(sum(w)*100n,-sum(l))):null,ret:count&&days.every(x=>x.bp!=null)?fixed(div(sum(days.map(x=>x.bp)),count))+'%':null}
}

// Convert validated trades into grouped daily, weekly and monthly figures. Missing charges switch the entire range to gross.
function report(rows,from='',to='',details=true,idle=[]){
 if(from)date(from);if(to)date(to);check(!from||!to||from<=to,'Invalid period')
 const inside=d=>(!from||d>=from)&&(!to||d<=to)
 const all=rows.map(x=>x.date).concat(idle).sort()
 const selected=rows.filter(x=>inside(x.date)),net=selected.every(x=>x.fees!=null)
 const trades=selected.map(x=>{let g=gross(x),n=x.fees==null?null:g-BigInt(x.fees);return {...x,gross:g,net:n,amount:net?n:g}})
 const groups=Object.groupBy(trades,x=>x.date),weeks=new Map(),symbols=new Map()
 for(const x of trades)symbols.set(x.symbol,(symbols.get(x.symbol)||0n)+x.amount)
 let cum=0n,peak=0n,dd=0n
 const active=Object.keys(groups).sort().map(date=>{
 const list=groups[date],amount=sum(list.map(x=>x.amount))
 const caps=new Set(list.filter(x=>x.capital!=null).map(x=>String(x.capital)))
 const bp=caps.size===1?div(amount*10000n,BigInt([...caps][0])):null
 cum+=amount;if(cum>peak)peak=cum
 const draw=cum-peak;if(draw<dd)dd=draw
 let d=new Date(date);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
 const monday=d.toISOString().slice(0,10);weeks.set(monday,(weeks.get(monday)||0n)+amount)
 return {date,count:list.length,amount,cum,draw,bp,ret:bp==null?null:fixed(bp)+'%'}
 })
 const days=active.concat(idle.filter(d=>inside(d)&&!groups[d]).map(date=>({date,idle:true}))).sort((a,b)=>a.date.localeCompare(b.date))
 const months=Object.entries(Object.groupBy(active,x=>x.date.slice(0,7))).map(([month,list])=>({month,...summary(list)}))
 return {last:all.at(-1),days,months,weeks:[...weeks],summary:{...summary(active),gross:sum(trades.map(x=>x.gross)),fees:net?sum(trades.map(x=>BigInt(x.fees))):null,net:net?cum:null,dd},basis:net?'Net':'Gross',instruments:details?[...symbols]:null,trades:details?trades.map(({capital,external,...rest})=>rest):null}
}


const compact=x=>new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1}).format(x)

// Only chart coordinates use floating point. Labels read the original amounts.
function plot(p,s){
 const name=s.chart,days=p.days.filter(d=>!d.idle),count=name==='Outcomes',line=['Cumulative','Drawdown'].includes(name)
 const series={Cumulative:days.map(d=>[d.date,d.cum]),Daily:days.map(d=>[d.date,d.amount]),Weekly:p.weeks,Monthly:p.months.map(m=>[m.month,m.total]),Drawdown:days.map(d=>[d.date,d.draw]),Outcomes:[['Wins',p.summary.wins],['Losses',p.summary.losses],['Flat',days.length-p.summary.wins-p.summary.losses]],Instrument:p.instruments}
 let a=series[name]||[]
 if(s.zoom)a=a.slice(-Math.ceil(a.length/2))
 const values=a.map(x=>Number(x[1])/(count?1:100)),hi=Math.max(1,...values),lo=Math.min(0,...values)
 const w=innerWidth<600?350:620,h=228,step=(w-62)/a.length,x=i=>54+step*(i+.5),y=n=>15+(hi-n)/(hi-lo)*180
 const path=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')
 const labels=a.map(([k,v],i)=>{let l=k;if(/^\d{4}-\d\d-/.test(k))l=day(k,{month:'short',day:'numeric'})
 return `<g data-tip="${esc(k)} · ${count?v:money(v)}"><title>${esc(k)} · ${count?v:money(v)}</title>${!s.hide?(line?`<circle cx="${x(i)}" cy="${y(values[i])}" r="${a.length>36?1:3}" fill="#1268db"/>`:`<rect x="${x(i)-step*.33}" width="${step*.66}" y="${Math.min(y(values[i]),y(0))}" height="${Math.max(1,Math.abs(y(values[i])-y(0)))}" rx="2" fill="${count?['#099674','#de575f','#8995a8'][i]:v<0?'#de575f':'#099674'}"/>`):''}<rect x="${x(i)-step/2}" width="${step}" height="202" fill="transparent"/>${i%Math.ceil(a.length/(w<400?4:6))===0?`<text x="${Math.min(w-30,x(i))}" y="219" text-anchor="middle">${esc(l.slice(0,10))}</text>`:''}</g>`}).join('')
 return `<div class="tools">${Object.keys(series).filter(k=>series[k]).map(k=>btn('chart:'+k,k,k===name?'on':'')).join('')}</div>${!a.length?empty('No closed trades'): `<div class="plot"><svg role="img" aria-label="${name} chart" viewBox="0 0 ${w} ${h}" fill="#6c7a90" font-size="11"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#1779ee" stop-opacity=".22"/><stop offset="1" stop-color="#1779ee" stop-opacity=".01"/></linearGradient></defs>${Array.from({length:5},(_,i)=>{let n=hi-(hi-lo)*i/4;return `<path stroke="#e6ebf2" stroke-dasharray="4 3" d="M50 ${y(n)}H${w}"/><text x="45" y="${y(n)+4}" text-anchor="end">${compact(n)}</text>`}).join('')}<path stroke="#cad4e1" d="M50 ${y(0)}H${w}"/>${line&&!s.hide?`<path d="${path} L${x(a.length-1)} ${y(0)} L${x(0)} ${y(0)}Z" fill="url(#area)"/><path d="${path}" fill="none" stroke="#146bdd" stroke-width="2.5" stroke-linejoin="round"/>`:''}${labels}</svg><span class="tip" hidden></span></div><div class="tools">${btn('hide',(s.hide?'Show ':'● ')+name+(count?' days':' · ₹'),s.hide?'':'on')}${series[name].length>6?btn('zoom',s.zoom?'Reset zoom':'Zoom last half'):''}</div>`}`
}
function monthly(p){
 return `<h2>Monthly performance</h2><div class="scroll"><table><thead><tr>${['Month','P&L','Wins','Losses','Win rate','Daily avg.','Best','Worst'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${[...p.months].reverse().map(m=>`<tr><td>${m.month}</td><td>${val(m.total)}</td><td>${m.wins}</td><td>${m.losses}</td><td>${m.rate}</td><td>${money(m.avg)}</td><td>${money(m.best)}</td><td>${money(m.worst)}</td></tr>`).join('')}</tbody></table></div>`
}
function calendar(p,s){
 let m=s.month||p.days.at(-1).date.slice(0,7),d=new Date(m+'-01'),shift=n=>new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)).toISOString().slice(0,7)
 let cells='<span></span>'.repeat((d.getUTCDay()+6)%7)
 while(d.toISOString().startsWith(m)){
 const date=d.toISOString().slice(0,10),x=p.days.find(x=>x.date===date)
 cells+=`<button ${x?'data-do="day:'+date+'"':'disabled'} class="${tone(x?.amount)}" title="${x?money(x.amount):'No record'}">${d.getUTCDate()}${x?`<b>${x.idle?'Off':compact(Number(x.amount)/100)}</b><small>${x.ret||''}</small>`:''}</button>`
 d.setUTCDate(d.getUTCDate()+1)
 }
 return `<div class="row">${btn('month:'+shift(-1),'‹ Prev','',m<=p.days[0].date.slice(0,7))}<b>${day(m+'-01',{month:'long',year:'numeric'})}</b>${btn('month:'+shift(1),'Next ›','',m>=p.days.at(-1).date.slice(0,7))}</div><div class="calendar card">${'Mo Tu We Th Fr Sa Su'.split(' ').map(x=>'<small>'+x+'</small>').join('')}${cells}</div>${monthlyChart(p)}`
}
const monthlyChart=p=>'<p class="sub">Amounts in ₹ · select a recorded day for details.</p>'
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const tone=x=>x>0?'pos':x<0?'neg':''
const day=(d,opt={day:'numeric',month:'short',year:'numeric'})=>new Date(d).toLocaleDateString('en-IN',{...opt,timeZone:'UTC'})
function money(x){
 if(x==null)return '—'
 let n=BigInt(x),a=n<0n?-n:n
 return (n<0n?'−':'')+'₹'+(a/100n).toLocaleString('en-IN')+(a%100n?'.'+String(a%100n).padStart(2,'0'):'')
}
const val=n=>'<b class="'+tone(n)+'">'+money(n)+'</b>'
const btn=(a,s,c='',off=false)=>`<button type="button" data-do="${esc(a)}" class="${c}" ${off?'disabled':''}>${esc(s)}</button>`
const empty=s=>`<div class="empty"><svg viewBox="0 0 120 90"><circle cx="60" cy="43" r="40" fill="#eef5ff"/><g fill="white" stroke="#528ad7" stroke-width="3"><rect x="32" y="22" width="56" height="46" rx="6"/><path d="M32 34H88M44 17V27M76 17V27M51 51H69"/></g></svg>${esc(s)}</div>`
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)

// Normalize and validate both form submissions and imported backup entries.
function parseTrade(raw){
 const str=k=>String(raw[k]??'').trim()
 const kind=str('kind'),side=str('side'),symbol=str('symbol').toUpperCase(),exchange=str('exchange'),qty=str('qty'),ref=str('ref'),minutes=str('minutes')
 check(['EQUITY','OPTION','FUTURE'].includes(kind)&&['BUY','SELL'].includes(side)&&['NSE','BSE','MCX'].includes(exchange),'Invalid instrument, side or exchange')
 check(/^[A-Z0-9][A-Z0-9&. _/-]{0,39}$/.test(symbol),'Enter a valid symbol.')
 check(/^[1-9]\d{0,7}$/.test(qty),'Enter a positive whole quantity.')
 check(ref.length<=50&&(!minutes||/^\d{1,9}$/.test(minutes)),'Invalid reference or holding time.')
 const d=date(str('date'));check(d<=today(),'Closed trades cannot be dated in the future.')
 const expiry=kind==='EQUITY'?null:date(str('expiry')),option=kind==='OPTION'?str('option'):null,strike=option?paise(str('strike')):null
 check(!expiry||expiry>=d,'Expiry cannot precede the trading date.')
 check(kind!=='OPTION'||(['CE','PE'].includes(option)&&strike>0n),'Enter option type and a positive strike.')
 const entry=paise(str('entry')),exit=paise(str('exit')),fees=str('fees')?paise(str('fees')):null
 check(entry>0n,'Entry must be positive.')
 return {date:d,symbol,kind,side,exchange,qty:Number(qty),entry,exit,fees,expiry,option,strike,ref,minutes}
}
function validate(list){
 check(Array.isArray(list)&&list.length<=10000,'Invalid backup or over 10,000 trades.')
 const seen=new Set()
 return list.map((r,index)=>{
 const t=parseTrade(r),key=t.ref?'ref:'+t.ref.toUpperCase():[t.date,t.symbol,t.kind,t.exchange,t.side,t.qty,t.entry,t.exit,t.expiry,t.option,t.strike].join('|')
 check(!seen.has(key),'Duplicate trade or reference. Give separate fills unique references.')
 seen.add(key);return {...t,index}
 })
}
const $=id=>document.getElementById(id),key='ledgerarc.admin.manual.v1',form=$('trade'),editor=$('editor'),view=$('view')
let records=[],saved=null,editing=-1,rows=[],page=0,section='Trades',search='',side='',chartState={chart:'Cumulative'},month='',locked=false

// Persist only after validating the whole list and checking for concurrent edits.
function save(next){
 const parsed=validate(next),json=JSON.stringify(next)
 check(!locked,'Storage is unavailable. Enable local storage to save trades.')
 check(localStorage.getItem(key)===saved,'Data changed in another tab. Reload before editing.')
 localStorage.setItem(key,json);saved=json;records=next;rows=parsed
}
function show(i=-1){
 editing=i;form.reset();$('problem').textContent='';$('title').textContent=i<0?'Add trade':'Edit trade'
 const f=form.elements;f.date.max=today();f.date.value=today()
 if(i>=0)for(const field of form.elements)if(field.name)field.value=records[i][field.name]??''
 preview();editor.showModal()
}
function preview(){
 const kind=form.elements.kind.value
 for(const el of form.querySelectorAll('.deriv,.opt')){
 el.hidden=el.matches('.opt')?kind!=='OPTION':kind==='EQUITY'
 const input=el.querySelector('input,select');input.disabled=el.hidden;input.required=!el.hidden
 }
 const out=$('preview')
 try{let x=parseTrade(Object.fromEntries(new FormData(form))),g=gross(x)
 out.textContent='Gross '+money(g)+'   ·   Net '+(x.fees===null?'— (charges unknown)':money(g-x.fees))}
 catch(e){out.textContent='Enter trade details to see gross and net P&L.'}
}
function reset(){page=0;month=side=search=$('from').value=$('to').value='';chartState={chart:'Cumulative'}}

// Rebuild visible results using the date range. Search and side filters apply to the table only.
function render(){
 const from=$('from').value,to=$('to').value
 if(from&&to&&from>to){$('alert').textContent='From date must precede or equal To date.';return}
 if(!locked)$('alert').textContent=''
 const p=report(rows,from,to),a=p.summary
 $('metrics').innerHTML=[['Closed trades',p.trades.length],['Gross P&L',val(a.gross)],['Charges',money(a.fees)],['Net P&L',a.net==null?'—':val(a.net)]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')
 $('tabs').innerHTML=['Trades','Calendar','Performance'].map(x=>btn('view:'+x,x,x===section?'on':'')).join('')
 const basis='<p>'+p.basis+' P&L'+(a.net===null?' · Some charges are unknown.':' · After recorded charges.')+'</p>'
 if(!p.trades.length){view.innerHTML='<div class="blank"><h2>'+(records.length?'No trades in this range':'Add your first closed trade')+'</h2><p>Manual records stay separate from the public demo.</p>'+btn(records.length?'reset':'add',records.length?'Clear filters':'＋ Add trade','primary')+'</div>';return}
 if(section==='Performance'){view.innerHTML=basis+plot(p,chartState)+monthly(p);return}
 if(section==='Calendar'){view.innerHTML=basis+calendar(p,{month})+monthly(p);return}
 view.innerHTML='<div class="tools"><input id="search" type="search" placeholder="Search symbol or reference" aria-label="Search" value="'+esc(search)+'"><select id="side" aria-label="Opening side"><option value="">All sides</option><option>BUY</option><option>SELL</option></select></div><div id="table"></div>'
 $('side').value=side
 function table(){
 const list=p.trades.filter(x=>(!side||side===x.side)&&(x.symbol+' '+x.ref).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date)||b.index-a.index)
 const pages=Math.ceil(list.length/15);page=Math.max(0,Math.min(page,pages-1))
 $('table').innerHTML=!list.length?'<p>No matching trades.</p>':'<div class="scroll"><table><thead><tr>'+['Trading date','Instrument','Side','Qty','Entry','Exit','Gross','Charges','Net','Manage'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+list.slice(page*15,page*15+15).map(x=>`<tr><td>${day(x.date)}<small>${esc(x.ref)}</small></td><td><b>${esc(x.symbol)}</b><small>${x.exchange} · ${x.kind} ${x.expiry?day(x.expiry):''} ${x.option?money(x.strike)+' '+x.option:''}</small></td><td>${x.side}<small>${x.minutes?x.minutes+' min':''}</small></td><td>${x.qty}</td><td>${money(x.entry)}</td><td>${money(x.exit)}</td><td>${val(x.gross)}</td><td>${money(x.fees)}</td><td>${val(x.net)}</td><td>${btn('edit:'+x.index,'Edit')}${btn('delete:'+x.index,'Delete','danger')}</td></tr>`).join('')+'</tbody></table></div><footer>'+btn('prev','Previous','',!page)+(page+1)+' / '+pages+btn('next','Next','',page+1>=pages)+'</footer>'
 }
 $('search').oninput=e=>{search=e.target.value;page=0;table()}
 $('side').onchange=e=>{side=e.target.value;page=0;table()}
 table()
}
form.oninput=preview
form.onsubmit=e=>{
 e.preventDefault()
 try{const x=Object.fromEntries(new FormData(form)),next=records.slice()
 next[editing<0?next.length:editing]=x;save(next);editor.close();reset();section='Trades';render()}
 catch(err){$('problem').textContent=err.message}
}

// Shared event handler for controls generated with data-do attributes.
document.onclick=e=>{
 const action=e.target.closest('[data-do]')?.dataset.do;if(!action)return
 const [k,v]=action.split(':')
 try{
 if(k==='add'||k==='edit')return show(k==='edit'?Number(v):-1)
 if(k==='cancel')return editor.close()
 if(k==='delete'){if(!confirm('Delete the '+rows[v].symbol+' trade from '+rows[v].date+'?'))return;save(records.filter((_,i)=>i!==Number(v)));month=''}
 if(k==='restore')return $('upload').click()
 if(k==='export'){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({format:key,trades:records},null,2)],{type:'application/json'}));link.download='LedgerArc-Trades-'+today()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);return
 }
 if(k==='view'){section=v;page=0}
 if(k==='day'){reset();section='Trades';$('from').value=$('to').value=v}
 if(k==='month')month=v
 if(k==='chart')chartState={chart:v}
 if(k==='hide'||k==='zoom')chartState[k]=!chartState[k]
 if(k==='reset')reset()
 if(k==='prev')page--;if(k==='next')page++
 render()
 }catch(err){$('alert').textContent=err.message}
}
$('from').onchange=$('to').onchange=()=>{month='';page=0;render()}
$('upload').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{check(file.size<=8000000,'Backup too large.');const b=JSON.parse(await file.text());check(b.format===key,'Choose a LedgerArc manual trade backup.');validate(b.trades)
 if(!confirm('Replace '+records.length+' local trades with '+b.trades.length+' trades from this backup?'))return
 save(b.trades);reset();section='Trades';render()}
 catch(err){$('alert').textContent=err.message}finally{e.target.value=''}
}
view.onpointermove=e=>{const g=e.target.closest('[data-tip]'),tip=view.querySelector('.tip');if(tip){tip.hidden=!g;if(g){tip.textContent=g.dataset.tip;tip.style.left=Math.max(0,Math.min(tip.parentElement.clientWidth-tip.offsetWidth,e.clientX-tip.parentElement.getBoundingClientRect().left))+'px';tip.style.top='0'}}}
try{saved=localStorage.getItem(key);records=JSON.parse(saved||'[]');rows=validate(records)}catch(err){locked=true;records=[];$('alert').textContent='Cannot open local storage. Existing data has not been overwritten.'}
render()
