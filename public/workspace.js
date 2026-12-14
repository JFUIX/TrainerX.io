let gateTimer=null,scannerStream=null;let token=sessionStorage.getItem('tx-token')||'',me=null,view='';
const portal=location.pathname==='/admin'?'admin':'gym';
const adminPortal=portal==='admin';

document.querySelector('#portalTitle').textContent=adminPortal?'Super Admin sign in':'Sign in to TrainerX';
document.querySelector('#portalDescription').textContent=adminPortal?'Platform administrator access':'Use your gym owner or staff account.';
document.querySelector('#adminAccess').classList.toggle('hidden',adminPortal);
document.querySelector('#backToGym').classList.toggle('hidden',!adminPortal);
document.querySelector('#recoverToggle').classList.toggle('hidden',!adminPortal);
const $=s=>document.querySelector(s),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url,method='GET',body,signal){const r=await fetch(url,{method,signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});if(!r.ok){let e;try{e=await r.json()}catch{}throw Error(e?.error||'Request failed ('+r.status+')')}if(r.status===204)return null;const raw=await r.text();if(!raw)return null;try{return JSON.parse(raw)}catch{return {message:raw}}}
function notice(msg,error=false){$('#notice').textContent=msg;$('#notice').className=error?'error':'success'}
function formData(form){return Object.fromEntries(new FormData(form))}
function form(fields,id,button){return '<form id="'+id+'" class="card form">'+fields.map(f=>'<label>'+f[1]+'<input name="'+f[0]+'" type="'+(f[2]||'text')+'" '+(f[3]||'required')+'></label>').join('')+'<button class="primary" type="submit">'+button+'</button></form>'}
function pageHeading(title,description){
  return `<div class="workspace-page-heading"><h1>${safe(title)}</h1><p>${safe(description)}</p></div>`;
}
function rows(data,fn){return data.length?data.map(fn).join(''):'<p>No records yet.</p>'}
const views={superadmin:['Gyms'],owner:['Insight','Members','Plans','Fees','Gate QR','Financials'],reception:['Alerts','Members','Fees','Attendance','Gate QR'],trainer:['Trainer Clients','Workouts','Diets'],member:['My attendance','Scan QR','My plans','Workouts','Diets']};
function routeSlug(id){
  return ({Insight:'dashboard',Plans:'programs',Fees:'payments','Gate QR':'check-in-qr',Financials:'analytics'})[id]??id.toLowerCase().replaceAll(' ','-');
}
function viewURL(id){
  const url=new URL(location.href);
  url.searchParams.set('view',routeSlug(id));
  url.hash='';
  return url;
}
function viewFromURL(){
  const allowed=me.role==='owner'?[...views.owner,'Alerts','Workouts']:views[me.role];
  const requested=new URL(location.href).searchParams.get('view');
  const slug=requested==='memberships'?'programs':requested;
  return allowed.find(id=>routeSlug(id)===slug)??allowed[0];
}
const sharedLabels={Alerts:'Front desk',Fees:'Fee Collection',Plans:'Membership Plans','Gate QR':'Attendance QR'};
const ownerLabels={Insight:'Dashboard',Plans:'Programs',Fees:'Payments',Financials:'Analytics',Workouts:'Workout'};
const pageLabel=id=>(me.role==='owner'&&ownerLabels[id])||sharedLabels[id]||id;
const navIcons={
  Alerts:'<path d="M5 6h14M5 12h14M5 18h8"/><circle cx="19" cy="18" r="2"/>',
  Attendance:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  Insight:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  Members:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-6a4 4 0 0 1 4 4v2M16 4a3 3 0 0 1 0 6"/>',
  Plans:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5 16c0-3 6-3 6 0m3-6h4m-4 4h4"/>',
  Fees:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  'Gate QR':'<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="3" y="16" width="5" height="5" rx="1"/><path d="M3 12h5m4-9v5m0 4h5v5h4m-9 0v4m5 0h4m0-9v1"/>',
  Financials:'<path d="M4 3v17h17M8 15v-3m5 3V8m5 7V5"/>',
  Notifications:'<path d="M18 8a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8m-8 12h4"/>',
  Help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.2 2.5c-1 .5-1.5 1-1.5 2.5m0 3h.01"/>',
  Settings:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--nav-hover)"/><circle cx="15" cy="12" r="2" fill="var(--nav-hover)"/><circle cx="10" cy="17" r="2" fill="var(--nav-hover)"/>',
  Share:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.7l7.6-4.4m-7.6 7l7.6 4.4"/>'
};
const navIcon=id=>navIcons[id]?'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+navIcons[id]+'</svg>':'';
const option=(value,label,selected)=>'<option value="'+safe(value)+'" '+(selected===value?'selected':'')+'>'+safe(label)+'</option>';
const displayCurrencies=['USD','PKR','GBP','EUR','AED','SAR','CAD','AUD','INR'];
function currencyOptions(current){
  const existing=current&&!displayCurrencies.includes(current)?option(current,current,current):'';
  return existing+displayCurrencies.map(currency=>option(currency,currency,current)).join('');
}
function localDay(date=new Date()){
  if(me?.timezone){
    const parts=new Intl.DateTimeFormat('en',{timeZone:me.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
    return ['year','month','day'].map(type=>parts.find(part=>part.type===type).value).join('-');
  }
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function download(name,type,contents){
  const url=URL.createObjectURL(new Blob([contents],{type}));
  const link=document.createElement('a');
  link.href=url;
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function downloadCsv(name,headers,entries){
  const cell=x=>{
    const value=String(x??'');
    return '"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(value)?"'":'')+value.replace(/"/g,'""')+'"';
  };
  download(name,'text/csv;charset=utf-8',[headers,...entries].map(row=>row.map(cell).join(',')).join('\r\n'));
}
let financeDates;
let renderController;
function stopView(){
  renderController?.abort();
  if(gateTimer){clearInterval(gateTimer);gateTimer=null}
  if(scannerStream){scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null}
}
function showShell(){const logged=!!me;$('#setup').classList.add('hidden');$('#login').classList.toggle('hidden',logged);$('#workspace').classList.toggle('hidden',!logged);$('#loginFooter').classList.toggle('hidden',logged);$('#logout').classList.toggle('hidden',!logged);$('#identity').textContent=logged?me.role+' · '+me.email:'';$('#headerAvatar').textContent=logged?me.email.slice(0,1).toUpperCase():'';$('#headerAvatar').classList.toggle('hidden',!logged);$('#headerNotifications').classList.toggle('hidden',me?.role!=='owner');if(logged){view=viewFromURL();render({replaceURL:true});startOwnerNotifications()}else{stopOwnerNotifications();$('#sidebarPanel').close();stopView();financeDates=null}}
const request=api;
async function render({enrollMember=false,replaceURL=false,openGymSettings=false,reminderTarget=null,duesKind='overdue'}={}){
  if(new URL(location.href).searchParams.get('view')!==routeSlug(view)){
    const url=viewURL(view);
    if(replaceURL)history.replaceState(null,'',url);
    else history.pushState(null,'',url);
  }
  stopView();
  const {signal}=renderController=new AbortController();
  const api=async(url,method='GET',body)=>{
    signal.throwIfAborted();
    const result=await request(url,method,body,method==='GET'?signal:undefined);
    signal.throwIfAborted();
    return result;
  };
  let memberData;
  const navView=me.role==='owner'&&['Alerts','Workouts'].includes(view)?'Insight':view;
  notice('');
  renderSidebar(navView);
  const el=$('#content');
  el.innerHTML=`<div class="page-loading" role="status"><p>Loading ${safe(pageLabel(view))}…</p>
    <div class="page-loading-lines" aria-hidden="true"><i></i><i></i><i></i></div></div>`;
  try{
if(view==='Alerts'){
  const alerts=await api('/alerts');
  el.innerHTML='<div class="front-desk-header"><h1>Front desk</h1></div><section class="card front-desk-lookup" aria-label="Member lookup"><label for="frontDeskSearch">Find a member</label><input id="frontDeskSearch" type="search" autocomplete="off" placeholder="Name, phone, or member number"><div data-lookup-results></div></section><div id="frontDeskDues"></div>';
  bindFrontDeskLookup(el.querySelector('.front-desk-lookup'),api,signal);
  renderDuesWorklist($('#frontDeskDues'),alerts,{initialKind:duesKind});
}
if(view==='Financials'){
  const today=localDay();
  const dates=financeDates||{from:today.slice(0,7)+'-01',to:today};
  const [account,report,trends]=await Promise.all([api('/gym-account'),api('/financial-report?'+new URLSearchParams(dates)),api('/membership-trends').catch(()=>[])]);
  const money=value=>account.currency+' '+Number(value).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
  const totals=[['Revenue',report.revenue],['Expenses',report.expenses],['Net cash flow',report.net]];
  const expenseCategories=['Rent','Payroll','Utilities','Equipment','Marketing','Other'];
  const expenseTotals=new Map();
  for(const row of report.entries){
    if(row.type==='Expense')expenseTotals.set(row.category,(expenseTotals.get(row.category)||0)+Math.round(Number(row.amount)*100));
  }
  const categories=[...expenseTotals].sort((a,b)=>b[1]-a[1]);
  const points=financialPoints(report.entries,dates);
  const retentionPoints=monthlyChartPoints(trends.filter(row=>row.opening>0),row=>[
    100*row.retained/row.opening,100*(row.opening-row.retained)/row.opening
  ]);
  const formatRate=value=>value.toLocaleString(undefined,{maximumFractionDigits:1})+'%';
  el.innerHTML=`<div class="analytics">
    <div class="analytics-header">
      <h1>${safe(pageLabel(view))}</h1>
      <form id="financialDates" class="analytics-controls">
        <label>From<input type="date" name="from" value="${safe(dates.from)}" required></label>
        <label>Through<input type="date" name="to" value="${safe(dates.to)}" required></label>
        <button class="secondary">Apply date range</button>
        <button type="button" class="secondary" id="exportFinance">Export CSV</button>
      </form>
    </div>
    <div class="analytics-totals">
      ${totals.map(([label,value])=>`<section class="card analytics-total"><span>${label}</span><strong>${safe(money(value))}</strong></section>`).join('')}
    </div>
    <div class="analytics-grid">
      <section class="card analytics-breakdown">
        <div class="analytics-panel-head"><h2>Expenses by category</h2></div>
        ${renderExpenseBreakdown(categories,money)}
      </section>
      <section class="card analytics-activity">
        <div class="analytics-panel-head"><h2>Financial activity</h2></div>
        ${renderTrendChart('financial-activity','Financial activity in '+account.currency,points,[
          {label:'Revenue',format:money},
          {label:'Expenses',format:money}
        ],{minStep:.01,unit:account.currency,domain:'Reporting period'})}
      </section>
      <section class="card analytics-cashflow">
        <div class="analytics-panel-head"><h2>Net cash flow by period</h2></div>
        ${renderTrendChart('net-cash-flow','Net cash flow in '+account.currency,
          points.map(point=>({...point,values:[point.net]})),[{label:'Net cash flow',format:money}],{minStep:.01,unit:account.currency,domain:'Reporting period'})}
      </section>
    </div>
    <div class="analytics-membership">
      <section class="card analytics-retention">
        <h2>Retention and churn</h2>
        <p class="insight-period">Last 6 months</p>
        ${retentionPoints.length?renderTrendChart('retention-and-churn','Monthly retention and churn rates',retentionPoints,[
          {label:'Retention',format:formatRate},{label:'Churn',format:formatRate}
        ],{minStep:25,unit:'Share of opening members (%)',domain:'Month'}):
          '<p class="sub">Retention and churn will appear once a month starts with active memberships.</p>'}
        <details class="insight-disclosure retention-breakdown">
          <summary>Monthly breakdown</summary>
        <div class="insight-disclosure-body">
          <p class="insight-retention-hint">Rates use memberships active at the start of each month. Months without opening members have no rate.</p>
          <div class="analytics-table-wrap" tabindex="0" role="region" aria-label="Retention and churn"><table class="insight-table insight-retention">
            <thead><tr><th scope="col">Month</th><th scope="col">Opening members</th><th scope="col">Retained</th><th scope="col">Churned</th></tr></thead>
            <tbody>${trends.map(row=>`<tr><th scope="row">${safe(row.month)}</th><td>${row.opening}</td>
              <td>${row.opening?Math.round(row.retained/row.opening*100)+'%':'N/A'}</td>
              <td>${row.opening?row.opening-row.retained:'N/A'}</td></tr>`).join('')}</tbody>
          </table></div>
        </div>
        </details>
      </section>
      <section class="card"><h2>Monthly attendance</h2>
        ${renderTrendChart('monthly-attendance','Visits for the last six months',monthlyChartPoints(trends,row=>[Number(row.visits)]),[{label:'Attendance',format:chartVisitLabel}],{domain:'Month'})}
      </section>
      <section class="card"><h2>Membership growth</h2>
        ${renderTrendChart('membership-growth','New members for the last six months',monthlyChartPoints(trends,row=>[Number(row.joined)]),[{label:'New members',format:count=>count.toLocaleString()}],{unit:'Members',domain:'Month'})}
      </section>
    </div>
    <div class="analytics-ledger">
    <section class="card analytics-expense-form">
      <div class="analytics-panel-head"><h2>Record an expense</h2></div>
      <form id="expenseForm" class="form">
        <label>Date<input type="date" name="incurred_on" value="${today}" required></label>
        <label>Category<select name="category">${expenseCategories.map(value=>option(value,value)).join('')}</select></label>
        <label>Amount (${safe(account.currency)})<input type="number" name="amount" min=".01" max="100000000" step=".01" required></label>
        <label>Description<input name="description" maxlength="500"></label>
        <button class="primary">Record expense</button>
      </form>
    </section>
    <section class="card analytics-transactions">
      <div class="analytics-panel-head"><h2>Transactions</h2><span class="sub">${report.entries.length} recorded</span></div>
      ${report.entries.length?`<div class="analytics-table-wrap" role="region" aria-label="Transactions" tabindex="0"><table class="analytics-table">
        <thead><tr><th scope="col">Date</th><th scope="col">Type</th><th scope="col">Category</th><th scope="col">Description</th><th scope="col">Amount</th></tr></thead>
        <tbody>${report.entries.slice(0,100).map(row=>`<tr><td>${safe(row.date)}</td><td>${safe(row.type)}</td>
          <td>${safe(row.category)}</td><td>${safe(row.description||'None')}</td><td>${safe(money(row.amount))}</td></tr>`).join('')}</tbody>
      </table></div>`:'<p class="sub">No transactions in this period.</p>'}
      ${report.entries.length>100?`<p class="sub analytics-table-note">Showing 100 transactions. The CSV includes all ${report.entries.length}.</p>`:''}
    </section>
    </div>
  </div>`;
  $('#financialDates').onsubmit=e=>{
    e.preventDefault();
    const next=formData(e.currentTarget);
    if(next.to<next.from||Date.parse(next.to)-Date.parse(next.from)>365*86400000){notice('Choose a date range of up to one year.',true);return}
    financeDates=next;
    render();
  };
  $('#exportFinance').onclick=()=>downloadCsv('trainerx-financials-'+dates.from+'-'+dates.to+'.csv',
    ['date','type','category','description','amount','currency'],
    report.entries.map(r=>[r.date,r.type,r.category,r.description,r.amount,account.currency]));
  bind('expenseForm',data=>api('/expenses','POST',{...data,amount:Number(data.amount)}),{financial:true});
}
if(view==='Insight'){
  const attendanceTrendUrl='/attendance-trends';
  const accountRequest=api('/gym-account').catch(()=>null);
  const growthRequest=api('/membership-trends').catch(()=>null);
  const initialTrend=api(attendanceTrendUrl).catch(()=>null);
  const duesRequest=api('/alerts').catch(()=>null);
  const [report,insights,attendance]=await Promise.all([
    api('/report'),api('/business-insights'),api('/attendance').catch(()=>null)
  ]);
  signal.throwIfAborted();
  renderInsight(el,report,insights);
  void growthRequest.then(trends=>{
    if(signal.aborted)return;
    const panel=el.querySelector('#dashboardGrowthChart');
    panel.innerHTML=trends?renderTrendChart('dashboard-member-growth','New members by month',monthlyChartPoints(trends,row=>[Number(row.joined)]),
      [{label:'New members',format:count=>count.toLocaleString()}],{unit:'Members',domain:'Month'})
      :'<p class="sub">Member growth is temporarily unavailable.</p>';
  });
  const lookup=el.querySelector('#quickMemberSearch');
  const field=lookup.querySelector('input');
  const results=lookup.querySelector('[data-lookup-results]');
  bindFrontDeskLookup(lookup,api,signal);
  const showResults=()=>{results.hidden=!field.value.trim()};
  field.addEventListener('input',showResults);
  field.addEventListener('focus',showResults);
  lookup.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      field.focus();
      results.hidden=true;
    }
    if(event.key==='ArrowDown'&&event.target===field){
      showResults();
      const first=results.querySelector('button');
      if(first){event.preventDefault();first.focus()}
    }
  });
  void duesRequest.then(alerts=>{
    if(signal.aborted)return;
    const worklist=el.querySelector('#frontDeskDues');
    if(alerts){
      renderDuesWorklist(worklist,alerts,{dashboard:true});
      el.querySelector('[data-expiry-total]').textContent=alerts.filter(alert=>alert.kind==='expiry').length;
    }
    else worklist.textContent='Unable to load the dues worklist.';
  });
  startDashboardClock(el.querySelector('.dashboard-clock'),signal);
  const accountPanel=el.querySelector('#dashboardAccount');
  const trendPanel=el.querySelector('#weeklyAttendanceChart');
  let trendRequest=0;
  void accountRequest.then(account=>{
    if(signal.aborted)return;
    renderDashboardAccount(accountPanel,account,api,signal);
    if(openGymSettings){
      const details=accountPanel.querySelector('details');
      if(details)details.open=true;
      accountPanel.scrollIntoView({block:'nearest'});
      (details?.querySelector('summary')??accountPanel).focus();
    }
  });
  void initialTrend.then(trend=>{
    if(!signal.aborted&&trendRequest===0)trendPanel.innerHTML=renderWeeklyAttendance(trend);
  });
  renderDashboardCheckIn($('#dashboardCheckIn'),attendance,api,signal,report.active,async()=>{
    const request=++trendRequest;
    const trend=await api(attendanceTrendUrl);
    if(!signal.aborted&&request===trendRequest)trendPanel.innerHTML=renderWeeklyAttendance(trend);
  });
}
if(view==='Gyms'){const gyms=await api('/gyms');el.innerHTML='<h1>Gym management</h1><div data-gym-ledger></div><h2>Manage gym accounts</h2><div class="card">'+rows(gyms,g=>'<div class="item" id="manage-gym-'+safe(g.id)+'"><strong>'+safe(g.name)+'</strong><p>'+safe(g.owner_email||'No owner')+' · '+safe(g.currency)+'</p><form class="row" data-reset-gym="'+safe(g.id)+'"><label style="flex:1;min-width:210px">New owner password<input type="password" name="password" minlength="12" maxlength="128" autocomplete="new-password" placeholder="12+ characters" required></label><button class="secondary" type="submit">Reset owner password</button></form>'+subscriptionForm(g)+'</div>')+'</div><h2>Add gym</h2>'+addGymForm;bind('gymForm',data=>api('/gyms','POST',data));el.querySelectorAll('[data-reset-gym]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const gym=gyms.find(g=>g.id===form.dataset.resetGym);if(!confirm('Reset the owner password for '+gym.name+'? Existing owner sessions will be signed out.'))return;try{await api('/gyms/'+encodeURIComponent(gym.id)+'/reset-owner-password','POST',{password:form.elements.password.value});form.reset();notice('Owner password reset. Sign in with the new password.')}catch(err){notice(err.message,true)}}));el.querySelectorAll('[data-subscription]').forEach(node=>bindForm(node,data=>
    api('/gyms/'+node.dataset.subscription+'/subscription','PATCH',{plan:data.plan,paid_through:data.paid_through||null,active:data.active==='true'})));
    el.querySelectorAll('[data-start-trial]').forEach(b=>b.onclick=async()=>{const input=prompt('Trial days (7 to 30)','30');if(input===null)return;try{const r=await api('/gyms/'+b.dataset.startTrial+'/trial','POST',{days:Number(input)});notice('Trial ends '+r.trial_until);location.reload()}catch(e){notice(e.message,true)}});
    el.querySelectorAll('[data-confirm-payment]').forEach(button => {
      button.onclick = async () => {
        const gym = gyms.find(entry => entry.id === button.dataset.confirmPayment);
        const plan = prompt('Plan: Starter, Growth or Pro','Growth');
        if (plan === null) return;
        const amount = prompt('Confirmed amount received');
        if (amount === null) return;
        const method = prompt('Payment method: cash, bank_transfer, jazzcash, easypaisa, nayapay, sadapay, wise, boa, online_payment','bank_transfer');
        if (method === null) return;
        const reference = prompt('Unique payment reference');
        if (reference === null) return;
        const paid_through = prompt('Paid through (YYYY-MM-DD)');
        if (paid_through === null || !confirm('Confirm that payment has been received?')) return;
        button.disabled = true;
        try {
          const receipt = await api('/gyms/'+encodeURIComponent(gym.id)+'/subscription-payments','POST',{
            plan,amount:Number(amount),method,reference,paid_through
          });
          notice('Payment recorded. Receipt and paid invoice ready.');
          showSubscriptionReceipts(gym,[receipt],{confirmed:true,onClose:() => void render()});
        } catch (error) {
          notice(error.message,true);
        } finally {
          button.disabled = false;
        }
      };
    });
    renderGymLedger(el.querySelector('[data-gym-ledger]'), gyms, api);
    el.querySelectorAll('[data-payment-history]').forEach(button => {
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          const gym = gyms.find(entry => entry.id === button.dataset.paymentHistory);
          const receipts = await api('/gyms/' + encodeURIComponent(gym.id) + '/subscription-payments');
          showSubscriptionReceipts(gym, receipts);
        } catch (error) {
          notice(error.message, true);
        } finally {
          button.disabled = false;
        }
      });
    });
    const enquiriesPanel = document.createElement('section');
    enquiriesPanel.innerHTML = '<h2>Trial and demo requests</h2><div class="card" data-enquiries>Loading requests…</div>';
    el.append(enquiriesPanel);
    const enquiriesList = enquiriesPanel.querySelector('[data-enquiries]');
    void api('/platform-enquiries').then(enquiries => {
      enquiriesList.innerHTML = enquiries.length ? enquiries.map(request =>
        '<div class="item"><strong>'+safe(request.gym_name)+'</strong><p>'+
        safe(request.kind === 'trial' ? 'Free trial' : 'Demo')+' · '+safe(request.contact_name)+' · '+
        safe(request.email)+' · '+safe(new Date(request.created_at).toLocaleDateString())+
        (request.member_count === null ? '' : ' · '+safe(request.member_count)+' members')+'</p></div>'
      ).join('') : 'No requests yet.';
    }).catch(() => {enquiriesList.textContent = 'Requests are temporarily unavailable.';});
}

if(view==='Plans'){
  const plans=await api('/plans');
  const templates=[
    ['Fitness Clubs','M8 8v8m8-8v8M5 9v6m14-6v6M8 12h8'],
    ['Multi-Sport Facilities','M4 5h16v14H4zM12 5v14m-8-7h16'],
    ['Swimming Clubs','M3 16c2 0 2-2 4-2s2 2 5 2 3-2 5-2 2 2 4 2M3 20c2 0 2-2 4-2s2 2 5 2 3-2 5-2 2 2 4 2m-9-7 3-4 3 1M7 7h.01'],
    ['Sports Clubs','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM4 9c4 1 7 5 7 12m9-6c-5 0-9-4-9-12'],
    ['CrossFit Gyms','M13 3l-7 11h5l-1 7 8-11h-5z'],
    ['Yoga Studios','M12 21C5 21 3 16 3 11c5 0 9 3 9 10zm0 0c7 0 9-5 9-10-5 0-9 3-9 10zm-4-8c0-4 2-7 4-9 2 2 4 5 4 9'],
    ['Zumba Clubs','M9 18V6l11-2v12M9 18c0 2-5 3-5 1s5-3 5-1zm11-2c0 2-5 3-5 1s5-3 5-1z']
  ];
  const templateButtons=templates.map(([label,icon])=>`<button type="button" class="secondary" data-plan-template="${safe(label)}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${safe(label)}</button>`).join('');
  el.innerHTML=pageHeading(pageLabel(view),'Create and manage the plans offered to your members.')+
    `<section class="card" aria-labelledby="planTemplatesHeading" aria-describedby="planTemplatesHelp">
      <div class="plan-template-header">
        <h2 id="planTemplatesHeading">Facilities</h2>
        <p id="planTemplatesHelp">Choose a facility type to prefill the plan name, then set the duration and fee.</p>
      </div>
      <div class="plan-templates">${templateButtons}</div>
    </section>`+
    form([['name','Plan name'],['months','Duration (months)','number','min="1" max="120" required'],['price','Fee (PKR)','number','min="0" step="0.01" required']],'planForm','Create plan')+
    '<div class="card"><h2>Available plans</h2>'+rows(plans,x=>'<div class="item"><strong>'+safe(x.name)+'</strong><p>'+safe(x.months)+' months · PKR '+safe(x.price)+'</p></div>')+'</div>';
  const planForm=$('#planForm');
  el.querySelectorAll('[data-plan-template]').forEach(button=>button.onclick=()=>{
    planForm.elements.name.value=button.dataset.planTemplate+' Membership';
    planForm.elements.months.focus();
  });
  bind('planForm',async d=>api('/plans','POST',{...d,months:Number(d.months),price:Number(d.price)}));
}

if(view==='Members'){
const canCreate=['owner','reception'].includes(me.role);
const [m,trainers,plans,memberships]=await Promise.all([
  api('/members?attendance_summary=1'),
  canCreate?api('/trainers'):[],
  canCreate?api('/plans'):[],
  canCreate?api('/memberships'):[]
]);
memberData={members:m,plans,memberships};
const enrollmentPlans=plans;
const today=localDay();const status=x=>!x.active?'Inactive':x.cancelled_on?'Cancelled':!x.ends_on?'No Plan':String(x.starts_on).slice(0,10)>today?'Upcoming':String(x.ends_on).slice(0,10)<today?'Expired':x.frozen?'Frozen':'Active';const active=m.filter(x=>status(x)==='Active').length,expired=m.filter(x=>status(x)==='Expired').length;const urgent=m.filter(x=>x.active&&!x.cancelled_on&&x.ends_on&&String(x.ends_on).slice(0,10)<=new Date(Date.now()+7*86400000).toISOString().slice(0,10));el.innerHTML='<div class="row" style="justify-content:space-between"><div><h1>'+safe(pageLabel(view))+'</h1><p>Manage members, memberships and renewals.</p></div>'+(canCreate?'<button id="addMember" class="primary" aria-expanded="false" aria-controls="enrollWrap">+ Add Member</button>':'')+'</div><div class="member-mini"><div class="card"><span class="sub">Total</span><strong>'+m.length+'</strong></div><div class="card"><span class="sub">Active</span><strong id="memberActiveTotal">'+active+'</strong></div><div class="card"><span class="sub">Expired</span><strong>'+expired+'</strong></div></div>'+(canCreate?'<div class="member-form-wrap" id="enrollWrap"><form id="memberForm" class="card form"><label>Member ID<input value="Automatically generated" disabled></label><label>Join Date<input name="joined_on" type="date" required></label><label>Full Name<input name="full_name" maxlength="150" required></label><label>Phone<input name="phone" type="tel" maxlength="40" required></label><label>Age<input name="age" type="number" min="1" max="120" required></label><label>Email<input name="email" type="email" required></label><label>Address<input name="residential_address" maxlength="500" required></label><label>Plan<select name="plan_id" required><option value="">Select plan</option>'+enrollmentPlans.map(p=>'<option value="'+safe(p.id)+'">'+safe(p.name)+' · '+safe(p.months)+' mo · '+safe(p.price)+' PKR</option>').join('')+'</select></label><label>Fee (PKR)<input name="amount" type="number" readonly required></label><label>Duration (months)<input name="membership_months" type="number" min="1" max="120" step="1" required placeholder="Enter months"></label><label>Trainer<select name="trainer_id"><option value="">Unassigned / General Training</option>'+trainers.map(t=>'<option value="'+safe(t.id)+'">'+safe(t.email)+'</option>').join('')+'</select></label><button class="primary" type="submit" >Enroll Member</button></form></div>':'')+'<div class="member-toolbar"><div class="member-search-field"><label for="memberSearch">Find a member</label><input id="memberSearch" type="search" autocomplete="off" placeholder="Name, phone, member number, or email"></div><select id="memberFilter" aria-label="Membership status"><option value="All">All statuses</option><option>Active</option><option>Expired</option><option>Inactive</option><option>Cancelled</option><option>Frozen</option><option>Upcoming</option><option>No Plan</option></select><button class="secondary" id="exportMembers">Export CSV</button></div><div id="memberList"></div>'+'<section class="card" id="memberAttention"><h2>Needs attention · '+urgent.length+'</h2>'+(urgent.length?urgent.map(x=>'<div class="item row" style="justify-content:space-between"><div><b>'+safe(x.full_name||x.email)+'</b><p>Membership ends '+safe(String(x.ends_on).slice(0,10))+'</p></div>'+(canCreate?'<button class="secondary" data-renew="'+safe(x.id)+'">Renew</button>':'')+'</div>').join(''):'<p>No memberships expiring within 7 days.</p>')+'</section>';const termDate=value=>value?String(value).slice(0,10):'N/A';
const workspace=document.createElement('div');
workspace.className='members-workspace';
workspace.append(...el.childNodes);
el.append(workspace);
workspace.firstElementChild.classList.add('members-heading');
workspace.firstElementChild.querySelector('p')?.remove();
const heading=workspace.querySelector('.members-heading');
const back=document.createElement('button');
back.type='button';
back.className='secondary members-back';
back.setAttribute('aria-label','Back to overview');
back.textContent='←';
heading.querySelector('h1').before(back);
back.onclick=()=>{view=me.role==='owner'?'Insight':'Alerts';void render()};
const filtersButton=document.createElement('button');
filtersButton.type='button';
filtersButton.className='secondary members-filter-button';
filtersButton.textContent='Filters';
const addMemberButton=heading.querySelector('#addMember');
if(addMemberButton)addMemberButton.before(filtersButton);
else heading.append(filtersButton);
filtersButton.setAttribute('aria-controls','memberAdvancedFilters');
filtersButton.setAttribute('aria-expanded','false');
const overview=workspace.querySelector('.member-mini');
const finance=me.role==='owner'?'<section class="member-hero-card" id="membersRevenue"><h2>Monthly revenue</h2><p class="sub">Loading collections…</p></section>':'';
const dateAt=offset=>{
  const date=new Date(today+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()+offset);
  return date.toISOString().slice(0,10);
};
const eligible=m.filter(member=>member.active&&!member.cancelled_on&&member.ends_on);
const endingWithin=days=>eligible.filter(member=>member.ends_on>=today&&member.ends_on<=dateAt(days)).length;
const months=Array.from({length:4},(_,offset)=>{
  const date=new Date(today.slice(0,7)+'-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset);
  const prefix=date.toISOString().slice(0,7);
  return {label:new Intl.DateTimeFormat(undefined,{month:'short',timeZone:'UTC'}).format(date),
    members:eligible.filter(member=>member.ends_on>=today&&member.ends_on.startsWith(prefix))};
});
const maxExpiring=Math.max(1,...months.map(month=>month.members.length));
const average=m.length?m.reduce((sum,member)=>sum+Number(member.attended||0),0)*7/(30*m.length):0;
overview.className='members-heroes'+(finance?'':' members-heroes-single');
overview.innerHTML=`<section class="member-hero-card">
  <div class="members-hero-stats">
    <div><span>Expiring this week</span><strong>${endingWithin(7)}</strong></div>
    <div><span>Expiring in 30 days</span><strong>${endingWithin(30)}</strong></div>
    <div><span>Average weekly visits</span><strong>${average.toFixed(1)}</strong></div>
  </div>
  <div class="members-timeline" aria-label="Upcoming membership expiries by month">
    ${months.map(({label,members})=>`<div><span>${safe(label)} · ${members.length}</span><progress aria-label="${safe(label)} expiries" value="${members.length}" max="${maxExpiring}"></progress>
      <div class="members-timeline-avatars">${members.slice(0,5).map(member=>`<span class="member-avatar" title="${safe(member.full_name||member.email)}">${safe(memberInitials(member.full_name||member.email))}</span>`).join('')}</div></div>`).join('')}
  </div></section>${finance}`;
if(finance)void api('/financial-report?'+new URLSearchParams({from:today.slice(0,7)+'-01',to:today,summary:'payments'})).then(report=>{
  if(signal.aborted)return;
  const panel=$('#membersRevenue');
  const currency=m[0]?.currency||me.currency||'PKR';
  const methods=[['cash','Cash'],['bank_transfer','Bank transfer'],['digital','Digital payments']];
  const digital=Object.entries(report.methods).reduce((sum,[method,total])=>['cash','bank_transfer'].includes(method)?sum:sum+total,0);
  panel.innerHTML=`<h2>Monthly revenue</h2><strong class="members-revenue-value">${safe(memberMoney({currency},report.revenue))}</strong>
    <div class="members-payment-methods">${methods.map(([id,label])=>{
      const total=id==='digital'?digital:report.methods[id]??0;
      return `<div><span>${label}</span><strong>${safe(memberMoney({currency},total))}</strong></div>`;
    }).join('')}</div><button class="secondary" type="button">Collect payment</button>`;
  panel.querySelector('button').onclick=()=>{view='Fees';void render()};
}).catch(()=>{if(!signal.aborted)$('#membersRevenue').querySelector('p').textContent='Monthly revenue is unavailable.'});
const hasCurrentTerm=member=>member.membership_id&&!member.cancelled_on&&termDate(member.ends_on)>=today;
const expandedMembers=new Set();
const renderMemberCardDetails=member=>{
  const info=[
    ['Age',member.age],
    ['Weight',member.weight_kg==null?null:Number(member.weight_kg)+' kg'],
    ['Attendance code',member.attendance_code],
    ['Phone number',member.phone],
    ['Emergency contact',member.emergency_name],
    ['Emergency phone',member.emergency_phone],
    ['Email address',member.email],
    ['Plan',member.plan],
    ['Membership ends',member.cancelled_on?'Cancelled '+termDate(member.cancelled_on):termDate(member.ends_on)],
    ['Address',member.residential_address]
  ];
  return `<dl class="member-card-attendance" aria-label="Attendance for the last 30 calendar days">
      <div><dt>Days attended</dt><dd>${safe(member.attended)}</dd></div>
      <div><dt>Days skipped</dt><dd>${safe(member.skipped)}</dd></div>
    </dl>
    <dl class="member-card-info">${info.map(([label,value])=>`<div><dt>${label}</dt><dd>${safe(value||'N/A')}</dd></div>`).join('')}</dl>
    <div class="member-card-actions">
      <button type="button" class="secondary" data-member-action="profile">Edit profile</button>
      ${canCreate?`<button type="button" class="secondary" data-member-action="renew">Renew plan</button>
      ${hasCurrentTerm(member)?`<button type="button" class="secondary" data-member-action="change">Upgrade</button>
      <button type="button" class="secondary member-cancel" data-member-action="cancel">Cancel membership</button>`:''}`:''}
    </div>
    ${canCreate?`<details class="member-card-records"><summary>Payments, balance &amp; reminders</summary><div data-member-records></div></details>`:''}`;
};
const memberCard=member=>{
  const name=member.full_name||member.email;
  const state=status(member);
  const frozen=state==='Frozen';
  const canToggleFreeze=canCreate&&(state==='Active'||frozen);
  const statusClass='member-status '+(state==='Active'?'':state==='Expired'?'expired':'inactive');
  const expanded=expandedMembers.has(member.id);
  const bodyId='member-body-'+member.id;
  return `<tbody data-card-member="${safe(member.id)}">
    <tr class="member-directory-row" data-member-status="${safe(state)}">
      <th scope="row"><div class="member-person">
        <span class="member-avatar" aria-hidden="true">${safe(memberInitials(name))}</span>
        <div><button type="button" class="member-select" data-member-action="select">${safe(name)}</button><span class="sub">#${safe(member.membership_no||'N/A')}</span></div>
      </div></th>
      <td><span class="member-plan-tag">${safe(member.plan||'Not assigned')}</span></td>
      <td>${canToggleFreeze?`<button type="button" class="${statusClass}" data-member-action="freeze"
          aria-label="${safe((frozen?'Frozen. Unfreeze ':'Active. Freeze ')+name)}"
          title="${frozen?'Unfreeze member':'Freeze member'}">${safe(state)}</button>`:
          `<span class="${statusClass}">${safe(state)}</span>`}</td>
      <td>${safe(termDate(member.ends_on))}</td>
      <td><strong data-member-balance>${safe(memberMoney(member,member.balance_due))}</strong></td>
      <td><div class="member-directory-actions">
        <button type="button" class="secondary" data-member-action="payment">Payments</button>
        <button type="button" class="secondary" data-member-action="toggle"
          aria-controls="${safe(bodyId)}" aria-expanded="${expanded}" aria-label="Details for ${safe(name)}">Details</button>
      </div></td>
    </tr>
    <tr class="member-directory-detail"><td colspan="6">
    <div class="member-card-body" id="${safe(bodyId)}" ${expanded?'':'hidden'}>${expanded?renderMemberCardDetails(member):''}</div>
    </td></tr>
  </tbody>`;
};
const memberDetail=document.createElement('section');
memberDetail.id='memberDetail';
memberDetail.setAttribute('aria-label','Manage member');
let selectedMemberId;
let previewMemberId=reminderTarget?.member_id;
function renderMemberPreview(member){
  previewMemberId=member?.id;
  memberList.querySelectorAll('[data-card-member]').forEach(row=>{
    const selected=row.dataset.cardMember===previewMemberId;
    row.toggleAttribute('data-member-selected',selected);
    row.querySelector('.member-select').setAttribute('aria-pressed',String(selected));
  });
  if(!member){preview.innerHTML='<p>Select a member to see their profile.</p>';return}
  const name=member.full_name||member.email;
  preview.innerHTML=`<div class="members-preview-header">
    <span class="member-avatar" aria-hidden="true">${safe(memberInitials(name))}</span>
    <div><span class="sub">Member profile #${safe(member.membership_no||'N/A')}</span><h2>${safe(name)}</h2></div>
    <span class="badge">${safe(status(member))}</span>
  </div>
  <div class="members-preview-facts">
    <section><span>Membership</span><strong>${safe(member.plan||'No plan')}</strong></section>
    <section><span>Trainer</span><strong>${safe(member.trainer_email||'Unassigned')}</strong></section>
    <section><span>Expiry date</span><strong>${safe(termDate(member.ends_on))}</strong></section>
  </div>
  <div class="members-preview-footer"><div><span>Balance due</span><strong data-preview-balance>${safe(memberMoney(member,member.balance_due))}</strong></div>
    <div class="row"><button type="button" class="secondary" data-preview-action="profile">Edit profile</button>
    <button type="button" class="secondary" data-preview-action="payment">Payments</button>
    <button type="button" class="primary" data-preview-action="renew">Renew now</button></div></div>`;
}
const matchesMemberStatus=(member,filter)=>filter==='Pending'?Number(member.balance_due)>0:filter==='All'||status(member)===filter||(filter==='Inactive'&&status(member)==='Frozen');
const list=()=>{
  const q=$('#memberSearch').value.toLowerCase().trim(),filter=$('#memberFilter').value;
  const plan=$('#memberPlanFilter').value;
  const trainer=trainerFilter.value,from=expiryFrom.value,through=expiryThrough.value;
  const shown=m.filter(x=>matchesMemberStatus(x,filter)&&(!plan||plan===x.plan)&&(!trainer||trainer===x.trainer_id)&&
    (!from||x.ends_on&&x.ends_on>=from)&&(!through||x.ends_on&&x.ends_on<=through)&&matchesMemberQuery(x,q));
  filterCount.textContent=[q,filter!=='All',plan,trainer,from,through].filter(Boolean).length;
  memberList.innerHTML=shown.length?`<div class="card member-directory" role="region" aria-label="Member directory" tabindex="0">
    <table><thead><tr><th scope="col">Member</th><th scope="col">Plan</th><th scope="col">Status</th>
      <th scope="col">Expiry date</th><th scope="col">Balance</th><th scope="col">Actions</th></tr></thead>${shown.map(memberCard).join('')}</table>
    </div>`:'<p>No members match your filters.</p>';
  memberFilters.querySelectorAll('[data-member-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.memberFilter===filter)));
  if(selectedMemberId){
    const selected=memberList.querySelector('[data-card-member="'+CSS.escape(selectedMemberId)+'"]');
    if(selected)selected.querySelector('.member-card-body').append(memberDetail);
    else{selectedMemberId=null;memberDetail.replaceChildren()}
  }
  renderMemberPreview(shown.find(member=>member.id===previewMemberId)||shown[0]);
};
const memberList=$('#memberList');
const roster=document.createElement('section');
roster.className='members-roster';
roster.setAttribute('aria-label','Members and profile');
roster.innerHTML='<div class="members-roster-tabs"></div><div class="members-roster-layout"><aside class="members-preview" aria-label="Selected member"></aside></div>';
memberList.before(roster);
roster.after(overview);
const preview=roster.querySelector('.members-preview');
preview.before(memberList);
preview.onclick=event=>{
  const action=event.target.closest('[data-preview-action]')?.dataset.previewAction;
  if(!action||!previewMemberId)return;
  const card=memberList.querySelector('[data-card-member="'+CSS.escape(previewMemberId)+'"]');
  if(action==='renew'){window.openRenewalFor(previewMemberId);return}
  if(action==='profile'&&card.querySelector('[data-member-action="toggle"]').getAttribute('aria-expanded')==='false')
    card.querySelector('[data-member-action="toggle"]').click();
  card.querySelector('[data-member-action="'+action+'"]')?.click();
};
const memberFilters=document.createElement('div');
memberFilters.className='member-filter-pills';
memberFilters.setAttribute('role','group');
memberFilters.setAttribute('aria-label','Quick membership filters');
memberFilters.innerHTML=[['All','All members'],['Pending','Pending '+m.filter(member=>Number(member.balance_due)>0).length],['Expired','Expired '+m.filter(member=>status(member)==='Expired').length]].map(([id,label])=>
  `<button class="secondary" type="button" data-member-filter="${id}">${label}</button>`).join('');
const planFilter=document.createElement('select');
planFilter.id='memberPlanFilter';
planFilter.setAttribute('aria-label','Filter by plan');
planFilter.innerHTML='<option value="">All plans</option>'+[...new Set(m.map(member=>member.plan).filter(Boolean))].sort().map(plan=>option(plan,plan)).join('');
const toolbar=el.querySelector('.member-toolbar');
roster.querySelector('.members-roster-tabs').append(memberFilters);
$('#memberFilter').insertAdjacentHTML('beforeend','<option value="Pending">Pending payment</option>');
const searchField=toolbar.querySelector('.member-search-field');
const statusFilter=toolbar.querySelector('#memberFilter');
const exportButton=toolbar.querySelector('#exportMembers');
toolbar.insertAdjacentHTML('afterbegin',`<div class="member-toolbar-header"><span class="members-filter-count">Active filters <b id="memberFilterCount">0</b></span></div>
  <div class="member-toolbar-fields hidden" id="memberAdvancedFilters">
    <label>Trainer<select id="memberTrainerFilter"><option value="">All trainers</option>${trainers.map(trainer=>option(trainer.id,trainer.email)).join('')}</select></label>
    <label>Expiry from<input type="date" id="memberExpiryFrom"></label>
    <label>Expiry through<input type="date" id="memberExpiryThrough"></label>
    <label data-plan-field>Plan</label>
    <label data-status-field>Status</label>
  </div>`);
toolbar.querySelector('.member-toolbar-header').append(exportButton);
toolbar.querySelector('.member-toolbar-header').prepend(searchField);
filtersButton.onclick=()=>{
  const fields=$('#memberAdvancedFilters');
  const expanded=!fields.classList.toggle('hidden');
  filtersButton.setAttribute('aria-expanded',String(expanded));
  if(expanded)fields.querySelector('select').focus();
};
toolbar.querySelector('[data-plan-field]').append(planFilter);
toolbar.querySelector('[data-status-field]').append(statusFilter);
const trainerFilter=$('#memberTrainerFilter'),expiryFrom=$('#memberExpiryFrom'),expiryThrough=$('#memberExpiryThrough'),filterCount=$('#memberFilterCount');
for(const control of [trainerFilter,expiryFrom,expiryThrough])control.onchange=list;
planFilter.onchange=list;
memberFilters.onclick=event=>{
  const button=event.target.closest('[data-member-filter]');
  if(!button)return;
  $('#memberFilter').value=button.dataset.memberFilter;
  list();
};
memberList.addEventListener('click',async event=>{
  const button=event.target.closest('[data-member-action]');
  if(!button)return;
  const card=button.closest('[data-card-member]');
  const member=m.find(item=>item.id===card.dataset.cardMember);
  if(previewMemberId!==member.id)renderMemberPreview(member);
  switch(button.dataset.memberAction){
    case 'select':
      renderMemberPreview(member);
      if(matchMedia('(max-width: 780px)').matches)preview.scrollIntoView({block:'nearest'});
      return;
    case 'toggle': {
      const expanded=!expandedMembers.has(member.id);
      if(expanded)expandedMembers.add(member.id);
      else expandedMembers.delete(member.id);
      button.setAttribute('aria-expanded',String(expanded));
      const body=card.querySelector('.member-card-body');
      if(expanded&&!body.hasChildNodes())body.innerHTML=renderMemberCardDetails(member);
      body.hidden=!expanded;
      return;
    }
    case 'payment': {
      const toggle=card.querySelector('[data-member-action="toggle"]');
      if(toggle.getAttribute('aria-expanded')==='false')toggle.click();
      const details=card.querySelector('.member-card-records');
      details.open=true;
      details.querySelector('summary').focus();
      return;
    }
    case 'profile':return showMember(member,button);
    case 'freeze': {
      const frozen=!member.frozen;
      button.disabled=true;
      try{
        await api('/members/'+encodeURIComponent(member.id)+'/freeze','PATCH',{frozen});
        member.frozen=frozen;
        list();
        const nextButton=memberList.querySelector('[data-card-member="'+CSS.escape(member.id)+'"] button.member-status');
        (nextButton||$('#memberFilter')).focus({preventScroll:true});
        notice(frozen?'Member frozen. Attendance access paused.':'Member unfrozen. Attendance access restored.');
      }catch(error){if(!signal.aborted)notice(error.message,true)}
      finally{button.disabled=false}
      return;
    }
    case 'renew':return window.openRenewalFor(member.id);
    case 'change':return showMember(member,button,'Memberships',member.membership_id);
    case 'cancel':
      if(!confirm('Cancel '+(member.full_name||member.email)+'’s '+member.plan+' membership? Access from this plan ends immediately. Existing fees and payments stay on record.'))return;
      button.disabled=true;
      try{
        await api('/memberships/'+encodeURIComponent(member.membership_id)+'/cancel','POST');
        await render();
        if(view==='Members')notice('Membership cancelled');
      }catch(error){
        if(!signal.aborted)notice(error.message,true);
      }finally{button.disabled=false}
  }
});
memberList.addEventListener('toggle',async event=>{
  const details=event.target;
  if(!details.matches('.member-card-records')||!details.open||details.dataset.loaded)return;
  const panel=details.querySelector('[data-member-records]');
  const member=m.find(item=>item.id===details.closest('[data-card-member]').dataset.cardMember);
  details.dataset.loaded='true';
  panel.textContent='Loading payment history…';
  try{
    await renderMemberPayments(panel,member,api,signal);
  }catch(error){
    if(signal.aborted)return;
    delete details.dataset.loaded;
    panel.textContent=error.message+' Close and reopen to retry.';
  }
},true);
let historyRequest=0;const showMember=async (x,trigger,initialTab='Details',editMembershipId)=>{if(!x)return;const requestId=++historyRequest;let h;try{h=await api('/members/'+encodeURIComponent(x.id)+'/history')}catch(err){if(!signal.aborted&&requestId===historyRequest)notice(err.message,true);return}if(requestId!==historyRequest||!trigger.isConnected)return;
const d=memberDetail;
selectedMemberId=x.id;
trigger.closest('.member-card-body').append(d);
const tabs=['Details','Memberships','Attendance','Notes',...(canCreate?['Access & reminders']:[])];
const attendedDays=new Set(h.attendance.map(entry=>entry.attended_on));
const streakDate=new Date(today+'T12:00:00Z');
if(!attendedDays.has(today))streakDate.setUTCDate(streakDate.getUTCDate()-1);
let streak=0;
while(attendedDays.has(streakDate.toISOString().slice(0,10))){
  streak++;
  streakDate.setUTCDate(streakDate.getUTCDate()-1);
}
d.innerHTML=`<div class="member-profile-header">
  <div class="member-person"><span class="member-avatar" aria-hidden="true">${safe(memberInitials(x.full_name||x.email))}</span><div><h3>${safe(x.full_name||x.email)}</h3><span class="sub">Member #${safe(x.membership_no||'N/A')}</span></div></div>
  <div class="member-profile-actions">${canCreate?'<button class="primary" type="button" id="profileRenew">Renew plan</button>':''}${memberContactLink(x)}<button class="secondary" id="closeMember">Close</button></div>
  </div><div class="member-profile-metrics"><section><span>Membership</span><strong>${safe(x.plan||'No plan')}</strong><small>Ends ${safe(termDate(x.ends_on))}</small></section>
  <section><span>Attendance streak</span><strong>${streak}${streak===60?'+':''} ${streak===1?'day':'days'}</strong><small>Consecutive attendance days</small></section></div>
  <div class="member-tabs">${tabs.map(t=>'<button data-tab="'+t+'">'+t+'</button>').join('')}</div><div id="memberTabContent"></div>`;
if(canCreate)$('#profileRenew').onclick=()=>window.openRenewalFor(x.id);
$('#closeMember').onclick=()=>{
  historyRequest++;
  selectedMemberId=null;
  const action=d.closest('[data-card-member]').querySelector('[data-member-action="'+trigger.dataset.memberAction+'"]');
  d.remove();
  d.replaceChildren();
  action?.focus();
};
const renderTab=t=>{d.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));const content=$('#memberTabContent');if(t==='Details'){content.innerHTML=canCreate?'<form id="editMemberForm" class="form"><label>Name<input name="full_name" required maxlength="150" value="'+safe(x.full_name||'')+'"></label><label>Phone<input name="phone" maxlength="40" value="'+safe(x.phone||'')+'"></label><label>Age<input name="age" type="number" min="1" max="120" value="'+safe(x.age||'')+'"></label><label>Weight (kg)<input name="weight_kg" type="number" min="0.1" max="500" step="0.1" value="'+safe(x.weight_kg??'')+'"></label><label>Address<input name="residential_address" maxlength="500" value="'+safe(x.residential_address||'')+'"></label><label>Trainer<select name="trainer_id"><option value="">Unassigned</option>'+trainers.map(t=>'<option value="'+safe(t.id)+'" '+(x.trainer_id===t.id?'selected':'')+'>'+safe(t.email)+'</option>').join('')+'</select></label><label>Emergency Name<input name="emergency_name" maxlength="150" value="'+safe(x.emergency_name||'')+'"></label><label>Emergency Phone<input name="emergency_phone" maxlength="150" value="'+safe(x.emergency_phone||'')+'"></label><button class="primary" type="submit">Save Changes</button></form>':'<p class="sub">Member details are shown above.</p>';if(canCreate){$('#editMemberForm').onsubmit=async e=>{e.preventDefault();try{const data=formData(e.target);if(data.age==='')delete data.age;else data.age=Number(data.age);data.weight_kg=data.weight_kg===''?null:Number(data.weight_kg);const saved=await api('/members/'+encodeURIComponent(x.id),'PATCH',data);Object.assign(x,saved,{joined_on:x.joined_on});notice('Member updated');renderTab('Details');list()}catch(err){notice(err.message,true)}}}}else if(t==='Memberships'){content.innerHTML=rows(h.memberships,v=>'<div class="item" tabindex="-1" data-membership-card="'+safe(v.id)+'"><b>'+safe(v.plan)+(v.cancelled_on?' · Cancelled':'')+'</b><p>'+safe(String(v.starts_on).slice(0,10))+' → '+safe(String(v.ends_on).slice(0,10))+' · PKR '+safe(v.price)+'</p>'+(canCreate&&!v.cancelled_on?'<button class="secondary" data-edit-membership="'+safe(v.id)+'">Edit membership</button>':'')+'</div>')+(canCreate?'<button class="secondary" id="renewMember">Renew / Change Plan</button>':'');if(canCreate){$('#renewMember').onclick=()=>window.openRenewalFor(x.id);content.querySelectorAll('[data-edit-membership]').forEach(button=>button.onclick=async()=>{const v=h.memberships.find(item=>item.id===button.dataset.editMembership);const plans=enrollmentPlans;const current=plans.find(p=>p.id===v.plan_id);content.innerHTML='<form id="editMembershipForm" class="form"><h3>Edit existing membership</h3><label>Plan<select name="plan_id" required>'+plans.map(p=>'<option value="'+safe(p.id)+'" '+(p.id===v.plan_id?'selected':'')+'>'+safe(p.name)+'</option>').join('')+'</select></label><label>Start date<input name="starts_on" type="date" value="'+safe(String(v.starts_on).slice(0,10))+'" required></label><label>Duration (months)<input name="months" type="number" min="1" max="120" required></label><label>Total fee (PKR)<input id="editMembershipTotal" readonly></label><button class="primary" type="submit">Save membership changes</button><button class="secondary" type="button" id="cancelMembershipEdit">Cancel</button></form>';const fm=$('#editMembershipForm');fm.elements.months.value=current?Math.max(1,Math.round(Number(v.price)/Number(current.price)))||current.months:1;const update=()=>{const p=plans.find(p=>p.id===fm.elements.plan_id.value);$('#editMembershipTotal').value=p?(Number(p.price)*Number(fm.elements.months.value)).toFixed(2):''};fm.elements.plan_id.onchange=update;fm.elements.months.oninput=update;update();$('#cancelMembershipEdit').onclick=()=>renderTab('Memberships');fm.onsubmit=async e=>{e.preventDefault();try{await api('/memberships/'+encodeURIComponent(v.id),'PATCH',{plan_id:fm.elements.plan_id.value,starts_on:fm.elements.starts_on.value,months:Number(fm.elements.months.value)});notice('Membership updated');await render()}catch(err){notice(err.message,true)}}})}}else if(t==='Attendance'){content.innerHTML='<p>'+h.attendance.length+' recent visits</p>'+rows(h.attendance,v=>'<div class="item">'+safe(new Date(v.checked_at).toLocaleString())+'</div>')}else if(t==='Access & reminders'){renderMemberAccess(content,x,api,signal,list)}else{content.innerHTML='<p>Private staff notes</p>'+(canCreate?'<form id="memberNotes"><textarea name="staff_notes" maxlength="2000" rows="5" style="width:100%;background:var(--tx-control);color:var(--tx-text);border:1px solid var(--tx-line);border-radius:10px;padding:12px">'+safe(x.staff_notes||'')+'</textarea><button class="primary" type="submit">Save Notes</button></form>':'<p>'+safe(x.staff_notes||'No notes')+'</p>');if(canCreate)$('#memberNotes').onsubmit=async e=>{e.preventDefault();try{const saved=await api('/members/'+encodeURIComponent(x.id),'PATCH',{staff_notes:e.target.elements.staff_notes.value});Object.assign(x,saved);notice('Notes saved')}catch(err){notice(err.message,true)}}}};d.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>renderTab(b.dataset.tab));renderTab(initialTab);if(editMembershipId)d.querySelector('[data-edit-membership="'+CSS.escape(editMembershipId)+'"]')?.click();d.scrollIntoView({block:'nearest'});(d.querySelector('#memberTabContent input:not([readonly]),#memberTabContent select')||d.querySelector('#closeMember'))?.focus({preventScroll:true})};$('#memberSearch').oninput=list;$('#memberFilter').onchange=list;$('#exportMembers').onclick=()=>{const columns=['membership_no','attendance_code','full_name','email','phone','age','residential_address','joined_on','plan','trainer_email','ends_on'];downloadCsv('trainerx-members.csv',columns,m.map(x=>columns.map(k=>x[k])))};list();if(canCreate){const addMember=$('#addMember'),enrollWrap=$('#enrollWrap'),memberForm=$('#memberForm');
const showEnrollment=open=>{
  enrollWrap.classList.toggle('open',open);
  addMember.setAttribute('aria-expanded',String(open));
  if(open)memberForm.elements.full_name.focus();
};
addMember.onclick=()=>showEnrollment(!enrollWrap.classList.contains('open'));
if(enrollMember)showEnrollment(true);
const updateEnrollmentFee=()=>{const p=enrollmentPlans.find(p=>p.id===memberForm.elements.plan_id.value);const months=Number(memberForm.elements.membership_months.value);memberForm.elements.amount.value=p&&Number.isInteger(months)&&months>0&&months<=120&&true?(Number(p.price)*months).toFixed(2):'';memberForm.elements.membership_months.setCustomValidity('')};memberForm.elements.plan_id.addEventListener('change',()=>{updateEnrollmentFee()});memberForm.elements.membership_months.addEventListener('input',updateEnrollmentFee);$('#memberForm').elements.joined_on.value=today;bind('memberForm',async d=>api('/members/register','POST',{...d,age:Number(d.age),amount:Number(d.amount),membership_months:Number(d.membership_months)}))}
if(reminderTarget){
  const card=memberList.querySelector('[data-card-member="'+CSS.escape(reminderTarget.member_id)+'"]');
  if(card){
    const toggle=card.querySelector('[data-member-action="toggle"]');
    if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();
    if(reminderTarget.kind!=='expiry'){
      const records=card.querySelector('.member-card-records');
      if(reminderTarget.membership_id)records.dataset.targetMembership=reminderTarget.membership_id;
      if(reminderTarget.kind==='fee_due')records.dataset.targetMonth=reminderTarget.due_on.slice(0,7);
      records.open=true;
      const summary=records.querySelector('summary');
      summary.focus();
      summary.scrollIntoView({block:'center'});
    }else await showMember(m.find(member=>member.id===reminderTarget.member_id),
      card.querySelector('[data-member-action="profile"]'),'Memberships');
    if(signal.aborted)return;
    const destination=reminderTarget.kind!=='expiry'?card.querySelector('.member-card-records summary'):card.querySelector('[data-membership-card="'+CSS.escape(reminderTarget.membership_id)+'"]')||toggle;
    destination?.focus();
    destination?.scrollIntoView({block:'center'});
  }else notice('This member is no longer available.',true);
}
}
if(view==='Trainer Clients'){const members=await api('/members');el.innerHTML='<h1>Trainer clients</h1><p>Member directory for assigning workout and diet plans.</p><div class="card">'+rows(members,x=>'<div class="item"><b>'+safe(x.full_name||x.email)+'</b><p>#'+safe(x.membership_no||'N/A')+' · '+safe(x.phone||'')+'</p></div>')+'</div>'}
if(view==='Attendance'||view==='My attendance'){const a=await api('/attendance');el.innerHTML='<h1>Today’s attendance</h1>'+((me.role==='owner'||me.role==='reception')?'<form id="codeCheckinForm" class="card form"><label>4-digit member attendance code<input name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" minlength="4" autocomplete="off" required placeholder="0000"></label><button class="primary">Check In</button></form>':'')+'<div class="card">'+rows(a,x=>'<div class="item">'+safe(x.email)+' <span class="badge">'+safe(new Date(x.checked_at).toLocaleTimeString())+'</span></div>')+'</div>';if($('#codeCheckinForm'))bind('codeCheckinForm',async d=>{const result=await api('/attendance/code','POST',d);notice(result.name+' checked in')})}

if(view==='Members'&&['owner','reception'].includes(me.role)){const {members:m,plans:p,memberships:a}=memberData;const membersById=new Map(m.map(member=>[member.id,member]));const opts=(items,label)=>items.map(x=>'<option value="'+safe(x.id)+'">'+safe(label(x))+'</option>').join('');$('#memberAttention').insertAdjacentHTML('beforebegin','<section id="renewalSection" class="hidden"><h2 style="margin-top:30px">Renew / Change Plan</h2><p>New members receive their plan automatically at enrollment. Use this form only for renewals or plan changes.</p><form id="membershipForm" class="card form"><label>Find Member<input id="renewalMemberSearch" placeholder="Name or Member ID" autocomplete="off"></label><label>Member<select name="member_id" required><option value="">Select member</option>'+opts(m,x=>(x.membership_no?'#'+x.membership_no+' · ':'')+(x.full_name||x.email))+'</select></label><label>Plan<select name="plan_id" required><option value="">Select plan</option>'+opts(p,x=>x.name+' · '+x.months+' mo · '+x.price+' PKR')+'</select></label><label>Start Date<input name="starts_on" type="date" required></label><label>Fee (PKR)<input id="renewFee" readonly></label><label>Duration<input id="renewDuration" readonly></label><button class="primary" type="submit">Renew / Change Plan</button></form><div class="card">'+rows(a,x=>'<div class="item"><b>'+safe(x.full_name||x.email)+'</b> · #'+safe(x.membership_no||'N/A')+' · '+safe(x.plan)+'<p>'+safe(String(x.starts_on).slice(0,10))+' to '+safe(String(x.ends_on).slice(0,10))+' · Paid '+safe(x.paid)+' / '+safe(x.price)+'</p></div>')+'</div></section>');const fm=$('#membershipForm');const updatePlan=()=>{const p0=p.find(x=>x.id===fm.elements.plan_id.value);$('#renewFee').value=p0?p0.price:'';$('#renewDuration').value=p0?p0.months+' months':''};fm.elements.plan_id.addEventListener('change',updatePlan);let renewalRequest=0;
fm.elements.member_id.addEventListener('change',async()=>{
  const current=++renewalRequest;
  const memberId=fm.elements.member_id.value;
  const submit=fm.querySelector('[type="submit"]');
  if(!memberId){fm.elements.starts_on.value='';submit.disabled=false;return}
  submit.disabled=true;
  try{
    const memberships=await api('/memberships?'+new URLSearchParams({member_id:memberId}));
    if(current!==renewalRequest||!fm.isConnected)return;
    const latest=memberships.filter(term=>!term.cancelled_on).sort((left,right)=>right.ends_on.localeCompare(left.ends_on))[0];
    const today=localDay();
    fm.elements.starts_on.value=today;
    if(latest){
      fm.elements.plan_id.value=latest.plan_id;
      const next=new Date(latest.ends_on+'T12:00:00Z');
      next.setUTCDate(next.getUTCDate()+1);
      fm.elements.starts_on.value=[next.toISOString().slice(0,10),today].sort().at(-1);
    }
    updatePlan();
    submit.disabled=false;
  }catch(error){if(!signal.aborted&&current===renewalRequest)notice(error.message,true)}
});
$('#renewalMemberSearch').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();for(const opt of fm.elements.member_id.options){if(!opt.value)continue;const x=membersById.get(opt.value);opt.hidden=!!q&&!((x?.full_name||'').toLowerCase().includes(q)||(x?.email||'').toLowerCase().includes(q)||String(x?.membership_no||'').includes(q))}});bind('membershipForm',async d=>api('/memberships','POST',d));window.openRenewalFor=id=>{const member=membersById.get(id);if(!member)return;$('#renewalSection').classList.remove('hidden');fm.elements.member_id.value=id;fm.elements.member_id.dispatchEvent(new Event('change'));$('#renewalSection').scrollIntoView({block:'start'})};$('#memberAttention').querySelectorAll('[data-renew]').forEach(b=>b.onclick=()=>window.openRenewalFor(b.dataset.renew))}
if(view==='Fees'){const [members,fees]=await Promise.all([api('/members'),api('/fees')]);el.innerHTML=pageHeading(pageLabel(view),'Choose a member and billing month to record a payment.')+'<form id="feeForm" class="card form"><div style="grid-column:1/-1"><label>Find member by name, membership number or phone<input id="feeMemberSearch" type="search" autocomplete="off" placeholder="Type name, member ID or phone number" aria-controls="feeMemberResults"></label><div id="feeMemberResults" class="card" style="max-height:250px;overflow-y:auto;margin-top:8px"></div><p id="feeSelectedMember" class="sub" aria-live="polite"></p></div><label>Membership<select name="membership_id" required disabled><option value="">Select a member first</option></select></label><label>Billing month<select name="billing_month" required disabled><option value="">Select a member first</option></select></label><label>Amount received (PKR)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="Enter amount paid"></label><label>Method<select name="method"><option value="cash">Cash</option><option value="bank_transfer">Bank Transfer</option><option value="online_payment">Online Payment</option><option value="jazzcash">JazzCash</option><option value="easypaisa">Easypaisa</option></select></label><label>Payment reference (optional)<input name="reference" maxlength="120"></label><p id="billingHint" class="sub" style="grid-column:1/-1"></p><button class="primary" type="submit">Record payment</button></form><section class="card payment-ledger"><div class="analytics-panel-head"><h2>Recent payments</h2><span class="sub">'+fees.length+' shown</span></div>'+renderPaymentLedger(fees,members[0]?.currency)+'</section>';const fm=$('#feeForm'),search=$('#feeMemberSearch'),results=$('#feeMemberResults');let billing=null,billingRequest=0;const matches=()=>{const q=search.value.trim().toLowerCase();const list=members.filter(x=>!q||[x.full_name,x.membership_no,x.phone,x.email].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,30);results.innerHTML=list.length?list.map(x=>'<button type="button" class="secondary" data-fee-member="'+safe(x.id)+'" style="display:block;width:100%;text-align:left;margin:5px 0"><b>'+safe(x.full_name||x.email)+'</b> · #'+safe(x.membership_no||'N/A')+' · '+safe(x.phone||'No phone')+'</button>').join(''):'<p>No matching members found.</p>';results.querySelectorAll('[data-fee-member]').forEach(btn=>btn.onclick=()=>chooseMember(btn.dataset.feeMember))};const membershipField=fm.elements.membership_id,monthField=fm.elements.billing_month;
const clearBilling=label=>{
  billing=null;
  monthField.disabled=true;
  monthField.innerHTML='<option value="">'+safe(label)+'</option>';
  updateHint();
};
const loadBilling=async preferredMonth=>{
  const requestId=++billingRequest;
  const id=membershipField.value;
  clearBilling(id?'Loading billing months…':'Select a membership first');
  if(!id)return;
  try{
    const schedule=await api('/fees/billing?membership_id='+encodeURIComponent(id));
    if(requestId!==billingRequest)return;
    billing=schedule;
    const unpaid=billing.schedule.filter(period=>period.due>0);
    const preferredAvailable=unpaid.some(period=>period.month===preferredMonth);
    monthField.disabled=!unpaid.length;
    monthField.innerHTML=unpaid.length?unpaid.map(period=>option(period.month,
      new Date(period.month+'-01T12:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})+' · '+period.status,
      (preferredAvailable?preferredMonth:billing.next?.month))).join(''):'<option value="">No unpaid billing months</option>';
    if(preferredMonth&&!preferredAvailable){
      monthField.value='';
      notice('This billing month no longer has a balance.',true);
    }
    updateHint();
  }catch(error){
    if(signal.aborted||requestId!==billingRequest)return;
    clearBilling('Unable to load billing months');
    notice(error.message,true);
  }
};
const chooseMember=async (id,target)=>{
  const requestId=++billingRequest;
  const member=members.find(record=>record.id===id);
  if(!member)return;
  search.value=member.full_name||member.email;
  results.innerHTML='';
  $('#feeSelectedMember').textContent='Selected: '+(member.full_name||member.email)+' · Member #'+(member.membership_no||'N/A');
  membershipField.disabled=true;
  membershipField.innerHTML='<option value="">Loading memberships…</option>';
  clearBilling('Select a membership first');
  try{
    const memberships=await api('/memberships?member_id='+encodeURIComponent(id));
    if(requestId!==billingRequest)return;
    const unpaid=memberships.filter(record=>Number(record.price)>Number(record.paid)+0.001);
    membershipField.disabled=!unpaid.length;
    membershipField.innerHTML=unpaid.length?unpaid.map(record=>option(record.id,
      record.plan+' · '+record.starts_on+' to '+record.ends_on+(record.cancelled_on?' · Cancelled':''),(unpaid.some(record=>record.id===target?.membership_id)?target.membership_id:unpaid[0].id))).join(''):
      '<option value="">No memberships with a balance</option>';
    if(target&&!unpaid.some(record=>record.id===target.membership_id)){
      membershipField.value='';
      clearBilling('Choose a membership');
      notice('This membership no longer has a balance.',true);
    }else if(unpaid.length)await loadBilling(target?.kind==='fee_due'?target.due_on.slice(0,7):undefined);
  }catch(error){
    if(signal.aborted||requestId!==billingRequest)return;
    membershipField.innerHTML='<option value="">Unable to load memberships</option>';
    notice(error.message,true);
  }
};
const updateHint=()=>{const v=billing?.schedule.find(x=>x.month===fm.elements.billing_month.value);$('#billingHint').textContent=v?'Status: '+v.status+' · Monthly fee PKR '+v.amount.toFixed(2)+' · Already paid PKR '+v.paid.toFixed(2)+' · Remaining PKR '+v.due.toFixed(2):'';fm.elements.amount.removeAttribute('max');const available=billing?.schedule.filter((x,i,all)=>i>=all.findIndex(y=>y.month===fm.elements.billing_month.value)).reduce((sum,x)=>sum+x.due,0)||0;$('#billingHint').textContent+=(available>0?' · Available for this and future months PKR '+available.toFixed(2):'')};search.oninput=()=>{
  billingRequest++;
  membershipField.disabled=true;
  membershipField.innerHTML='<option value="">Select a member first</option>';
  $('#feeSelectedMember').textContent='';
  clearBilling('Select a member first');
  matches();
};
search.onfocus=matches;
membershipField.onchange=loadBilling;
monthField.onchange=updateHint;
matches();
if(reminderTarget){
  await chooseMember(reminderTarget.member_id,reminderTarget);
  if(signal.aborted)return;
  if(!search.value)notice('This member is no longer available.',true);
  fm.scrollIntoView({block:'center'});
  (billing?fm.elements.amount:search).focus({preventScroll:true});
}
bind('feeForm',async data=>{
  if(!billing||!data.membership_id||!data.billing_month)throw Error('Select a membership and an unpaid billing month.');
  return api('/fees','POST',{...data,amount:Number(data.amount)});
},{financial:true});
}

if(view==='Gate QR'){el.innerHTML='<div class="kiosk" id="kiosk"><div class="kiosk-top"><div class="kiosk-logo">TX</div><div><div class="kiosk-overline">TRAINERX · GYM ENTRANCE</div><h1 id="kioskName">Welcome to your gym</h1><p>Scan with your phone camera · Enter your 4-digit attendance code</p></div></div><div class="kiosk-main"><div class="kiosk-qr"><img id="gateImage" width="360" height="360" alt="Rotating gym entrance QR code"></div><div class="kiosk-side"><div class="kiosk-live">● LIVE ATTENDANCE</div><h2>Ready to train?</h2><p>No app. No login. Just scan, enter your code, and get moving.</p><div id="gateCountdown" class="kiosk-countdown">Updating QR…</div><p id="gateExpiry" class="sub"></p><button class="secondary" id="kioskFull">⛶ Full screen</button></div></div><div class="kiosk-foot"><span>POWERED BY TRAINERX.IO</span><span>SECURE · ROTATING QR</span></div></div>';$('#kioskFull').onclick=()=>{const k=$('#kiosk');if(!document.fullscreenElement)k.requestFullscreen?.().catch(()=>notice('Full screen unavailable',true));else document.exitFullscreen?.()};let expiry=0,refreshing=false;const tick=()=>{if(view!=='Gate QR')return;$('#gateCountdown').textContent=expiry?'QR refresh in '+Math.max(0,Math.ceil((expiry-Date.now())/1000))+'s':'Updating QR…'};const refresh=async()=>{if(refreshing)return;refreshing=true;try{const color=window.trainerXColors.get('qr');const x=await api('/gate-qr?'+new URLSearchParams({color}));if(color!==window.trainerXColors.get('qr'))return;if(view==='Gate QR'){$('#gateImage').src=x.qr;expiry=new Date(x.expires_at).getTime();$('#gateExpiry').textContent='Valid until '+new Date(x.expires_at).toLocaleTimeString();$('#kioskName').textContent=x.gym?.name||'Welcome to your gym'}}catch(e){if(!signal.aborted)notice(e.message,true)}finally{refreshing=false}};window.addEventListener('trainerx-qr-color',()=>{expiry=0;void refresh()},{signal});await refresh();if(signal.aborted)return;tick();gateTimer=setInterval(()=>{tick();if(Date.now()>=expiry)refresh()},1000)}

if(view==='Scan QR'){el.innerHTML='<h1>Scan entrance QR</h1><p>Camera scanning requires HTTPS (or localhost) and a browser supporting BarcodeDetector. Alternatively, paste the QR content.</p><div class="card"><video id="scanVideo" autoplay playsinline muted style="width:100%;max-width:420px"></video><div class="row"><button class="primary" id="startScan">Start camera</button><button class="secondary" id="stopScan">Stop camera</button></div></div>'+form([['code','QR content']],'scanForm','Check in');bind('scanForm',async d=>api('/gate-checkin','POST',d));$('#stopScan').onclick=()=>{if(scannerStream){scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null}};$('#startScan').onclick=async()=>{if(!('BarcodeDetector' in window)){notice('Camera QR detection unavailable in this browser. Use QR content input.',true);return}try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});if(signal.aborted||scannerStream){stream.getTracks().forEach(t=>t.stop());return}scannerStream=stream;const video=$('#scanVideo');video.srcObject=scannerStream;await video.play();const detector=new BarcodeDetector({formats:['qr_code']});const scan=async()=>{if(scannerStream!==stream||signal.aborted)return;try{const codes=await detector.detect(video);if(codes.length&&scannerStream===stream&&!signal.aborted){$('#scanForm [name=code]').value=codes[0].rawValue;scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null;$('#scanForm').requestSubmit();return}}catch{}setTimeout(scan,300)};scan()}catch(e){notice(e.message,true)}}}
if(view==='Workouts'||view==='Diets'){const workout=view==='Workouts',key=workout?'exercises':'meals',endpoint=workout?'/workouts':'/diets';const [plans,members]=await Promise.all([api(endpoint),me.role==='member'?[]:api('/members')]);el.innerHTML='<h1>'+safe(pageLabel(view))+'</h1><p>'+ (workout?'Exercise plans with sets and reps':'Meal plans and nutrition guidance')+'</p>'+(me.role==='member'?'':'<form id="trainingForm" class="card form"><label>Member<select name="member_id">'+members.map(m=>'<option value="'+safe(m.id)+'">'+safe(m.email)+'</option>').join('')+'</select></label><label>Plan title<input name="title" required maxlength="120"></label><label style="grid-column:1/-1">'+(workout?'Exercises: one per line (Name | Sets | Reps)':'Meals: one per line (Meal | Food | Calories)')+'<textarea name="lines" required rows="6" style="width:100%;background:var(--tx-control);color:var(--tx-text);padding:12px;border:1px solid var(--tx-line);border-radius:10px"></textarea></label><button class="primary">Save plan</button></form>')+'<div class="card">'+rows(plans,p=>'<div class="item"><b>'+safe(p.title)+'</b><p>'+safe(p.member)+'</p>'+p[key].map(x=>'<div class="sub">'+Object.values(x).map(safe).join(' · ')+'</div>').join('')+'</div>')+'</div>';if($('#trainingForm'))bind('trainingForm',async d=>{const lines=d.lines.split('\n').map(x=>x.trim()).filter(Boolean);if(!lines.length||lines.length>30)throw Error('Enter 1 to 30 lines');const items=lines.map(line=>{const parts=line.split('|').map(x=>x.trim());return workout?{name:parts[0]||'',sets:parts[1]||'',reps:parts[2]||''}:{meal:parts[0]||'',food:parts[1]||'',calories:parts[2]||''}});return api(endpoint,'POST',{member_id:d.member_id,title:d.title,[key]:items})})}
if(view==='Renewals'){const r=await api('/renewals');el.innerHTML='<h1>Upcoming renewals</h1><div class="card">'+rows(r,x=>'<div class="item"><b>'+safe(x.email)+'</b><p>'+safe(x.plan)+' · Expires '+safe(String(x.ends_on).slice(0,10))+'</p></div>')+'</div>'}

if(view==='My plans'){const p=await api('/plans');el.innerHTML='<h1>Available plans</h1><div class="card">'+rows(p,x=>'<div class="item"><b>'+safe(x.name)+'</b> · '+safe(x.months)+' months · '+safe(x.price)+'</div>')+'</div>'}
}catch(e){if(!signal.aborted)el.innerHTML='<p class="error">'+safe(e.message)+'</p>'}}
function renderExpenseBreakdown(categories,money){
  const total=categories.reduce((sum,[,cents])=>sum+cents,0);
  if(total<=0)return '<p class="sub">No expenses recorded for this period.</p>';
  const share=new Intl.NumberFormat(undefined,{style:'percent',maximumFractionDigits:1});
  const palette=['#147d73','#39c4a6','#287da7','#8de5da','#5576af','#aabdc8'];
  let cumulative=0;
  const slices=categories.map(([category,cents],index)=>{
    const start=cumulative/total*100;
    cumulative+=cents;
    const end=cumulative/total*100;
    return {category,cents,color:palette[index%palette.length],start,end};
  });
  const segments=slices.map(({color,start,end})=>`${color} ${start}% ${end}%`).join(',');
  return `<div class="analytics-donut" style="--expense-segments:${segments}">
    <div class="analytics-donut-total"><strong>${safe(money(total/100))}</strong><span>Total expenses</span></div>
  </div><ul class="analytics-legend" aria-label="Expense amounts and shares">${slices.map(({category,cents,color})=>`<li>
    <span class="analytics-legend-label"><i class="expense-swatch" style="--expense-color:${color}" aria-hidden="true"></i>${safe(category)}</span>
    <span class="analytics-legend-value"><strong>${safe(money(cents/100))}</strong><small>${safe(share.format(cents/total))}</small></span>
  </li>`).join('')}</ul>`;
}

function financialPoints(entries,dates){
  if(!entries.length)return [];
  const day=86400000;
  const from=Date.parse(dates.from);
  const days=Math.round((Date.parse(dates.to)-from)/day)+1;
  const span=Math.ceil(days/8);
  const periods=Array.from({length:Math.ceil(days/span)},()=>({Payment:0,Expense:0}));
  for(const row of entries){
    const index=Math.floor((Date.parse(row.date)-from)/(day*span));
    periods[index][row.type]+=Math.round(Number(row.amount)*100);
  }
  const dateFormat=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',timeZone:'UTC'});
  return periods.map((period,index)=>{
    const start=dateFormat.format(from+index*span*day);
    const end=dateFormat.format(from+Math.min(days-1,(index+1)*span-1)*day);
    return {
      label:start,
      detail:start===end?start:start+' to '+end,
      values:[period.Payment/100,period.Expense/100],
      net:(period.Payment-period.Expense)/100,
      sparse:periods.length>5&&index%2===1&&index!==periods.length-1
    };
  });

}

const chartAxisFormat=new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:2});
const chartVisitLabel=count=>count+(count===1?' visit':' visits');
function renderTrendChart(id,label,points,series,{minStep=1,unit='Visits',domain='Date'}={}){
  if(!points.length)return '<p class="sub">No data for this period.</p>';
  const values=points.flatMap(point=>point.values);
  const peak=Math.max(...values),trough=Math.min(...values);
  const tickValues=trough<0?(peak>0?[2,1,0,-1,-2]:[0,-1,-2,-3,-4]):[4,3,2,1,0];
  const extent=Math.max(Math.abs(peak),Math.abs(trough));
  const target=Math.max(minStep,extent/Math.max(...tickValues.map(Math.abs)));
  const magnitude=10**Math.floor(Math.log10(target));
  const roundedStep=[1,2,2.5,5,10].find(multiplier=>multiplier*magnitude>=target)*magnitude;
  const step=minStep===1?Math.ceil(roundedStep):roundedStep;
  const y=value=>4+24*(tickValues[0]-value/step);
  const ticks=tickValues.map(tick=>({y:y(tick*step),value:chartAxisFormat.format(tick*step)}));
  const width=700;
  const slot=width/points.length;
  const x=index=>slot*(index+.5);
  const plots=series.map((item,index)=>{
    const color=index===0?'var(--trend-primary)':'var(--trend-secondary)';
    const values=points.map(point=>y(point.values[index]));
    const line=`M0,${values[0]} H${x(0)}`+values.slice(1).map((next,i)=>{
      const middle=(x(i)+x(i+1))/2;
      return ` C${middle},${values[i]} ${middle},${next} ${x(i+1)},${next}`;
    }).join('')+` H${width}`;
    return {color,line,gradient:`${id}-fill-${index}`,dash:index>0};
  });
  return `<div class="trend-chart" id="${safe(id)}" role="group" aria-label="${safe(label)}">
    <div class="trend-heading"><span>${safe(unit)}</span><div class="trend-key">${series.map((item,i)=>`
      <span><i class="${plots[i].dash?'dashed':''}" style="--point-color:${plots[i].color}" aria-hidden="true"></i>${safe(item.label)}</span>`).join('')}</div></div>
    <div class="trend-axis" aria-hidden="true">${ticks.map(tick=>`<span style="--tick-y:${tick.y}%">${safe(tick.value)}</span>`).join('')}</div>
    <div class="trend-plot">
      <svg viewBox="0 0 ${width} 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="trend-guides" d="${ticks.map(tick=>`M0 ${tick.y}H${width}`).join(' ')}"/>
        <defs>${plots.map(({color,gradient})=>`<linearGradient id="${gradient}" x1="0" y1="0" x2="0" y2="100%" gradientUnits="userSpaceOnUse">
          <stop stop-color="${color}" stop-opacity=".44"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
        </linearGradient>`).join('')}</defs>
        ${plots.map(({line,gradient})=>`<path class="trend-area" d="${line} V${y(0)} H0 Z" fill="url(#${gradient})"/>`).join('')}
        <line class="trend-baseline" x2="${width}" y1="${y(0)}" y2="${y(0)}"/>
        ${plots.map(({color,line,dash})=>`<path class="trend-trace" d="${line}" stroke="${color}"${dash?' stroke-dasharray="5 4"':''}/>`).join('')}
      </svg>
      <div class="trend-points">
        ${points.map((point,index)=>{
          const detail=point.detail||point.label;
          const values=series.map((item,i)=>item.label+': '+item.format(point.values[i]));
          return `<div class="trend-point${index>=points.length/2?' trend-point-right':''}" tabindex="${index===points.length-1?0:-1}" role="group"
            aria-label="${safe([detail,...values].join(', '))}">
            ${point.values.map((value,i)=>`<span class="trend-dot inspection-only" aria-hidden="true" style="top:${y(value)}%;background:${plots[i].color}"></span>`).join('')}
            <span class="trend-label${point.sparse?' sparse':''}" aria-hidden="true">${safe(point.label)}</span>
            <span class="trend-tooltip" aria-hidden="true"><strong>${safe(detail)}</strong>${values.map((value,i)=>`<span class="trend-tooltip-value"><i style="--point-color:${plots[i].color}"></i><span>${safe(value)}</span></span>`).join('')}</span>
          </div>`;
        }).join('')}
      </div>
    </div>
    <div class="trend-domain">${safe(domain)}</div>
  </div>`;
}

function startDashboardClock(clock,signal){
  const dateNode=clock.querySelector('.dashboard-clock-date');
  const timeNode=clock.querySelector('.dashboard-clock-time');
  const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:me.timezone});
  const timeFormat=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:me.timezone});
  let timer;
  function tick(){
    const now=new Date();
    const date=localDay(now);
    if(dateNode.dateTime!==date){
      dateNode.dateTime=date;
      dateNode.textContent=dateFormat.format(now);
    }
    timeNode.dateTime=now.toISOString();
    timeNode.textContent=timeFormat.format(now);
    timer=setTimeout(tick,1000-Date.now()%1000);
  }
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  tick();
}

function renderWeeklyAttendance(trend){
  if(trend===undefined)return '<p class="insight-period">Loading attendance trends…</p>';
  if(!trend)return '<p class="insight-period">Attendance trends are temporarily unavailable.</p>';
  const {days,hours,timezone}=trend;
  const total=days.reduce((sum,day)=>sum+day.visits,0);
  const dateFormat=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
  const dailyPoints=days.map(day=>({
    label:day.label,
    detail:dateFormat.format(new Date(day.date+'T00:00:00Z')),
    values:[day.visits]
  }));
  const hourlyMax=Math.max(...hours);
  const peak=hours.indexOf(hourlyMax);
  const clock=new Intl.DateTimeFormat(undefined,{hour:'numeric',timeZone:'UTC'});
  const hourLabel=hour=>clock.format(new Date(Date.UTC(2020,0,1,hour%24)));
  const hourRange=hour=>hourLabel(hour)+' to '+hourLabel(hour+1);
  const hourlyPoints=hours.map((count,hour)=>({
    label:hourLabel(hour),detail:hourRange(hour),values:[count],sparse:![0,6,12,18,23].includes(hour)
  }));
  return `<div class="attendance-week-summary">
    <div class="attendance-week-total"><strong>${total.toLocaleString()}</strong><span class="insight-period">Visits · Last 7 days</span></div>
    <div class="attendance-peak" title="${safe(timezone)}"><strong>Peak hour</strong>
      <span>${hourlyMax?safe(hourRange(peak)+' · '+chartVisitLabel(hourlyMax)):'No visits yet'}</span></div>
  </div>
  ${renderTrendChart('weekly-attendance','Daily visits for the last seven days',dailyPoints,[{label:'Attendance',format:chartVisitLabel}])}
  <div class="attendance-hourly">
    <h3>Peak gym hours</h3>
    ${renderTrendChart('hourly-attendance','Visits by hour in '+timezone,hourlyPoints,[{label:'Attendance',format:chartVisitLabel}],{domain:'Hour · '+timezone})}
  </div>`;
}

function monthlyChartPoints(trends,valuesForRow){
  const shortMonth=new Intl.DateTimeFormat(undefined,{month:'short',timeZone:'UTC'});
  const fullMonth=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
  return trends.map(row=>{
    const date=new Date(row.month+'-01T00:00:00Z');
    return {label:shortMonth.format(date),detail:fullMonth.format(date),values:valuesForRow(row)};
  });
}

function renderInsight(el,report,insights,attendanceTrend){
  const money=value=>(report.currency||'USD')+' '+Number(value||0).toLocaleString('en-PK',{maximumFractionDigits:0});
  const eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const stat=(label,value,{key,target,link,metric,icon}={})=>`<div class="insight-stat${target?' card':''}${key==='today'?' insight-featured':''}">
    <span class="insight-stat-label">${safe(label)}${icon?`<span class="insight-stat-icon" aria-hidden="true">${navIcon(icon)}</span>`: ''}</span>
    <div class="money-line">
      ${key?`<strong class="money-value" data-money="${key}" data-amount="${safe(money(value))}">••••••</strong>
        <button type="button" class="money-toggle" data-money-toggle="${key}" data-money-label="${safe(label)}"
          aria-label="${safe('Show '+label.toLowerCase())}">${eye}</button>`:`<strong${metric?' data-'+metric:''}>${safe(value)}</strong>`}
    </div>${target?`<button type="button" class="insight-stat-link" data-insight-view="${target}">${link}<span aria-hidden="true">→</span></button>`:''}</div>`;
  const dateFormat=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
  const weeklyRevenue=report.trend.map(day=>({
    label:day.label,
    detail:dateFormat.format(new Date(day.day)),
    values:[Number(day.revenue)]
  }));
  const action=(target,value,label)=>`<button type="button" data-insight-view="${target}">
    <strong>${safe(value)}</strong><span>${label}</span><span aria-hidden="true">→</span></button>`;
  const attendanceRate=report.active?Math.round(report.attendance/report.active*100):0;
  el.innerHTML=`
    <div class="insight">
      <div class="insight-lead">
        <div class="insight-header">
          <div class="dashboard-title-row"><div><h1>Dashboard</h1><p class="sub">Your gym at a glance.</p></div>
            <label class="dashboard-currency-control">Display currency<select id="dashboardCurrency">${currencyOptions(report.currency||'USD')}</select></label></div>
        </div>
        <div class="insight-shortcuts">
          <button type="button" class="primary" data-insight-view="Attendance">${navIcon('Attendance')}Check in member</button>
          <button type="button" class="secondary" data-insight-view="Members" data-enroll-member>Add member</button>
          <div class="workspace-search" id="quickMemberSearch">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>
            <input id="workspaceMemberSearch" type="search" aria-label="Find a member" aria-controls="workspaceMemberResults" placeholder="Search members…" autocomplete="off">
            <div id="workspaceMemberResults" class="workspace-search-results" data-lookup-results hidden></div>
          </div>
        </div>
      </div>
      <div class="dashboard-clock" aria-label="Local date and time">
        <time class="dashboard-clock-date"></time>
        <time class="dashboard-clock-time"></time>
      </div>
      <section class="insight-summary-region" aria-label="Key metrics">
        <div class="insight-summary">
          ${stat('Active members',report.active,{target:'Members',link:'View members',icon:'Members'})}
          ${stat('Today’s visits',report.attendance,{target:'Attendance',link:'Open visit',metric:'today-check-ins',icon:'Attendance'})}
          ${stat('Monthly revenue',report.revenue_month,{key:'monthly-overview',target:'Financials',link:'View reports',icon:'Fees'})}
          ${stat('Expiring memberships','Loading',{target:'Alerts',link:'Review expiring memberships',metric:'expiry-total',icon:'Plans'})}
        </div>
      </section>
      <div class="insight-attendance-stack">
      <aside class="card dashboard-attendance-rail" aria-labelledby="dashboardAttendanceHeading">
        <div class="insight-panel-head"><h2 id="dashboardAttendanceHeading">Recent visits</h2></div>
        <div class="dashboard-check-in" id="dashboardCheckIn"></div>
      </aside>

      </div>
      <div class="insight-main">
        <section class="card dashboard-growth">
          <div class="insight-panel-head"><h2>Member growth</h2><span class="insight-period">New members · Last 6 months</span></div>
          <div id="dashboardGrowthChart"><p class="sub">Loading member growth…</p></div>
        </section>
          <details class="card insight-disclosure attendance-trends-card" open>
            <summary><div><span class="insight-disclosure-title">Attendance trends</span><span class="insight-period">Last 7 days</span></div></summary>
            <div class="insight-disclosure-body">
              <div class="insight-attendance-stats">
                ${stat('Today’s attendance rate',attendanceRate+'%',{metric:'today-attendance-rate'})}
                ${stat('Visits · 30 days',insights.visits_30d)}
                ${stat('Unique visitors · 30 days',insights.visitors_30d)}
              </div>
              <div id="weeklyAttendanceChart">${renderWeeklyAttendance(attendanceTrend)}</div>
            </div>
          </details>
        <div id="frontDeskDues"></div>
        <div class="insight-panels dashboard-revenue">
            <section class="card">
              <div class="insight-panel-head"><h2>Revenue</h2><span class="insight-period">Last 7 days</span></div>
              <div class="revenue-chart-total">${stat('Collected in the last 7 days',weeklyRevenue.reduce((total,day)=>total+day.values[0],0),{key:'weekly-revenue-total'})}</div>
              ${renderTrendChart('weekly-revenue','Revenue for the last seven days',weeklyRevenue,[{label:'Revenue',format:money}],{minStep:.01,unit:report.currency||'USD',domain:'Day'})}
              <div class="insight-details">
                ${stat('Collected this month',report.revenue_month,{key:'revenue'})}
                ${stat('Collected in the past 30 days',insights.collected_30d,{key:'rolling'})}
                ${stat('Total unpaid plan balances',money(report.pending),{target:'Alerts',link:'Open dues worklist'})}
              </div>
            </section>
        </div>
      <div class="insight-content">
          <section class="card">
            <div class="insight-panel-head">
              <h2>Front desk</h2>
              <button type="button" class="insight-text-button" data-insight-view="Alerts">View alerts <span aria-hidden="true">→</span></button>
            </div>
            <div class="insight-front-desk">
            <div class="insight-actions">
              ${action('Alerts',insights.expiring_7d,'Expiring in 7 days')}
              ${action('Members',report.expired,'Expired memberships')}
              ${action('Members',insights.expired_30d,'Expired in the past 30 days')}
            </div>
            <div class="insight-activity">
              <div class="insight-panel-head"><h3>Recent activity</h3><span class="insight-period">Today</span></div>
              ${report.activity.length?`<ul class="insight-activity-list">${report.activity.map(event=>`<li>
                <div><strong>${safe(event.who)}</strong><span>${safe(event.kind)}</span></div>
                <time datetime="${safe(event.occurred_at)}">${safe(new Date(event.occurred_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))}</time>
              </li>`).join('')}</ul>`:'<p class="insight-period">No visits or payments yet today.</p>'}
            </div>
            </div>
          </section>
        <section class="card" id="dashboardAccount"><p class="insight-period">Loading gym settings…</p></section>

      </div>
      </div>
    </div>`;

  const dashboardCurrency=el.querySelector('#dashboardCurrency');
  if(dashboardCurrency){
    dashboardCurrency.onchange=async()=>{
      dashboardCurrency.disabled=true;
      try{await api('/gym-account/currency','PUT',{currency:dashboardCurrency.value});await render();notice('Display currency updated. Amounts were not converted.');}
      catch(error){dashboardCurrency.disabled=false;notice(error.message,true);dashboardCurrency.value=report.currency||'USD';}
    };
  }
  el.querySelectorAll('[data-insight-view]').forEach(button=>button.onclick=()=>{
    if(button.dataset.insightView==='Attendance'){
      $('#dashboardCheckInCode')?.focus();
      return;
    }
    view=button.dataset.insightView;
    render({enrollMember:button.hasAttribute('data-enroll-member'),duesKind:button.closest('.insight-stat')?.querySelector('[data-expiry-total]')?'expiry':'overdue'});
  });
  const privacyKey='tx-money-hidden-'+me.id;
  let hiddenAmounts={};
  try{hiddenAmounts=JSON.parse(localStorage.getItem(privacyKey)||'{}')||{}}catch{}
  el.querySelectorAll('[data-money]').forEach(amount=>{
    const key=amount.dataset.money;
    const button=el.querySelector('[data-money-toggle="'+key+'"]');
    const update=()=>{
      const hidden=hiddenAmounts[key]===true;
      amount.textContent=hidden?'••••••':amount.dataset.amount;
      button.setAttribute('aria-pressed',String(hidden));
      const label=(hidden?'Show ':'Hide ')+button.dataset.moneyLabel.toLowerCase();
      button.setAttribute('aria-label',label);
      button.title=label;
      button.style.opacity=hidden?'0.7':'1';
    };
    update();
    button.onclick=()=>{
      hiddenAmounts[key]=hiddenAmounts[key]!==true;
      localStorage.setItem(privacyKey,JSON.stringify(hiddenAmounts));
      update();
    };
  });
}
function memberInitials(name){return String(name||'').trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase()||'?'}

function renderDashboardCheckIn(panel,attendance,api,signal,activeMembers,refreshTrend){
  const checkInTotal=$('[data-today-check-ins]');
  const attendanceRate=$('[data-today-attendance-rate]');
  const timeFormat=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'});
  panel.innerHTML=`<form id="dashboardCheckInForm" class="dashboard-check-in-form">
    <label for="dashboardCheckInCode">4-digit member attendance code</label>
    <div><input id="dashboardCheckInCode" name="code" type="text" inputmode="numeric" pattern="[0-9]{4}"
      minlength="4" maxlength="4" autocomplete="off" placeholder="0000" required>
      <button class="primary" type="submit">Check In</button></div>
  </form>
  <p class="dashboard-check-in-status" role="status"></p>
  <section class="dashboard-check-in-history"></section>`;

  const history=panel.querySelector('.dashboard-check-in-history');
  function showHistory(count=attendance?.length){
    history.innerHTML=`<h3>Latest visits ${count==null?'':`<span>${count}</span>`}</h3>
      ${attendance?.length?`<ul>${attendance.map(entry=>`<li><span class="check-in-member"><span class="member-avatar" aria-hidden="true">${safe(memberInitials(entry.full_name||entry.email))}</span>${safe(entry.full_name||entry.email)}</span>
      <time datetime="${safe(entry.checked_at)}">${safe(timeFormat.format(new Date(entry.checked_at)))}</time></li>`).join('')}</ul>`:
      `<p class="insight-period">${attendance?'No visits yet today.':'Unable to load today’s visits.'}</p>`}`;
  }
  showHistory();

  const form=panel.querySelector('form');
  const code=form.elements.code;
  const submit=form.querySelector('button');
  const status=panel.querySelector('[role="status"]');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    submit.disabled=true;
    status.className='dashboard-check-in-status';
    status.textContent='Checking in…';
    try{
      const result=await api('/attendance/code','POST',{code:code.value});
      status.classList.add('success');
      status.textContent=result.name+' checked in.';
      code.value='';
      if(document.activeElement===submit||document.activeElement===document.body||document.activeElement===code)code.focus();

      const count=Number(checkInTotal.textContent)+1;
      checkInTotal.textContent=count;
      attendanceRate.textContent=(activeMembers?Math.round(count/activeMembers*100):0)+'%';
      attendance=[{full_name:result.name,checked_at:result.checked_at},...(attendance||[])];
      showHistory(count);
      refreshTrend().catch(()=>{});
      const latest=await api('/attendance').catch(()=>null);
      if(signal.aborted||!latest)return;
      attendance=latest;
      checkInTotal.textContent=latest.length;
      attendanceRate.textContent=(activeMembers?Math.round(latest.length/activeMembers*100):0)+'%';
      showHistory();
    }catch(error){
      if(signal.aborted)return;
      status.classList.add('error');
      status.textContent=error.message;
      code.focus();
      code.select();
    }finally{
      submit.disabled=false;
    }
  };
}

function reminderSummary(delivery){
  if(!delivery)return 'Unable to load delivery status.';
  if(!delivery.whatsapp_configured)return 'WhatsApp setup is needed.';
  const statuses={sent:'accepted by WhatsApp',failed:'failed',sending:'sending',retrying:'scheduled for retry'};
  return delivery.reminders.length?'Last 30 days · '+delivery.reminders.map(row=>row.total+' '+statuses[row.status]).join(' · '):
    'No reminder attempts in the last 30 days.';
}
function renderDashboardAccount(panel,account,api,signal){
  if(!account){
    panel.innerHTML='<h2>Gym account</h2><p>Unable to load gym settings.</p>';
    return;
  }
  const whatsappState=enabled=>account.whatsapp_configured?(enabled?'On':'Off'):'Setup needed';
  panel.innerHTML='<details class="insight-disclosure">'+
    '<summary><div><span class="insight-disclosure-title">Gym account</span><span class="insight-period">'+
    '<span data-gym-account-name>'+safe(account.name)+'</span> · '+safe(account.subscription_plan)+' plan · '+
    (account.subscription_until?'Paid through '+safe(account.subscription_until):'No expiry set')+'</span></div>'+
    '<span class="insight-account-state" data-state="'+(account.whatsapp_configured&&account.whatsapp_enabled?'on':'off')+'">WhatsApp · '+whatsappState(account.whatsapp_enabled)+'</span></summary>'+
    '<div class="insight-disclosure-body"><form id="gymAccountName" class="insight-account-form">'+
    '<label>Gym name<input name="name" maxlength="120" value="'+safe(account.name)+'" required></label>'+
    '<button class="secondary">Save gym name</button></form><p data-gym-name-status role="status"></p>'+
    '<form id="gymTimezone" class="insight-account-form"><label>Gym time zone<input name="timezone" maxlength="80" spellcheck="false" value="'+safe(account.timezone)+'" placeholder="Asia/Karachi" required></label>'+
    '<button class="secondary">Save time zone</button></form><p data-timezone-status role="status"></p>'+
    '<h3>WhatsApp reminders</h3>'+
    '<p>Configured reminders go only to opted-in members.</p>'+
    (account.whatsapp_fee_due_configured?
      '<p>Unpaid fees get a reminder within three days before the billing period ends, followed by overdue reminders when applicable.</p>':
      '<p>Add the approved fee-due template to send reminders before a payment is due.</p>')+
    '<p>'+safe(reminderSummary(account))+'</p>'+
    (account.whatsapp_configured?'':'<p>Connect a WhatsApp Business sender and approved templates to turn on reminders.</p>')+
    '<form id="whatsappSettings" class="insight-account-form"><label>Automated reminders<select name="enabled">'+
    option('false','Off',String(account.whatsapp_enabled))+
    (account.whatsapp_configured?option('true','On',String(account.whatsapp_enabled)):
      '<option value="true" disabled '+(account.whatsapp_enabled?'selected':'')+'>On</option>')+
    '</select></label><button class="secondary">Save settings</button></form>'+
    '<p class="dashboard-setting-status" role="status" aria-live="polite"></p></div></details>';
  const nameForm=panel.querySelector('#gymAccountName');
  const nameStatus=panel.querySelector('[data-gym-name-status]');
  nameForm.onsubmit=async event=>{
    event.preventDefault();
    const save=nameForm.querySelector('button');
    save.disabled=true;
    nameStatus.textContent='Saving…';
    try{
      const {name}=await api('/gym-account','PATCH',{name:nameForm.elements.name.value});
      me.gym_name=name;
      $('#sidebarGymName').textContent=name;
      panel.querySelector('[data-gym-account-name]').textContent=name;
      nameForm.elements.name.value=name;
      nameStatus.textContent='Gym name saved.';
    }catch(error){if(!signal.aborted)nameStatus.textContent=error.message}
    finally{save.disabled=false}
  };
  const timezoneForm=panel.querySelector('#gymTimezone');
  const timezoneStatus=panel.querySelector('[data-timezone-status]');
  timezoneForm.onsubmit=async event=>{
    event.preventDefault();
    const save=timezoneForm.querySelector('button');
    if(save.disabled)return;
    save.disabled=true;
    try{
      const {timezone}=await api('/gym-account/timezone','PUT',{timezone:timezoneForm.elements.timezone.value.trim()});
      me.timezone=timezone;
      financeDates=null;
      await render();
      notice('Gym time zone saved.');
    }catch(error){if(!signal.aborted)timezoneStatus.textContent=error.message}
    finally{save.disabled=false}
  };
  const badge=panel.querySelector('.insight-account-state');
  const form=panel.querySelector('#whatsappSettings');
  const status=panel.querySelector('.dashboard-setting-status');
  const submit=form.querySelector('button');
  form.onsubmit=async event=>{
    event.preventDefault();
    submit.disabled=true;
    status.className='dashboard-setting-status';
    status.textContent='Saving…';
    try{
      const enabled=form.elements.enabled.value==='true';
      await api('/gym-account/whatsapp','PUT',{enabled});
      badge.textContent='WhatsApp · '+whatsappState(enabled);
      badge.dataset.state=account.whatsapp_configured&&enabled?'on':'off';
      status.classList.add('success');
      status.textContent='Settings saved.';
    }catch(error){
      if(signal.aborted)return;
      status.classList.add('error');
      status.textContent=error.message;
    }finally{
      submit.disabled=false;
    }
  };
}

const addGymForm = `<form id="gymForm" class="card form">
  <label>Gym name<input name="name" maxlength="120" required></label>
  <label>Currency<select name="currency" required>
    <option value="PKR">Pakistani rupee (PKR)</option>
    <option value="GBP">British pound (GBP)</option>
    <option value="USD">US dollar (USD)</option>
  </select></label>
  <label>Owner email<input name="email" type="email" autocomplete="off" required></label>
  <label>Owner password (12+ characters)<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>
  <button class="primary" type="submit">Create gym</button>
</form>`;

function subscriptionForm(gym){
  return '<form class="form" data-subscription="'+safe(gym.id)+'">'+
    '<label>Subscription plan<input name="plan" value="'+safe(gym.subscription_plan)+'" maxlength="80" required></label>'+
    '<label>Paid through (optional)<input name="paid_through" type="date" value="'+safe(gym.subscription_until)+'"></label>'+
    '<label>Gym access<select name="active">'+option('true','Enabled',String(gym.active))+
    option('false','Suspended',String(gym.active))+'</select></label>'+
    '<button class="secondary">Save subscription</button></form>'+ '<div class="row"><button type="button" class="secondary" data-start-trial="'+safe(gym.id)+'">Start free trial</button><button type="button" class="secondary" data-confirm-payment="'+safe(gym.id)+'">Confirm payment</button><button type="button" class="secondary" data-payment-history="'+safe(gym.id)+'">Payment history / documents</button></div>';
}
function memberContactLink(member){
  const phone=(member.phone||'').replace(/[^+0-9]/g,'');
  const contact=/^\+?[0-9]{3,}$/.test(phone)?'tel:'+phone:member.email?'mailto:'+encodeURIComponent(member.email).replace(/%40/g,'@'):'';
  return contact?`<a class="member-contact" href="${safe(contact)}" aria-label="Contact ${safe(member.full_name||member.email)}">Contact now</a>`:'';
}

const memberMoney=(member,value)=>(member.currency||'PKR')+' '+Number(value||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
const paymentMethods={cash:'Cash',bank_transfer:'Bank transfer',online_payment:'Online payment',jazzcash:'JazzCash',easypaisa:'Easypaisa'};

function renderPaymentLedger(payments,currency){
  if(!payments.length)return '<p class="sub">No payments recorded yet.</p>';
  const dateFormat=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:me.timezone});
  return `<div class="analytics-table-wrap" role="region" aria-label="Recent payments" tabindex="0"><table class="analytics-table">
    <thead><tr><th scope="col">Member</th><th scope="col">Paid on</th><th scope="col">Billing month</th><th scope="col">Method</th><th scope="col">Amount</th><th scope="col">Receipt</th></tr></thead>
    <tbody>${payments.map(payment=>`<tr><th scope="row">${safe(payment.email)}</th>
      <td>${safe(dateFormat.format(new Date(payment.paid_at)))}</td><td>${safe(payment.billing_month||'N/A')}</td>
      <td>${safe(paymentMethods[payment.method]||payment.method)}${payment.reference?`<span class="sub">Ref ${safe(payment.reference)}</span>`:''}</td>
      <td class="payment-ledger-amount">${safe(memberMoney({currency},payment.amount))}</td>
      <td><div class="payment-ledger-actions"><button class="secondary" type="button" data-receipt="${safe(payment.id)}" aria-label="Print receipt for ${safe(payment.email)}">Print</button>
      <button class="secondary" type="button" data-receipt="${safe(payment.id)}" data-download-receipt aria-label="Download receipt for ${safe(payment.email)}">Download</button></div></td></tr>`).join('')}</tbody>
  </table></div>`;
}

function matchesMemberQuery(member,query){
  const text=query.trim().toLowerCase();
  if([member.full_name,member.email,member.phone,member.membership_no].some(value=>String(value??'').toLowerCase().includes(text)))return true;
  return /^[+\d ()-]+$/.test(text)&&text.replace(/\D/g,'').length>=3&&String(member.phone??'').replace(/\D/g,'').includes(text.replace(/\D/g,''));
}

function bindFrontDeskLookup(panel,api,signal){
  const search=panel.querySelector('input');
  const results=panel.querySelector('[data-lookup-results]');
  let roster,currentSearch=0;
  search.oninput=async()=>{
    const request=++currentSearch;
    const query=search.value.trim();
    if(!query){results.replaceChildren();return}
    results.innerHTML='<p role="status">Searching members…</p>';
    try{
      roster??=api('/members');
      const matches=(await roster).filter(member=>matchesMemberQuery(member,query));
      if(signal.aborted||request!==currentSearch)return;
      results.innerHTML=`<p class="sub" role="status">${matches.length?('Showing '+Math.min(matches.length,8)+' of '+matches.length+' matching members'):'No members match your search.'}</p>`+
        matches.slice(0,8).map((member,index)=>`<div class="dues-row"><div><strong>${safe(member.full_name||member.email)}</strong>
          <span class="sub">${safe(member.phone||member.email)}</span></div>
          <div class="dues-value"><strong>${safe(memberMoney(member,member.balance_due))}</strong><span class="sub">${member.ends_on?'Ends '+safe(member.ends_on):'No membership end date'}</span></div>
          <button class="secondary" type="button" data-lookup-item="${index}">Open member</button></div>`).join('');
      results.querySelectorAll('[data-lookup-item]').forEach(button=>button.onclick=()=>{
        view='Members';
        void render({reminderTarget:{member_id:matches[Number(button.dataset.lookupItem)].id,kind:'lookup'}});
      });
    }catch(error){
      roster=null;
      if(!signal.aborted&&request===currentSearch)results.innerHTML='<p class="error" role="status">Could not load members. Edit the search to retry.</p>';
    }
  };
}

function renderDuesWorklist(panel,alerts,{dashboard=false,initialKind='overdue'}={}){
  const filters={overdue:'Overdue fees',fee_due:'Due soon',expiry:'Expiring memberships'};
  const grouped=Object.fromEntries(Object.keys(filters).map(kind=>[kind,alerts.filter(alert=>alert.kind===kind)]));
  const overdue=grouped.overdue.reduce((sum,alert)=>sum+Number(alert.amount),0);
  const currency=alerts[0]?.currency;
  const emptyStates={overdue:'No overdue fees to review.',fee_due:'No fees due in the next 3 days.',expiry:'No memberships expiring in the next 7 days.'};
  const contexts={overdue:'Unpaid fees from previous billing months.',fee_due:'Fees due in the next 3 days.',expiry:'Memberships ending in the next 7 days.'};
  panel.innerHTML=`<section class="card dues-worklist">
    <div class="dues-worklist-header"><h2>Dues &amp; renewals</h2>${dashboard?'<button type="button" class="secondary" data-full-dues>View full worklist</button>':''}</div>
    <div class="dues-filters" role="group" aria-label="Filter member alerts">${Object.entries(filters).map(([kind,label])=>
      `<button type="button" class="secondary" data-dues-kind="${kind}"><span>${label}</span><span class="dues-filter-count">${grouped[kind].length}</span></button>`).join('')}</div>
    <p class="dues-context" data-dues-context role="status"></p>
    <div data-dues-rows></div></section>`;
  const container=panel.querySelector('[data-dues-rows]');
  function show(kind){
    const items=grouped[kind]||[];
    panel.querySelector('[data-dues-context]').textContent=
      (kind==='overdue'&&currency?memberMoney({currency},overdue)+' overdue. ':'')+contexts[kind]+
      (dashboard&&items.length>5?' Showing 5 of '+items.length+'.':'');
    panel.querySelectorAll('[data-dues-kind]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.duesKind===kind)));
    container.innerHTML=items.length?items.slice(0,dashboard?5:items.length).map((item,index)=>`<div class="item dues-row">
      <div><strong>${safe(item.full_name||item.email)}</strong><span class="sub">${kind==='overdue'?'Through':kind==='expiry'?'Expires':'Due'} ${safe(kind==='overdue'?item.due_on.slice(0,7):item.due_on)}</span></div>
      <strong class="dues-value">${item.amount==null?'':safe(memberMoney(item,item.amount))}</strong>
      <button type="button" class="secondary" data-dues-item="${index}">${kind==='expiry'?'Open membership':'Open member payments'}</button></div>`).join(''):'<p>'+emptyStates[kind]+'</p>';
    container.onclick=event=>{
      const button=event.target.closest('[data-dues-item]');
      if(!button)return;
      view='Members';
      void render({reminderTarget:items[Number(button.dataset.duesItem)]});
    };
  }
  panel.querySelectorAll('[data-dues-kind]').forEach(button=>button.onclick=()=>show(button.dataset.duesKind));
  const full=panel.querySelector('[data-full-dues]');
  if(full)full.onclick=()=>{view='Alerts';void render({duesKind:panel.querySelector('[aria-pressed=true]').dataset.duesKind})};
  show(initialKind);
}

async function renderMemberPayments(panel,member,api,signal,{savedReceipts=[]}={}){
  const memberId=encodeURIComponent(member.id);
  const [history,terms]=await Promise.all([
    api('/members/'+memberId+'/history'),api('/memberships?member_id='+memberId)
  ]);
  if(!panel.isConnected)return;
  const unpaid=terms.filter(term=>Number(term.price)>Number(term.paid));
  const balance=unpaid.reduce((sum,term)=>sum+Number(term.price)-Number(term.paid),0);
  const amount=value=>memberMoney(member,value);
  const summary=panel.closest('[data-card-member]').querySelector('[data-member-balance]');
  member.balance_due=balance;
  summary.textContent=amount(balance);
  const selectedBalance=panel.closest('.members-roster')?.querySelector('[data-preview-balance]');
  if(selectedBalance&&panel.closest('[data-member-selected]'))selectedBalance.textContent=amount(balance);
  summary.parentElement.toggleAttribute('data-balance-due',balance>0);
  const phone=member.whatsapp_phone;
  const whatsApp=text=>/^\+[1-9]\d{7,14}$/.test(phone||'')?`<a class="member-contact" target="_blank" rel="noopener" href="https://wa.me/${phone.slice(1)}?text=${encodeURIComponent(text)}">Review in WhatsApp</a>`:'';
  const paymentRows=history.payments.map(payment=>`<div class="item dues-row">
    <span><strong>${safe(amount(payment.amount))}</strong> · ${safe(paymentMethods[payment.method]||payment.method)} · ${safe(payment.billing_month?.slice(0,7)||'Legacy payment')}${payment.reference?' · '+safe(payment.reference):''}</span>
    <div class="row"><button type="button" class="secondary" data-share-member-receipt="${safe(payment.id)}">Share receipt</button>
    <button type="button" class="secondary" data-receipt="${safe(payment.id)}">Print receipt</button></div></div>`).join('');
  panel.innerHTML=`<div class="member-payment-summary"><p>Total unpaid plan balance<strong>${safe(amount(balance))}</strong></p>
    ${balance>0?'<button type="button" class="secondary" data-draft-reminder>Draft payment reminder</button>':''}</div>
    ${savedReceipts.length?'<p class="member-payment-saved" role="status"><strong>Payment recorded.</strong> Print or share the receipt below.</p>':''}
    <div data-member-message></div>
    ${unpaid.length?`<form class="form member-payment-form" id="memberPayment-${safe(member.id)}">
      <h3 class="member-payment-title">Record a payment</h3>
      <label>Membership<select name="membership_id" required>${unpaid.map(term=>option(term.id,term.plan+' · '+term.starts_on+' to '+term.ends_on)).join('')}</select></label>
      <label>Billing month<select name="billing_month" required></select></label>
      <label>Amount received (${safe(member.currency||'PKR')})<input name="amount" type="number" min="0.01" step="0.01" required></label>
      <label>Method<select name="method">${Object.entries(paymentMethods).map(([id,label])=>option(id,label)).join('')}</select></label>
      <label>Payment reference (optional)<input name="reference" maxlength="120"></label>
      <p data-payment-hint></p><button class="primary" type="submit" disabled>Record payment</button>
    </form><details><summary>Billing schedule for selected membership</summary><div class="member-record-table" data-member-schedule></div></details>` : ''}
    <h3>Payment history</h3>${paymentRows||'<p>No payments recorded.</p>'}`;
  const message=panel.querySelector('[data-member-message]');
  function showMessage(label,text,receipts=[]){
    message.innerHTML=`<label>${label}<textarea rows="4">${safe(text)}</textarea></label>
      <div class="row"><button type="button" class="secondary" data-copy-member-message>Copy message</button>
      ${receipts.length?`<button type="button" class="secondary" data-print-member-receipts>Print receipt${receipts.length===1?'':'s'}</button>`:''}<span data-copy-status role="status"></span></div>`;
    const field=message.querySelector('textarea');
    const actions=message.querySelector('.row');
    const print=actions.querySelector('[data-print-member-receipts]');
    if(print)print.onclick=()=>openPaymentReceipt(()=>receipts);
    const syncLink=()=>{actions.querySelector('a')?.remove();actions.insertAdjacentHTML('beforeend',whatsApp(field.value))};
    field.oninput=syncLink;
    syncLink();
    message.querySelector('[data-copy-member-message]').onclick=async()=>{
      try{await navigator.clipboard.writeText(field.value);message.querySelector('[data-copy-status]').textContent='Copied'}
      catch{field.focus();field.select();message.querySelector('[data-copy-status]').textContent='Copy the selected text'}
    };
    field.focus();
  }
  const draft=panel.querySelector('[data-draft-reminder]');
  if(draft)draft.onclick=()=>showMessage('Payment reminder',
    `Hi ${member.full_name||'there'}, your remaining membership plan balance is ${amount(balance)}. Please contact the gym if you have questions or have already paid. Thank you.`);
  async function shareReceipts(ids){
    const receipts=await Promise.all(ids.map(id=>api('/fees/'+encodeURIComponent(id)+'/receipt')));
    if(!message.isConnected)return;
    showMessage('Payment receipt',receipts.map(receipt=>
      `${receipt.gym} payment receipt
Member: ${member.full_name||receipt.member}
${receipt.currency} ${receipt.amount} · ${paymentMethods[receipt.method]||receipt.method}
Billing month: ${receipt.billing_month||'N/A'}
Paid on: ${new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:me.timezone}).format(new Date(receipt.paid_at))}
Receipt ID: ${receipt.id}`).join('\n\n'),receipts.map(receipt=>({...receipt,member:member.full_name||receipt.member})));
  }
  panel.querySelectorAll('[data-share-member-receipt]').forEach(button=>button.onclick=async()=>{
    try{await shareReceipts([button.dataset.shareMemberReceipt])}
    catch(error){if(!signal.aborted)notice(error.message,true)}
  });
  if(savedReceipts.length)void shareReceipts(savedReceipts.map(receipt=>receipt.id)).catch(error=>{if(!signal.aborted)notice(error.message,true)});
  const form=panel.querySelector('form');
  if(!form)return;
  const {membership_id,billing_month,amount:received}=form.elements;
  const submit=form.querySelector('[type="submit"]');
  const hint=form.querySelector('[data-payment-hint]');
  const target=panel.parentElement.dataset;
  if(unpaid.some(term=>term.id===target.targetMembership))membership_id.value=target.targetMembership;
  let periods=[],request=0;
  function updateAmount(){
    const index=periods.findIndex(period=>period.month===billing_month.value);
    const term=unpaid.find(term=>term.id===membership_id.value);
    const period=periods[index];
    if(!period){submit.disabled=true;return}
    const maximum=Math.min(Number(term.price)-Number(term.paid),periods.slice(index).reduce((sum,item)=>sum+item.due,0));
    received.max=maximum.toFixed(2);
    received.value=Math.min(maximum,period.due).toFixed(2);
    hint.textContent='Selected month balance '+amount(period.due)+' · Available from this month '+amount(maximum);
    submit.disabled=false;
  }
  async function loadSchedule(preferredMonth){
    const current=++request;
    submit.disabled=true;
    billing_month.disabled=true;
    received.value='';
    hint.textContent='Loading billing months…';
    try{
      const billing=await api('/fees/billing?'+new URLSearchParams({membership_id:membership_id.value}));
      if(current!==request||!form.isConnected)return;
      panel.querySelector('[data-member-schedule]').innerHTML=`<table class="analytics-table" aria-label="Billing schedule">
        <thead><tr><th scope="col">Month</th><th scope="col">Status</th><th scope="col">Scheduled balance</th></tr></thead>
        <tbody>${billing.schedule.map(period=>`<tr><th scope="row">${safe(period.month)}</th><td>${safe(period.status)}</td><td>${safe(amount(period.due))}</td></tr>`).join('')}</tbody>
      </table>`;
      periods=billing.schedule.filter(period=>period.due>0);
      billing_month.innerHTML=periods.map(period=>option(period.month,period.month+' · '+amount(period.due),preferredMonth)).join('');
      billing_month.disabled=!periods.length;
      hint.textContent=periods.length?'':'No unpaid billing months.';
      updateAmount();
    }catch(error){if(current===request&&!signal.aborted)hint.textContent=error.message}
  }
  membership_id.onchange=()=>void loadSchedule();
  billing_month.onchange=updateAmount;
  bindForm(form,data=>api('/fees','POST',{...data,amount:Number(data.amount)}),{financial:true,onSaved:async result=>{
    form.remove();
    try{await renderMemberPayments(panel,member,api,signal,{savedReceipts:result.receipts})}
    catch(error){if(!signal.aborted)notice('Payment recorded. Reopen the member to refresh the balance and share the receipt.',true)}
    void refreshOwnerNotifications();
  }});
  await loadSchedule(target.targetMonth);
}

async function renderMemberAccess(panel,member,api,signal,updateList){
  panel.innerHTML='<p>Loading member access…</p>';
  const loading=panel.firstElementChild;
  const path='/members/'+encodeURIComponent(member.id);
  try{
    const freeze=await api(path+'/freeze');
    if(!loading.isConnected)return;
    panel.innerHTML='<h3>Pause attendance access</h3><p>Visits are paused on these dates. Membership expiry and billing stay on their existing schedule.</p>'+
      '<form id="freezeForm" class="form"><label>First day<input type="date" name="starts_on" value="'+safe(freeze.starts_on||localDay())+'" required></label>'+
      '<label>Last day<input type="date" name="ends_on" value="'+safe(freeze.ends_on||localDay())+'" required></label>'+
      '<button class="secondary">Save freeze</button>'+(freeze.starts_on?'<button type="button" class="secondary" id="clearFreeze">Remove freeze</button>':'')+'</form>'+
      '<h3>WhatsApp reminder consent</h3><p>Save a number only after the member agrees to receive membership and payment reminders. Clear the number to withdraw consent.</p>'+
      (member.joined_on?'<form id="memberWhatsApp" class="form"><label>Opted-in mobile number<input type="tel" name="phone" pattern="[+][1-9][0-9]{7,14}" placeholder="+923001234567" value="'+safe(member.whatsapp_phone)+'"></label>'+
      '<button class="secondary">Save consent</button></form>':'<p>A member profile is required to record consent.</p>');
    const restore=async(message)=>{
      const saved=await api(path+'/freeze');
      const today=localDay();
      member.frozen=saved.starts_on!==null&&saved.starts_on<=today&&saved.ends_on>=today;
      if(panel.isConnected&&panel.querySelector('#freezeForm'))await renderMemberAccess(panel,member,api,signal,updateList);
      updateList();
      notice(message);
    };
    panel.querySelector('#freezeForm').onsubmit=async event=>{
      event.preventDefault();
      try{
        await api(path+'/freeze','PUT',formData(event.currentTarget));
        await restore('Freeze saved');
      }catch(error){if(!signal.aborted)notice(error.message,true)}
    };
    const remove=panel.querySelector('#clearFreeze');
    if(remove)remove.onclick=async()=>{
      try{
        await api(path+'/freeze','DELETE');
        await restore('Freeze removed');
      }catch(error){if(!signal.aborted)notice(error.message,true)}
    };
    const consent=panel.querySelector('#memberWhatsApp');
    if(consent)consent.onsubmit=async event=>{
      event.preventDefault();
      const phone=formData(event.currentTarget).phone.trim()||null;
      try{
        await api(path+'/whatsapp','PUT',{phone});
        member.whatsapp_phone=phone;
        notice(phone?'Consent saved':'Consent withdrawn');
      }catch(error){if(!signal.aborted)notice(error.message,true)}
    };
  }catch(error){
    if(!signal.aborted&&loading.isConnected)panel.textContent=error.message;
  }
}
function bind(id,handler,options){bindForm($('#'+id),handler,options)}
function bindForm(node,handler,{financial=false,onSaved}={}){
  const controller=renderController;
  let pending=false;
  const inMemory=new Map();
  node.addEventListener('submit',async event=>{
    event.preventDefault();
    if(pending)return;
    pending=true;
    const submitters=[...node.querySelectorAll('button:not([type]),button[type="submit"],input[type="submit"]')].filter(button=>!button.disabled);
    submitters.forEach(button=>button.disabled=true);
    const data=formData(node);
    let storageKey;
    try{
      if(financial){
        const canonical={...data,amount:Number(data.amount)};
        if(typeof canonical.description==='string')canonical.description=canonical.description.trim();
        const payload=JSON.stringify(Object.entries(canonical).sort(([a],[b])=>a.localeCompare(b)));
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
        const fingerprint=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
        storageKey=['tx-financial',me.gym_id,me.id,node.id,fingerprint].join(':');
        try{data.request_id=sessionStorage.getItem(storageKey)}catch{}
        data.request_id||=inMemory.get(storageKey)||crypto.randomUUID();
        inMemory.set(storageKey,data.request_id);
        try{sessionStorage.setItem(storageKey,data.request_id)}catch{}
      }
      const result=await handler(data);
      if(storageKey){
        inMemory.delete(storageKey);
        try{sessionStorage.removeItem(storageKey)}catch{}
      }
      if(controller.signal.aborted)return;
      if(onSaved){await onSaved(result);return}
      const rendering=render();
      const updatedView=renderController;
      await rendering;
      if(!updatedView.signal.aborted)notice('Saved successfully');
    }catch(error){if(!controller.signal.aborted)notice(error.message,true)}
    finally{
      pending=false;
      submitters.forEach(button=>button.disabled=false);
    }
  });
}
function paymentReceiptDocument(receipts){
  const pages=receipts.map(receipt=>{
    const paidAt=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:me.timezone})
      .format(new Date(receipt.paid_at));
    const amount=receipt.currency+' '+receipt.amount;
    const details=[
      ['Member',receipt.member],['Paid on',paidAt],
      ['Payment method',paymentMethods[receipt.method]||receipt.method],['Receipt number',receipt.id],
      ...(receipt.reference?[['Payment reference',receipt.reference]]:[])
    ];
    return `<article class="receipt">
      <header class="receipt-header">
        <p class="gym">${safe(receipt.gym)}</p>
        <h1>Payment Receipt</h1>
      </header>
      <dl class="receipt-details">${details.map(([label,value])=>
        `<div><dt>${safe(label)}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>
      <table aria-label="Payment details">
        <thead><tr><th scope="col">Membership plan</th><th scope="col">Billing month</th>
          <th scope="col" class="money">Payment</th></tr></thead>
        <tbody><tr><td>${safe(receipt.plan)}</td><td>${safe(receipt.billing_month||'Not recorded')}</td>
          <td class="money">${safe(amount)}</td></tr></tbody>
      </table>
      <div class="receipt-total"><span>Amount paid</span><strong>${safe(amount)}</strong></div>
      <footer class="receipt-footer">
        <p>Payment recorded by gym staff. Not proof of bank settlement.</p><span>TrainerX</span>
      </footer>
    </article>`;
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>TrainerX Receipt</title>
    <style>
      @font-face{font-family:Geist;src:url(${safe(location.origin)}/fonts/geist-latin.woff2) format("woff2");font-weight:100 900;font-display:swap}
      *{box-sizing:border-box}
      body{margin:0;padding:28px 16px;font:14px/1.5 Geist,system-ui,sans-serif;color:#171717;background:#f2f2f2}
      .receipt{max-width:680px;margin:0 auto 24px;padding:clamp(16px,5vw,40px);background:#fff;
        border:1px solid #d4d4d4;border-radius:12px;overflow-wrap:anywhere}
      .receipt-header{padding:16px 0 18px;border-top:5px solid #262626;border-bottom:1px solid #b4b4b4}
      .gym,h1,.receipt-footer p{margin:0}
      .gym{font-size:16px;font-weight:650}
      h1{margin-top:4px;font-size:clamp(28px,6vw,40px);line-height:1.1;letter-spacing:-.04em}
      .receipt-details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 20px;margin:22px 0}
      dt,th,.receipt-footer{font-size:12px;color:#444}
      dt{margin-bottom:2px}
      dd{margin:0;font-weight:600}
      table{width:100%;border-collapse:collapse;text-align:left}
      th,td{padding:9px 6px;border-bottom:1px solid #b4b4b4}
      th:first-child,td:first-child{padding-left:0}
      th:last-child,td:last-child{padding-right:0}
      .money{text-align:right;font-variant-numeric:tabular-nums}
      .receipt-total{display:flex;justify-content:space-between;align-items:baseline;gap:10px;
        margin-top:16px;padding:10px 0;border-block:2px solid #262626;font-weight:650}
      .receipt-total strong{font-size:clamp(20px,5vw,28px);text-align:right;font-variant-numeric:tabular-nums}
      .receipt-footer{display:flex;justify-content:space-between;gap:16px;margin-top:22px}
      .receipt-footer span{font-weight:750}
      @page{margin:14mm}
      @media print{
        body{padding:0;background:#fff}
        .receipt{padding:0;border:0;border-radius:0;margin:0 auto}
        .receipt+.receipt{break-before:page}
        .receipt-header,.receipt-details>div,tr,.receipt-total,.receipt-footer{break-inside:avoid}
      }
    </style></head><body>${pages.join('')}</body></html>`;
}
async function openPaymentReceipt(loadReceipts,asFile=false){
  const popup=asFile?null:window.open('','_blank');
  if(!asFile&&!popup){notice('Allow pop-ups to print receipts',true);return}
  try{
    const receipts=await loadReceipts();
    const documentHtml=paymentReceiptDocument(receipts);
    if(asFile){download('trainerx-receipt-'+receipts[0].id+'.html','text/html;charset=utf-8',documentHtml);return}
    popup.document.write(documentHtml);
    popup.document.close();
    await popup.document.fonts?.ready;
    if(!popup.closed){popup.focus();popup.print()}
  }catch(error){popup?.close();notice(error.message,true)}
}
$('#content').addEventListener('click',event=>{
  const button=event.target.closest('[data-receipt]');
  if(!button)return;
  const id=encodeURIComponent(button.dataset.receipt);
  void openPaymentReceipt(async()=>[await api('/fees/'+id+'/receipt')],button.hasAttribute('data-download-receipt'));
});
const sidebarPanel=$('#sidebarPanel');
const sidebarBody=sidebarPanel.querySelector('.sidebar-panel-body');
let notificationController,notificationTimer,notificationRequest,notificationData;
let panelType, completedReminders, showingDone=false, panelRequest=0;
const reminderLabels={expiry:'Membership expires',overdue:'Overdue balance',fee_due:'Fee due soon'};
let sidebarCollapsed=false;
try{sidebarCollapsed=localStorage.getItem('tx-sidebar-collapsed')==='true'}catch{}
function updateSidebarLayout(){
  $('#workspace').toggleAttribute('data-sidebar-collapsed',sidebarCollapsed);
  const toggle=$('#sidebarToggle');
  toggle.setAttribute('aria-expanded',String(!sidebarCollapsed));
  toggle.setAttribute('aria-label',sidebarCollapsed?'Expand sidebar':'Collapse sidebar');
}
function renderSidebar(navView){
  const link=id=>`<a class="nav-link${navView===id?' active':''}" href="${safe(viewURL(id))}"
    title="${safe(pageLabel(id))}" data-view="${safe(id)}"${navView===id?' aria-current="page"':''}>${navIcon(id)}<span class="nav-label">${safe(pageLabel(id))}</span></a>`;
  const tool=(name,extra='')=>`<button type="button" class="nav-link" data-sidebar-panel="${name}" title="${name}" aria-haspopup="dialog">
    ${navIcon(name)}<span class="nav-label">${name}</span>${extra}</button>`;
  const alerts=me.role==='owner'?tool('Notifications','<span class="sidebar-count hidden" aria-hidden="true"></span>'):'';
  const group=(label,items)=>items?`<div class="nav-group"><span class="nav-group-label">${label}</span>${items}</div>`:'';
  const available=views[me.role];
  const finance=['Fees','Financials'];
  const navigation=['owner','reception'].includes(me.role)?
    group('Operations',available.filter(id=>!finance.includes(id)).map(link).join(''))+
    group('Finance',available.filter(id=>finance.includes(id)).map(link).join(''))+
    group('Alerts',alerts):available.map(link).join('');
  $('#nav').innerHTML=`<div class="workspace-sidebar-heading">
      <strong id="sidebarGymName">${safe(me.gym_name||'TrainerX')}</strong>
      <button type="button" id="sidebarToggle" aria-controls="sidebarLinks"><span aria-hidden="true">‹</span></button></div>
    <div id="sidebarLinks" class="sidebar-navigation">${navigation}</div>
    <div class="sidebar-tools">${tool('Help')}${tool('Settings')}${me.role==='owner'?tool('Share'):''}</div>`;
  updateSidebarLayout();
  updateNotificationBadge();
}
const headerNotifications=$('#headerNotifications');
headerNotifications.innerHTML=navIcon('Notifications')+'<span class="sidebar-count hidden" aria-hidden="true"></span>';
headerNotifications.onclick=()=>openSidebarPanel('Notifications');
function updateNotificationBadge(){
  const count=notificationData?.unread??0;
  for(const button of [headerNotifications,$('[data-sidebar-panel="Notifications"]')]){
    if(!button)continue;
    const badge=button.querySelector('.sidebar-count');
    badge.textContent=count>99?'99+':String(count);
    badge.classList.toggle('hidden',count===0);
    button.setAttribute('aria-label',count?`Notifications, ${count} unread reminders`:'Notifications');
  }
}
function stopOwnerNotifications(){
  reminderToast.classList.add('hidden');
  notificationController?.abort();
  notificationController=null;
  clearInterval(notificationTimer);
  notificationTimer=null;
  notificationRequest=null;
  notificationData=null;
  completedReminders=null;
  panelRequest++;
}
const reminderPopupSessionKey='tx-reminder-popup-shown';
const reminderToast=$('#reminderToast');
let reminderPopupShown=false;
function maybeShowReminderPopup(){
  if(reminderPopupShown||!notificationController||!notificationData?.total||
    notificationData.popup_silenced||document.visibilityState!=='visible'||
    (sidebarPanel.open&&panelType!=='Notifications'))return;
  reminderPopupShown=true;
  try{sessionStorage.setItem(reminderPopupSessionKey,'1')}catch{}
  if(!sidebarPanel.open){
    updateReminderToast();
    reminderToast.querySelector('[data-toast-error]').textContent='';
    reminderToast.classList.remove('hidden');
  }
}
function updateReminderToast(){
  const count=notificationData?.total??0;
  if(!count||notificationData.popup_silenced)reminderToast.classList.add('hidden');
  reminderToast.querySelector('[data-toast-summary]').textContent=count===1?'1 active reminder':count+' active reminders';
}
async function silenceReminderPopups(){
  const controller=notificationController;
  await api('/owner-notifications/preferences','PUT',{popup_silenced:true});
  await notificationRequest;
  if(!controller||controller!==notificationController)return false;
  if(notificationData)notificationData.popup_silenced=true;
  updateReminderToast();
  return true;
}
reminderToast.querySelector('.reminder-toast-close').onclick=()=>reminderToast.classList.add('hidden');
reminderToast.querySelector('[data-review-reminders]').onclick=()=>openSidebarPanel('Notifications');
reminderToast.querySelector('[data-silence-reminder-popups]').onclick=async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  try{await silenceReminderPopups()}
  catch(error){reminderToast.querySelector('[data-toast-error]').textContent=error.message}
  finally{button.disabled=false}
};
sidebarPanel.addEventListener('close',maybeShowReminderPopup);
function startOwnerNotifications(){
  stopOwnerNotifications();
  if(me.role!=='owner')return;
  try{reminderPopupShown=sessionStorage.getItem(reminderPopupSessionKey)==='1'}catch{}
  notificationController=new AbortController();
  void refreshOwnerNotifications();
  notificationTimer=setInterval(()=>{
    if(document.visibilityState==='visible')void refreshOwnerNotifications();
  },5*60_000);
}
function refreshOwnerNotifications(){
  if(!notificationController)return Promise.resolve();
  if(notificationRequest)return notificationRequest;
  const {signal}=notificationController;
  notificationRequest=api('/owner-notifications','GET',undefined,signal).then(data=>{
    if(signal.aborted)return;
    const changed=JSON.stringify(notificationData)!==JSON.stringify(data);
    notificationData=data;
    updateReminderToast();
    updateNotificationBadge();
    if(changed&&sidebarPanel.open&&panelType==='Notifications'&&!showingDone)showNotificationPanel();
    maybeShowReminderPopup();
  }).catch(()=>{
    if(!signal.aborted&&sidebarPanel.open&&panelType==='Notifications'&&!notificationData)
      sidebarBody.innerHTML='<p role="status">Unable to load reminders. Close and reopen Notifications to try again.</p>';
  }).finally(()=>{if(!signal.aborted)notificationRequest=null});
  return notificationRequest;
}
function showNotificationPanel(){
  const data=showingDone?completedReminders:notificationData;
  const dateFormat=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const reminders=data?.items.map((item,index)=>{
    const date=dateFormat.format(new Date(item.due_on+'T00:00:00Z'));
    const amount=item.amount==null?'':new Intl.NumberFormat(undefined,{style:'currency',currency:item.currency})
      .format(Number(item.amount))+' · ';
    const unread=item.status==='unread';
    const action=item.kind==='expiry'?'Open membership':'Open member payments';
    return `<li data-reminder-index="${index}">
      <button type="button" class="sidebar-reminder-link" data-open-reminder ${unread?'data-unread':''}>
        <strong>${safe(item.member)}</strong><small>${safe(reminderLabels[item.kind]+' · '+amount+date)}</small>
        <small>${action} →</small>
      </button>
      <div class="sidebar-reminder-controls">
        <button class="secondary" type="button" data-reminder-status="${unread?'read':'unread'}">${unread?'Mark as read':'Mark as unread'}</button>
        ${showingDone?'':'<button class="secondary" type="button" data-reminder-status="done">Done</button>'}
      </div>
    </li>`;
  }).join('');
  sidebarBody.innerHTML=`<div class="sidebar-panel-actions" aria-label="Reminder list">
    <button type="button" class="secondary" data-reminder-list="active" aria-pressed="${!showingDone}">Active</button>
    <button type="button" class="secondary" data-reminder-list="done" aria-pressed="${showingDone}">Done</button>
    ${!showingDone&&data?.total&&!data.popup_silenced?'<button type="button" class="secondary" data-silence-reminder-popups>Silence login pop-ups</button>':''}
    </div><p data-reminder-message role="status">${!data?'Loading reminders…':data.total?
    `${data.total} ${showingDone?'completed':'active'} · Showing ${data.items.length}`:
    showingDone?'No completed reminders for current memberships or fees.':'No active reminders.'}</p>
    <ul class="sidebar-reminders">${reminders||''}</ul>`;
}
async function loadCompletedReminders(){
  const requestId=++panelRequest;
  try{
    const data=await api('/owner-notifications?done=true','GET',undefined,notificationController?.signal);
    if(requestId!==panelRequest)return;
    completedReminders=data;
    if(requestId===panelRequest&&sidebarPanel.open&&panelType==='Notifications'&&showingDone)showNotificationPanel();
  }catch(error){
    if(requestId===panelRequest&&sidebarPanel.open&&panelType==='Notifications'&&showingDone)
      sidebarBody.querySelector('[data-reminder-message]').textContent=error.message;
  }
}
async function saveReminderStatus(item,status){
  const {membership_id,kind,due_on}=item;
  await api('/owner-notifications/status','PUT',{membership_id,kind,due_on,status});
  await notificationRequest;
  await refreshOwnerNotifications();
}
async function loadReminderPreferences(form){
  try{
    await refreshOwnerNotifications();
    if(!form.isConnected)return;
    if(!notificationData)throw Error('Unable to load reminder preferences. Reopen Settings to retry.');
    for(const input of form.querySelectorAll('input[data-reminder-kind]'))input.checked=!notificationData.disabled.includes(input.value);
    form.elements.login_popups.checked=!notificationData.popup_silenced;
    form.querySelector('fieldset').disabled=false;
  }catch(error){
    if(form.isConnected)form.querySelector('[role="status"]').textContent=error.message;
  }
}
function openSidebarPanel(name){
  panelType=name;
  $('#sidebarPanelTitle').textContent=name;
  if(name==='Notifications'){reminderToast.classList.add('hidden');showingDone=false;showNotificationPanel();void refreshOwnerNotifications()}
  if(name==='Help'){
    const topics=me.role==='owner'?[
      ['Members','Open a member profile to manage memberships and review attendance.'],
      ['Payments','Choose a member and a billing month to record payment.'],
      ['Attendance QR','Display the entrance QR so members can check in with their code.'],
      ['Notifications','Review membership expiries, upcoming fees, and overdue balances.']
    ]:[['Navigation','Use the sidebar to open the tools available to your account.'],
       ['Access','Contact your gym owner if you need help with your account or permissions.']];
    sidebarBody.innerHTML='<dl>'+topics.map(([label,detail])=>'<dt><strong>'+safe(label)+'</strong></dt><dd>'+safe(detail)+'</dd>').join('')+'</dl>';
  }
  if(name==='Settings'){
    const appearance=window.trainerXAppearance;
    const colors=window.trainerXColors;
    const accents=[['Gray',colors.defaultAccent],['Blue','#356cbd'],['Teal','#168275'],
      ['Violet','#7558ad'],['Rose','#ae4b70'],['Amber','#986221']];
    const densityLabels=['Relaxed','Standard','Tight'];
    sidebarBody.innerHTML=`<div class="settings-panel"><section class="settings-section theme-settings" aria-labelledby="appearanceHeading">
      <div><h3 id="appearanceHeading">Themes</h3><p>Customize the visual style of your workspace.</p></div>
      <div class="theme-segments" role="group" aria-label="App theme">
        ${['auto','light','dark'].map(mode=>`<button type="button" data-app-theme="${mode}" aria-pressed="${appearance.theme()===mode}">${mode[0].toUpperCase()+mode.slice(1)}</button>`).join('')}
      </div>
      <div><h4 id="accentHeading">Accent color</h4><div class="theme-swatches" role="group" aria-labelledby="accentHeading">
        ${accents.map(([name,color])=>`<button type="button" data-accent-color="${color}" style="--swatch:${color}"${color===colors.defaultAccent?' data-default-accent':''} aria-pressed="false">
          <span class="theme-swatch-preview" aria-hidden="true"></span><span>${name}</span>
        </button>`).join('')}
      </div><div class="theme-custom-accent">
        <label for="appAccent">Custom color</label><input type="color" id="appAccent">
      </div></div>
      <div><label for="themeDensity">Density</label><input id="themeDensity" type="range" min="0" max="2" step="1" value="${densityLabels.findIndex(label=>label.toLowerCase()===appearance.get('density'))}">
        <div class="theme-ticks" aria-hidden="true"><span>Relaxed</span><span>Standard</span><span>Tight</span></div></div>
      <label class="theme-font">Interface font<select id="themeFont">${appearance.fonts().map(font=>option(font,font,appearance.get('font'))).join('')}</select></label>
      <div><label for="themeRadius">Corner radius</label><input id="themeRadius" type="range" min="4" max="16" step="4" value="${appearance.get('radius')}">
        <div class="theme-ticks" aria-hidden="true"><span>4</span><span>8</span><span>12</span><span>16</span></div></div>
      <label class="theme-switch"><input type="checkbox" role="switch" id="themeMotion" ${appearance.get('motion')==='on'?'checked':''}><span>Smooth animations<small>Animate interface transitions.</small></span></label>
      <label class="theme-switch"><input type="checkbox" role="switch" id="themeFocus" ${appearance.get('focus')==='bold'?'checked':''}><span>Bold focus rings<small>Make keyboard focus easier to see.</small></span></label>
      <details class="theme-extra"><summary>Entrance QR color</summary>
        <div class="theme-custom-accent"><label for="qrAccent">QR color</label><input type="color" id="qrAccent">
          <button class="secondary" type="button" id="resetQr">Reset</button></div>
        <p class="sub">Light QR colors are darkened for scanning.</p>
      </details></section>
      ${me.role==='owner'?`
      <section class="settings-section"><h3>Currency</h3>
        <p>Choose how monetary amounts are labelled throughout this gym workspace.</p>
        <label for="settingsCurrency">Display currency</label>
        <select id="settingsCurrency" disabled><option>Loading currency…</option></select>
        <p class="sub">Changing currency changes the display label only; existing amounts are not converted.</p>
        <button class="secondary" type="button" id="saveSettingsCurrency" disabled>Save currency</button>
        <p id="settingsCurrencyStatus" role="status"></p>
      </section>
      <section class="settings-section"><h3>Gym settings</h3><button class="secondary" type="button" data-gym-settings>Open gym settings</button></section>`:''}</div>`;
    if(me.role==='owner'){
      const currencySelect=sidebarBody.querySelector('#settingsCurrency');
      const currencyStatus=sidebarBody.querySelector('#settingsCurrencyStatus');
      const saveCurrency=sidebarBody.querySelector('#saveSettingsCurrency');
      let currentCurrency;
      api('/gym-account').then(account=>{
        currentCurrency=account.currency;
        currencySelect.innerHTML=currencyOptions(currentCurrency);
        currencySelect.disabled=false;
      }).catch(error=>{currencyStatus.textContent=error.message});
      currencySelect.onchange=()=>{saveCurrency.disabled=currencySelect.value===currentCurrency};
      saveCurrency.onclick=async()=>{
        saveCurrency.disabled=true;
        currencySelect.disabled=true;
        currencyStatus.textContent='Saving…';
        try{
          const result=await api('/gym-account/currency','PUT',{currency:currencySelect.value});
          currentCurrency=result.currency;
          currencySelect.innerHTML=currencyOptions(currentCurrency);
          currencyStatus.textContent='Currency saved.';
          await render();
        }catch(error){currencyStatus.textContent=error.message}
        finally{
          currencySelect.disabled=false;
          saveCurrency.disabled=currencySelect.value===currentCurrency;
        }
      };
      sidebarBody.querySelector('.settings-panel').insertAdjacentHTML('beforeend',`<form id="sidebarReminderPreferences" class="settings-section" aria-labelledby="notificationSettingsHeading">
        <h3 id="notificationSettingsHeading">Owner notifications</h3>
        <fieldset class="settings-notifications" aria-labelledby="notificationSettingsHeading" disabled>
          <label class="settings-row"><span>Show reminders when signing in</span><input type="checkbox" name="login_popups"></label>
          <label class="settings-row"><span>Memberships expiring within 7 days</span><input type="checkbox" data-reminder-kind value="expiry"></label>
          <label class="settings-row"><span>Fees due within 3 days</span><input type="checkbox" data-reminder-kind value="fee_due"></label>
          <label class="settings-row"><span>Overdue balances</span><input type="checkbox" data-reminder-kind value="overdue"></label>
          <button class="primary" type="submit">Save notification preferences</button>
        </fieldset><p role="status"></p>
      </form>`);
      const form=$('#sidebarReminderPreferences');
      void loadReminderPreferences(form);
      form.onsubmit=async event=>{
        event.preventDefault();
        const fieldset=form.querySelector('fieldset'), message=form.querySelector('[role="status"]');
        const disabled=[...form.querySelectorAll('input[data-reminder-kind]:not(:checked)')].map(input=>input.value);
        fieldset.disabled=true;
        message.textContent='Saving…';
        try{
          await api('/owner-notifications/preferences','PUT',{disabled,popup_silenced:!form.elements.login_popups.checked});
          await notificationRequest;
          await refreshOwnerNotifications();
          message.textContent='Notification preferences saved.';
        }catch(error){message.textContent=error.message}
        finally{fieldset.disabled=false}
      };
    }
    const themeButtons=sidebarBody.querySelectorAll('[data-app-theme]');
    themeButtons.forEach(button=>button.onclick=()=>{
      window.setTrainerXTheme(button.dataset.appTheme);
      themeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    });
    const density=$('#themeDensity'),radius=$('#themeRadius');
    const syncRanges=()=>{
      density.setAttribute('aria-valuetext',densityLabels[density.value]);
      radius.setAttribute('aria-valuetext',radius.value+' pixels');
    };
    syncRanges();
    density.oninput=()=>{appearance.set('density',densityLabels[density.value].toLowerCase());syncRanges()};
    radius.oninput=()=>{appearance.set('radius',radius.value);syncRanges()};
    $('#themeFont').onchange=event=>appearance.set('font',event.target.value);
    $('#themeMotion').onchange=event=>appearance.set('motion',event.target.checked?'on':'off');
    $('#themeFocus').onchange=event=>appearance.set('focus',event.target.checked?'bold':'standard');
    const swatches=sidebarBody.querySelectorAll('[data-accent-color]');
    const accentInput=$('#appAccent');
    const syncAccent=()=>{
      accentInput.value=colors.get('accent');
      swatches.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.accentColor===accentInput.value)));
    };
    swatches.forEach(button=>button.onclick=()=>{
      colors.set('accent',button.dataset.accentColor);
      syncAccent();
    });
    accentInput.oninput=()=>{colors.set('accent',accentInput.value);syncAccent()};
    syncAccent();
    const qrInput=$('#qrAccent');
    qrInput.value=colors.get('qr');
    qrInput.oninput=()=>colors.set('qr',qrInput.value);
    $('#resetQr').onclick=()=>{
      colors.reset('qr');
      qrInput.value=colors.get('qr');
    };
  }
  if(name==='Share'&&me.role==='owner'){
    sidebarBody.innerHTML=`<section class="settings-section" data-gym-export><h3>Export gym data</h3>
      <p>Download a formatted workbook or create a private Google Sheet in your Drive.</p>
      <div class="row"><button type="button" class="primary" data-export-xlsx>Download Excel</button>
        <button type="button" class="secondary" data-export-google disabled>Open in Google Sheets</button></div>
      <p role="status" data-export-status></p>
    </section>`;
    bindGymExport(sidebarBody.querySelector('[data-gym-export]'));
  }
  sidebarPanel.showModal();
}
let googleIdentityScript;
function loadGoogleIdentity(){
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  return googleIdentityScript??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';
    script.onload=resolve;
    script.onerror=()=>{googleIdentityScript=null;script.remove();reject(Error('Google login could not load.'))};
    document.head.append(script);
  });
}
async function fetchGymWorkbook(){
  const response=await fetch('/gym-export.xlsx',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
  if(!response.ok)throw Error('Could not export your gym workbook. Try again.');
  return response.blob();
}
function bindGymExport(panel){
  const excel=panel.querySelector('[data-export-xlsx]');
  const sheets=panel.querySelector('[data-export-google]');
  const status=panel.querySelector('[data-export-status]');
  const setBusy=busy=>{excel.disabled=busy;sheets.disabled=busy||!googleClient};
  let googleClient;
  excel.onclick=async()=>{
    setBusy(true);status.textContent='Preparing workbook…';
    try{
      const url=URL.createObjectURL(await fetchGymWorkbook());
      const link=document.createElement('a');
      link.href=url;link.download='trainerx-gym-export.xlsx';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60_000);
      status.textContent='Excel workbook downloaded.';
    }catch(error){status.textContent=error.message}
    finally{setBusy(false)}
  };
  void (async()=>{
    try{
      const {googleClientId}=await api('/gym-export/config');
      if(!panel.isConnected)return;
      if(!googleClientId){status.textContent='Google Sheets is unavailable. You can import the Excel workbook into Google Sheets.';return}
      await loadGoogleIdentity();
      if(!panel.isConnected)return;
      googleClient=window.google.accounts.oauth2.initTokenClient({
        client_id:googleClientId,scope:'https://www.googleapis.com/auth/drive.file',
        error_callback:()=>{status.textContent='Google login was closed. Try again.';setBusy(false)},
        callback:async response=>{
          try{
            if(!response.access_token)throw Error('Google Drive access was not granted.');
            if(!panel.isConnected||!me)return;
            const workbook=await fetchGymWorkbook();
            if(!panel.isConnected||!me)return;
            const boundary='trainerx-'+crypto.randomUUID();
            const metadata={name:(me.gym_name||'TrainerX')+' · Gym export',mimeType:'application/vnd.google-apps.spreadsheet'};
            const body=new Blob([
              `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
              `--${boundary}\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`,
              workbook,`\r\n--${boundary}--\r\n`
            ]);
            const upload=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{
              method:'POST',headers:{Authorization:'Bearer '+response.access_token,'Content-Type':'multipart/related; boundary='+boundary},body
            });
            if(!upload.ok)throw Error('Google Drive could not create the sheet. You can still download Excel.');
            const {id}=await upload.json();
            if(typeof id!=='string'||!/^[-_a-zA-Z0-9]+$/.test(id))throw Error('Google Drive did not return a sheet link.');
            window.location.assign('https://docs.google.com/spreadsheets/d/'+id+'/edit');
          }catch(error){status.textContent=error.message}
          finally{setBusy(false)}
        }
      });
      sheets.disabled=false;
      sheets.onclick=()=>{
        setBusy(true);status.textContent='Waiting for Google consent…';
        try{googleClient.requestAccessToken()}
        catch{status.textContent='Google login could not open.';setBusy(false)}
      };
    }catch{if(panel.isConnected)status.textContent='Google Sheets could not connect. You can still download Excel.'}
  })();
}
sidebarBody.addEventListener('click',async event=>{
  const target=event.target.closest('button');
  if(!target)return;
  if(target.hasAttribute('data-silence-reminder-popups')){
    target.disabled=true;
    try{
      if(await silenceReminderPopups()&&sidebarPanel.open&&panelType==='Notifications')sidebarPanel.close();
    }catch(error){
      if(target.isConnected)sidebarBody.querySelector('[data-reminder-message]').textContent=error.message;
    }finally{target.disabled=false}
    return;
  }
  if(target.dataset.reminderList){
    showingDone=target.dataset.reminderList==='done';
    showNotificationPanel();
    sidebarBody.querySelector('[aria-pressed="true"]')?.focus();
    if(showingDone)await loadCompletedReminders();
    return;
  }
  const row=target.closest('[data-reminder-index]');
  if(row){
    const item=(showingDone?completedReminders:notificationData)?.items[Number(row.dataset.reminderIndex)];
    if(!item)return;
    if(target.hasAttribute('data-open-reminder')){
      sidebarPanel.close();
      view='Members';
      void render({reminderTarget:item});
      if(item.status==='unread')void saveReminderStatus(item,'read').catch(()=>{});
      return;
    }
    const status=target.dataset.reminderStatus;
    if(status){
      row.querySelectorAll('button').forEach(button=>button.disabled=true);
      try{
        await saveReminderStatus(item,status);
        if(showingDone)await loadCompletedReminders();
        if(sidebarPanel.open&&panelType==='Notifications')
          sidebarBody.querySelector('[aria-pressed="true"]')?.focus();
      }catch(error){
        if(row.isConnected){
          sidebarBody.querySelector('[data-reminder-message]').textContent=error.message;
        }
      }finally{
        if(row.isConnected){
          row.querySelectorAll('button').forEach(button=>button.disabled=false);
          target.focus();
        }
      }
    }
    return;
  }
  if(target.hasAttribute('data-gym-settings')){
    sidebarPanel.close();
    view='Insight';
    await render({openGymSettings:true});
    return;
  }

});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible')void refreshOwnerNotifications();
});

$('#nav').onclick=event=>{
  if(event.target.closest('#sidebarToggle')){
    sidebarCollapsed=!sidebarCollapsed;
    try{localStorage.setItem('tx-sidebar-collapsed',String(sidebarCollapsed))}catch{}
    updateSidebarLayout();
    return;
  }
  const tool=event.target.closest('[data-sidebar-panel]');
  if(tool){openSidebarPanel(tool.dataset.sidebarPanel);return}
  const next=event.target.closest('a[data-view]')?.dataset.view;
  if(!next||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(next!==view){view=next;render();$('#mainContent').focus()}
};
window.addEventListener('popstate',()=>{
  if(!me)return;
  const next=viewFromURL();
  if(next!==view){view=next;render({replaceURL:true})}
});
$('#content').addEventListener('keydown',event=>{
  const point=event.target.closest('.trend-point');
  if(!point||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const points=point.parentElement.children;
  const index=Array.prototype.indexOf.call(points,point);
  const next=event.key==='Home'?0:event.key==='End'?points.length-1:
    Math.max(0,Math.min(points.length-1,index+(event.key==='ArrowLeft'?-1:1)));
  event.preventDefault();
  points[next].focus();
});
$('#content').addEventListener('focusin',event=>{
  const point=event.target.closest('.trend-point');
  if(!point)return;
  const last=point.parentElement.querySelector('[tabindex="0"]');
  if(last)last.tabIndex=-1;
  point.tabIndex=0;
});
$('#setupForm').onsubmit=async e=>{e.preventDefault();try{await api('/bootstrap','POST',formData(e.target));$('#setup').classList.add('hidden');$('#login').classList.remove('hidden');$('#setupNotice').textContent='';alert('Administrator created. Sign in using your new credentials.')}catch(err){$('#setupNotice').textContent=err.message;$('#setupNotice').className='error'}};
const loginEmail=$('#loginForm input[name="email"]'),recoveryEmail=$('#recoverForm input[name="email"]');
$('#topLogin').onclick=event=>{event.preventDefault();loginEmail.focus()};
const rememberedEmail=localStorage.getItem('tx-login-email');if(rememberedEmail)loginEmail.value=rememberedEmail;
loginEmail.addEventListener('input',()=>localStorage.setItem('tx-login-email',loginEmail.value));
recoveryEmail.addEventListener('input',()=>localStorage.setItem('tx-login-email',recoveryEmail.value));
$('#recoverToggle').onclick=e=>{e.preventDefault();const opening=$('#recoverForm').classList.contains('hidden');if(opening){recoveryEmail.value=loginEmail.value||sessionStorage.getItem('tx-login-email')||'';$('#loginForm').classList.add('hidden');$('#recoverToggle').textContent='Back to sign in';$('#recoverForm').classList.remove('hidden')}else{loginEmail.value=recoveryEmail.value||loginEmail.value;$('#recoverForm').classList.add('hidden');$('#loginForm').classList.remove('hidden');$('#recoverToggle').textContent='Forgot Super Admin password?'}};
$('#recoverForm').onsubmit=async e=>{e.preventDefault();try{await api('/recover-superadmin','POST',formData(e.target));loginEmail.value=recoveryEmail.value;e.target.reset();$('#recoverForm').classList.add('hidden');$('#loginForm').classList.remove('hidden');$('#recoverToggle').textContent='Forgot Super Admin password?';$('#recoverNotice').className='success';$('#recoverNotice').textContent='Password reset. Sign in with your new password.'}catch(err){$('#recoverNotice').className='error';$('#recoverNotice').textContent=err.message}};
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const submit=e.currentTarget.querySelector('button[type="submit"]');const msg=$('#loginNotice');submit.disabled=true;msg.className='sub';msg.textContent='Checking credentials…';try{const r=await api('/login','POST',formData(e.currentTarget));if((adminPortal&&r.role!=='superadmin')||(!adminPortal&&r.role==='superadmin'))throw Error(portal==='admin'?'This is a gym account. Use the Gym Owner / Staff portal.':'This is a Super Admin account. Use the Platform Super Admin portal.');token=r.token;sessionStorage.setItem('tx-token',token);sessionStorage.removeItem(reminderPopupSessionKey);me=r.user||await api('/me');msg.textContent='';submit.disabled=false;showShell()}catch(err){msg.className='error';msg.textContent=err.message==='Request failed (401)'?'Email or password incorrect. Use password recovery if needed.':err.message==='Request failed (400)'?'Enter a valid email and a password of at least 12 characters.':err.message;submit.disabled=false}});
$('#logout').onclick=async()=>{try{await api('/logout','POST')}catch{}token='';me=null;sessionStorage.removeItem('tx-token');showShell()};
(async()=>{if(token){try{me=await api('/me')}catch{token='';sessionStorage.removeItem('tx-token')}}showShell();if(!me){try{const status=await api('/setup-status');if(status.setupRequired){$('#login').classList.add('hidden');$('#setup').classList.remove('hidden')}}catch{}}})();

function showSubscriptionReceipts(gym, payments, {confirmed=false,onClose}={}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'subscription-receipts';
  dialog.setAttribute('aria-labelledby', 'subscription-receipts-title');
  dialog.innerHTML = '<header><h2 id="subscription-receipts-title">'+
    (confirmed ? 'Payment confirmed' : 'Subscription payment history')+'</h2>'+
    '<button type="button" class="secondary" data-close-receipts>Close</button></header>'+
    (payments.length ? payments.map(payment => {
      const date = new Date(payment.created_at).toISOString().slice(0,10);
      const amount = payment.currency+' '+payment.amount;
      const common = [
        ['Customer',gym.name],['Description','TrainerX '+payment.plan+' subscription'],
        ['Payment date',date],['Paid through',payment.paid_through],
        ['Payment method',payment.method.replaceAll('_',' ')],['Payment reference',payment.reference]
      ];
      const documents = [
        {title:'Payment receipt',fields:[['Receipt number',payment.id],...common,['Amount received',amount]],button:'Print / save receipt'},
        {title:'Paid invoice',fields:[['Invoice number','INV-'+payment.id],...common,
          ['Status','Paid'],['Total',amount],['Amount paid',amount],['Balance due',payment.currency+' 0.00']],button:'Print / save invoice'}
      ];
      return '<div class="subscription-documents">'+documents.map(document =>
        '<article class="subscription-receipt"><p class="subscription-doc-issuer">TrainerX · Artiosis</p>'+
        '<h3>'+document.title+'</h3><dl>'+
        document.fields.map(([label,value]) => '<dt>'+label+'</dt><dd>'+safe(value)+'</dd>').join('')+
        '</dl><button type="button" class="primary" data-print-receipt>'+document.button+'</button></article>'
      ).join('')+'</div>';
    }).join('') : '<p>No subscription payments have been recorded for '+safe(gym.name)+
      '. Confirm a received payment to generate its receipt and paid invoice.</p>');
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  }, {once:true});
  dialog.querySelector('[data-close-receipts]').onclick = () => dialog.close();
  dialog.querySelectorAll('[data-print-receipt]').forEach(button => button.onclick = () => {
    const printable = button.closest('article').cloneNode(true);
    printable.className = 'subscription-receipt-print';
    printable.querySelector('button').remove();
    document.body.append(printable);
    window.addEventListener('afterprint', () => printable.remove(), {once:true});
    window.print();
  });
  dialog.showModal();
}

function renderGymLedger(panel, gyms, api) {
  panel.innerHTML = '<section class="card gym-ledger"><h2>Gym subscription ledger</h2>'+
    '<label>Search gyms<input type="search" placeholder="Gym name, owner, or plan"></label>'+
    '<p data-ledger-count class="sub" role="status"></p>'+
    '<div class="gym-ledger-scroll"><table><thead><tr>'+
    ['Gym','Plan','Access','Paid through','Trial ends','Records'].map(label => '<th scope="col">'+label+'</th>').join('')+
    '</tr></thead><tbody></tbody></table></div></section>';
  const search = panel.querySelector('input');
  const table = panel.querySelector('tbody');
  const count = panel.querySelector('[data-ledger-count]');
  function renderRows() {
    const input = search.value.trim().toLowerCase();
    const matching = gyms.filter(gym => [gym.name, gym.owner_email, gym.subscription_plan, gym.access_status]
      .some(value => value?.toLowerCase().includes(input)));
    count.textContent = matching.length + (matching.length === 1 ? ' gym' : ' gyms');
    table.innerHTML = matching.length ? matching.map(gym =>
      '<tr><th scope="row">'+safe(gym.name)+'<small>'+safe(gym.owner_email || 'No owner')+' · '+safe(gym.currency)+'</small></th>'+
      [gym.subscription_plan, gym.access_status, gym.subscription_until, gym.trial_until].map(value =>
        '<td>'+safe(value || 'Not set')+'</td>').join('')+
      '<td><div class="gym-ledger-actions"><button type="button" class="secondary" data-gym-history="'+safe(gym.id)+'">View history</button>'+
      '<a href="#manage-gym-'+safe(gym.id)+'">Manage</a></div></td></tr>'
    ).join('') : '<tr><td colspan="6">No gyms match this search.</td></tr>';
  }
  search.addEventListener('input', renderRows);
  table.addEventListener('click', event => {
    const button = event.target.closest('[data-gym-history]');
    if (button) showGymLedgerHistory(gyms.find(gym => gym.id === button.dataset.gymHistory), api);
  });
  renderRows();
}

function showGymLedgerHistory(gym, api) {
  const dialog = document.createElement('dialog');
  dialog.className = 'subscription-receipts gym-ledger-dialog';
  dialog.setAttribute('aria-labelledby','gym-ledger-title');
  dialog.innerHTML = '<header><h2 id="gym-ledger-title">'+safe(gym.name)+' subscription history</h2>'+
    '<button type="button" class="secondary" data-close>Close</button></header>'+
    '<p class="sub">Starting records show the subscription details on file when tracking began.</p>'+
    '<div data-history></div><div class="row" data-pages></div>';
  const history = dialog.querySelector('[data-history]');
  const controls = dialog.querySelector('[data-pages]');
  const eventTitles = {baseline:'Starting record', created:'Gym created', changed:'Subscription updated', payment:'Payment recorded'};
  async function loadPage(page) {
    const focused = controls.contains(document.activeElement);
    controls.replaceChildren();
    history.setAttribute('aria-busy','true');
    history.innerHTML = '<p role="status">Loading history…</p>';
    try {
      const {entries,hasMore} = await api('/gyms/'+encodeURIComponent(gym.id)+'/subscription-ledger?page='+page);
      history.innerHTML = entries.length ? entries.map(entry => {
        const payment = entry.event_type === 'payment';
        const fields = payment
          ? [['Amount',entry.currency+' '+entry.amount],['Method',entry.method.replaceAll('_',' ')],['Reference',entry.reference]]
          : [['Trial ends',entry.trial_until],['Access setting',entry.enabled ? 'Enabled' : 'Disabled']];
        fields.unshift(['Plan',entry.plan],['Paid through',entry.paid_through]);
        return '<article class="subscription-receipt"><h3>'+safe(eventTitles[entry.event_type])+'</h3><p class="sub">'+
          safe(new Date(entry.recorded_at).toLocaleString())+'</p><dl>'+
          fields.map(([label,value])=>'<dt>'+label+'</dt><dd>'+safe(value || 'Not set')+'</dd>').join('')+
          '</dl></article>';
      }).join('') : '<p>No history recorded.</p>';
      controls.innerHTML =
        '<button type="button" class="secondary" data-prev '+(page===1?'disabled':'')+'>Previous</button>'+
        '<span class="sub" role="status">Page '+page+'</span>'+
        '<button type="button" class="secondary" data-next '+(!hasMore?'disabled':'')+'>Next</button>';
      controls.querySelector('[data-prev]').onclick = () => void loadPage(page-1);
      controls.querySelector('[data-next]').onclick = () => void loadPage(page+1);
      if (focused) (controls.querySelector('button:enabled') || dialog.querySelector('[data-close]')).focus();
    } catch {
      history.innerHTML = '<p role="alert">Unable to load subscription history.</p>';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'secondary';
      retry.textContent = 'Retry';
      retry.onclick = () => void loadPage(page);
      controls.append(retry);
      if (focused) retry.focus();
    } finally {
      history.removeAttribute('aria-busy');
    }
  }
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.showModal();
  void loadPage(1);
}
