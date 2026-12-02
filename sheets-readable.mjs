import {openSheet} from './sheets-backup.mjs';

const title='TrainerX.io Readable Data';
const width=9;
const protectionDescription='TrainerX managed report';
const intervals=5*60_000;
const gymMetadataKey='trainerxGymId';
const adminLock=741639203;
const sheetFields='properties(sheetId,title,gridProperties),protectedRanges(protectedRangeId,description,warningOnly,range),developerMetadata(metadataKey,metadataValue)';
const membershipNumber="COALESCE(mp.membership_no::text,m.member_id::text)";
export const readableSections=[
  ['Members',['Member ID','Name','Account status','Joined on'],
    `SELECT COALESCE(mp.membership_no::text,u.id::text),mp.full_name,
      CASE WHEN u.active THEN 'Active' ELSE 'Inactive' END,mp.joined_on::text
      FROM users u LEFT JOIN member_profiles mp ON mp.gym_id=u.gym_id AND mp.user_id=u.id
      WHERE u.gym_id=$1 AND u.role='member' ORDER BY mp.membership_no NULLS LAST,u.id`],
  ['Memberships',['Member ID','Plan','Starts','Ends','Cancelled','Price','Paid','Balance','Membership ID'],
    `SELECT ${membershipNumber},p.name,m.starts_on::text,m.ends_on::text,m.cancelled_on::text,
      COALESCE(m.total_price,p.price)::float8,paid.total::float8,
      GREATEST(COALESCE(m.total_price,p.price)-paid.total,0)::float8,m.id::text
      FROM memberships m JOIN plans p ON p.gym_id=m.gym_id AND p.id=m.plan_id
      LEFT JOIN member_profiles mp ON mp.gym_id=m.gym_id AND mp.user_id=m.member_id
      CROSS JOIN LATERAL (SELECT COALESCE(sum(amount),0) AS total FROM fee_payments
        WHERE gym_id=m.gym_id AND membership_id=m.id) paid
      WHERE m.gym_id=$1 ORDER BY m.starts_on DESC,m.id`],
  ['Plans',['Plan','Months','Price','Plan ID'],
    'SELECT name,months,price::float8,id::text FROM plans WHERE gym_id=$1 ORDER BY months,name,id'],
  ['Payments',['Member ID','Paid at','Billing month','Method','Amount','Receipt ID','Membership ID'],
    `SELECT ${membershipNumber},to_char(f.paid_at AT TIME ZONE gym_timezone($1),'YYYY-MM-DD HH24:MI'),
      to_char(f.billing_month,'YYYY-MM'),replace(f.method,'_',' '),f.amount::float8,f.id::text,m.id::text
      FROM fee_payments f JOIN memberships m ON m.gym_id=f.gym_id AND m.id=f.membership_id
      LEFT JOIN member_profiles mp ON mp.gym_id=m.gym_id AND mp.user_id=m.member_id
      WHERE f.gym_id=$1 ORDER BY f.paid_at DESC,f.id`],
  ['Expenses',['Date','Category','Amount','Expense ID'],
    'SELECT incurred_on::text,category,amount::float8,id::text FROM gym_expenses WHERE gym_id=$1 ORDER BY incurred_on DESC,id'],
  ['Attendance',['Member ID','Check-in time'],
    `SELECT COALESCE(mp.membership_no::text,a.member_id::text),
      to_char(a.checked_at AT TIME ZONE gym_timezone($1),'YYYY-MM-DD HH24:MI')
      FROM attendance a LEFT JOIN member_profiles mp ON mp.gym_id=a.gym_id AND mp.user_id=a.member_id
      WHERE a.gym_id=$1 ORDER BY a.checked_at DESC,a.member_id`],
  ['Membership freezes',['Member ID','Starts','Ends','Record'],
    `SELECT COALESCE(mp.membership_no::text,f.member_id::text),f.starts_on::text,f.ends_on::text,f.record
      FROM (SELECT gym_id,member_id,starts_on,ends_on,'Current record' AS record FROM member_freezes
        UNION ALL SELECT gym_id,member_id,starts_on,ends_on,'History' FROM member_freeze_history) f
      LEFT JOIN member_profiles mp ON mp.gym_id=f.gym_id AND mp.user_id=f.member_id
      WHERE f.gym_id=$1 ORDER BY f.starts_on DESC,f.member_id`],
  ['Training',['Member ID','Type','Program','Updated at','Plan ID'],
    `SELECT COALESCE(mp.membership_no::text,p.member_id::text),p.kind,p.title,
      to_char(p.updated_at AT TIME ZONE gym_timezone($1),'YYYY-MM-DD HH24:MI'),p.id::text
      FROM (SELECT id,gym_id,member_id,title,updated_at,'Workout' AS kind FROM workout_plans
        UNION ALL SELECT id,gym_id,member_id,title,updated_at,'Diet' FROM diet_plans) p
      LEFT JOIN member_profiles mp ON mp.gym_id=p.gym_id AND mp.user_id=p.member_id
      WHERE p.gym_id=$1 ORDER BY p.updated_at DESC,p.id`]
];

async function snapshot(client,gymId){
  try{
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows}=await client.query('SELECT id,name,currency,timezone FROM gyms WHERE id=$1',[gymId]);
    if(rows.length!==1)throw new Error('Configured gym ID not found');
    const gym=rows[0],tables=[];
    for(const [name,headers,sql] of readableSections){
      const {rows:data}=await client.query({text:sql,values:[gym.id],rowMode:'array'});
      tables.push({name,headers,data});
    }
    await client.query('COMMIT');
    return {gym,tables};
  }catch(error){
    await client.query('ROLLBACK');
    throw error;
  }
}

const colors={
  navy:{red:.11,green:.18,blue:.28},
  teal:{red:.06,green:.36,blue:.38},
  white:{red:1,green:1,blue:1},
  soft:{red:.93,green:.96,blue:.98},
  ink:{red:.11,green:.17,blue:.25}
};
function row(values,kind,index=0){
  const heading=['title','section','headers'].includes(kind);
  const backgroundColor=kind==='title'?colors.navy:kind==='section'?colors.teal:
    kind==='headers'||index%2===1?colors.soft:colors.white;
  return {values:Array.from({length:width},(_,column)=>{
    const value=values[column];
    return {
      userEnteredFormat:{backgroundColor,verticalAlignment:'MIDDLE',
        wrapStrategy:'WRAP',textFormat:{fontFamily:'Arial',fontSize:kind==='title'?15:10,
          bold:heading,foregroundColor:kind==='title'||kind==='section'?colors.white:colors.ink}},
      ...(value==null?{}:{userEnteredValue:typeof value==='number'?{numberValue:value}:{stringValue:String(value)}})
    };
  })};
}

export async function writeReadableSnapshot(sheet,sheetId,{gym,tables},now=new Date(),adminTabTitle){
  const meta=await sheet('?fields=sheets('+sheetFields+')');
  const target=meta.sheets?.find(tab=>tab.properties.sheetId===sheetId);
  const properties=target?.properties;
  const protection=target?.protectedRanges?.find(item=>item.description===protectionDescription);
  if(!properties)throw new Error('The linked tab was not found');
  if(/^TrainerX Backup [1-7]$/.test(properties.title))throw new Error('The linked tab belongs to the encrypted backup');
  const destinationTitle=adminTabTitle??title;
  if(adminTabTitle&&!target.developerMetadata?.some(entry=>entry.metadataKey===gymMetadataKey&&entry.metadataValue===gym.id))
    throw new Error('The target tab is not assigned to this gym');
  if(properties.title!==destinationTitle&&meta.sheets.some(tab=>tab.properties.title===destinationTitle))
    throw new Error('The requested title already belongs to a different tab');
  const range=encodeURIComponent("'"+properties.title.replaceAll("'","''")+"'");
  const existing=await sheet('/values/'+range+(!protection?'':'!A:I')+'?valueRenderOption=UNFORMATTED_VALUE');
  const entries=existing.values??[];
  const managed=(adminTabTitle||properties.title===title)&&(protection||
    (entries[0]?.[0]===title&&entries[1]?.[0]==='Managed by TrainerX'));
  if(managed&&entries[1]?.[4]!==gym.id)throw new Error('Existing report has no matching gym ID; use a new blank tab.');
  if(!managed){
    const occupied=entries.some((row,i)=>row.some((value,j)=>value!==''&&!(i===0&&j===0&&value===title)));
    if(occupied)throw new Error('The target tab already has content. Sync requires a blank tab.');
  }
  const updated=new Intl.DateTimeFormat('en-GB',{timeZone:gym.timezone,dateStyle:'medium',timeStyle:'short'}).format(now);
  const rows=[row([title],'title'),row(['Managed by TrainerX',gym.name,'Currency',gym.currency,gym.id]),
    row(['Last synced',updated,'Time zone',gym.timezone])];
  const lookup=name=>tables.find(table=>table.name===name)?.data??[];
  const revenue=lookup('Payments').reduce((sum,record)=>sum+Math.round(record[4]*100),0);
  const expenses=lookup('Expenses').reduce((sum,record)=>sum+Math.round(record[2]*100),0);
  rows.push(row([]),row(['Overview'],'section'),row(['Members','Check-ins','Revenue','Expenses','Net'],'headers'),
    row([lookup('Members').length,lookup('Attendance').length,revenue/100,expenses/100,(revenue-expenses)/100]));
  for(const table of tables){
    rows.push(row([]),row([table.name,table.data.length,'Records'],'section'),row(table.headers,'headers'));
    if(!table.data.length)rows.push(row(['No records']));
    table.data.forEach((values,index)=>rows.push(row(values,'data',index)));
  }
  const oldEnd=protection?.range?.endRowIndex??entries.length;
  const activeRange={sheetId,startRowIndex:0,endRowIndex:rows.length,startColumnIndex:0,endColumnIndex:width};
  const valuesMatch=rows.every((record,r)=>record.values.every((cell,c)=>{
    if(r===2&&c===1)return typeof entries[r]?.[c]==='string'&&entries[r][c].trim()!=='';
    const expected=cell.userEnteredValue?.numberValue??cell.userEnteredValue?.stringValue??'';
    return (entries[r]?.[c]??'')===expected;
  }));
  if(protection?.warningOnly&&oldEnd===rows.length&&valuesMatch&&properties.title===destinationTitle)return false;
  if(protection&&rows.length>oldEnd&&entries.slice(oldEnd,rows.length).some(record=>record.some(value=>value!=='')))
    throw new Error('Manual notes overlap the expanded report. Move them outside columns A–I.');
  const rowCount=Math.max(properties.gridProperties.rowCount,rows.length);
  const columnCount=Math.max(properties.gridProperties.columnCount,width);
  await sheet(':batchUpdate','POST',{requests:[
    {updateSheetProperties:{properties:{sheetId,title:destinationTitle,gridProperties:{rowCount,columnCount,frozenRowCount:3}},
      fields:'title,gridProperties.rowCount,gridProperties.columnCount,gridProperties.frozenRowCount'}},
    {updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:0,endIndex:width},
      properties:{pixelSize:165},fields:'pixelSize'}},
    {updateCells:{range:{...activeRange,endRowIndex:Math.max(oldEnd,rows.length)},
      rows,fields:'userEnteredValue,userEnteredFormat'}},
    protection?
      {updateProtectedRange:{protectedRange:{protectedRangeId:protection.protectedRangeId,range:activeRange},
        fields:'range'}}:
      {addProtectedRange:{protectedRange:{range:activeRange,description:protectionDescription,warningOnly:true}}}
  ]});
  return true;
}

function gymTabTitle(gym,usedTitles){
  const name=gym.name.replace(/[\[\]:*?/\\]/g,' ').trim().replace(/^'+|'+$/g,'').trim()||'Gym';
  const available=candidate=>!usedTitles.has(candidate.toLowerCase())&&!/^TrainerX Backup [1-7]$/i.test(candidate);
  const label=Array.from(name);
  const plain=label.slice(0,50).join('').trimEnd();
  if(available(plain))return plain;
  const base=label.slice(0,28).join('').trimEnd()+' · '+gym.id.slice(0,8);
  let candidate=base;
  for(let suffix=2;!available(candidate);suffix++)candidate=base+' '+suffix;
  return candidate;
}

export async function syncAdminSheets(client,sheet,onError){
  const {rows:gyms}=await client.query('SELECT id,name FROM gyms ORDER BY id');
  const {sheets=[]}=await sheet('?fields=sheets('+sheetFields+')');
  for(const gym of gyms){
    try{
      const matches=sheets.filter(tab=>tab.developerMetadata?.some(entry=>
        entry.metadataKey===gymMetadataKey&&entry.metadataValue===gym.id));
      if(matches.length>1)throw new Error('Multiple tabs are assigned to the same gym');
      let target=matches[0];
      const usedTitles=new Set(sheets.filter(tab=>tab!==target).map(tab=>tab.properties.title.toLowerCase()));
      const tabTitle=gymTabTitle(gym,usedTitles);
      const data=await snapshot(client,gym.id);
      if(!target){
        const usedIds=new Set(sheets.map(tab=>tab.properties.sheetId));
        let sheetId=Number.parseInt(gym.id.slice(0,8),16)%2_000_000_000+1;
        while(usedIds.has(sheetId))sheetId=sheetId%2_000_000_000+1;
        const properties={sheetId,title:tabTitle,gridProperties:{rowCount:Math.max(100,10+data.tables.reduce((count,table)=>count+4+table.data.length,0)),columnCount:width}};
        const marker={metadataKey:gymMetadataKey,metadataValue:gym.id,location:{sheetId},visibility:'DOCUMENT'};
        await sheet(':batchUpdate','POST',{requests:[
          {addSheet:{properties}},
          {createDeveloperMetadata:{developerMetadata:marker}}
        ]});
        target={properties,developerMetadata:[marker]};
        sheets.push(target);
      }
      await writeReadableSnapshot(sheet,target.properties.sheetId,data,new Date(),tabTitle);
      target.properties.title=tabTitle;
    }catch(error){onError(gym.id,error)}
  }
}

function startAdminSheet(db,book,credentials){
  if(!/^[\w-]+$/.test(book)||!credentials){
    console.error('Admin Sheets sync configuration is incomplete');
    return;
  }
  let busy=false;
  async function tick(){
    if(busy)return;
    busy=true;
    let client,locked=false;
    try{
      client=await db.connect();
      const {rows}=await client.query('SELECT pg_try_advisory_lock($1) AS locked',[adminLock]);
      locked=rows[0].locked;
      if(!locked)return;
      const sheet=await openSheet({sheetId:book,account:JSON.parse(credentials)});
      await syncAdminSheets(client,sheet,(gymId,error)=>{
        console.error('Admin Sheets sync failed for gym '+gymId+':',error.code||error.message);
      });
    }catch(error){
      console.error('Admin Sheets sync failed:',error.code||error.message);
    }finally{
      try{
        if(locked)await client.query('SELECT pg_advisory_unlock($1)',[adminLock]);
        client?.release();
      }catch(error){client?.release(error)}
      busy=false;
    }
  }
  void tick();
  setInterval(tick,intervals).unref();
}

export function startReadableSheet(db){
 const raw=process.env.GOOGLE_READABLE_GYM_LINKS;
 const credentials=process.env.GOOGLE_BACKUP_SERVICE_ACCOUNT;
 const adminBook=process.env.GOOGLE_ADMIN_SHEET_ID;
 if(adminBook){
  try{
   const links=raw?JSON.parse(raw):[];
   if(adminBook===process.env.GOOGLE_BACKUP_SHEET_ID||links.some(link=>link.sheetId===adminBook))
    throw new Error('The admin workbook must be separate from backup and gym-owner exports');
   startAdminSheet(db,adminBook,credentials);
  }catch(error){console.error('Admin Sheets sync configuration is invalid:',error.message)}
 }
 if(!raw)return;
 let links,account;
 try{
  links=JSON.parse(raw);account=JSON.parse(credentials);
  if(!Array.isArray(links)||!links.length)throw Error('Invalid links');
  const books=new Set(),gyms=new Set();
  for(const link of links){
   if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(link.gymId)||!(/^[\w-]+$/.test(link.sheetId))||!Number.isSafeInteger(link.tabId)||link.tabId<0||books.has(link.sheetId)||gyms.has(link.gymId.toLowerCase())||link.sheetId===process.env.GOOGLE_BACKUP_SHEET_ID)throw Error('Invalid or duplicate gym spreadsheet mapping');
   books.add(link.sheetId);gyms.add(link.gymId.toLowerCase());
  }
 }catch{console.error('Readable Sheets gym ID mappings are invalid');return}
 let busy=false;
 async function tick(){
  if(busy)return;busy=true;
  try{for(const link of links){
   try{
    const client=await db.connect();
    let data;
    try{data=await snapshot(client,link.gymId)}
    finally{client.release()}
    const sheet=await openSheet({sheetId:link.sheetId,account});
    const written=await writeReadableSnapshot(sheet,link.tabId,data);
    if(written)console.info('Readable Sheets sync complete for configured gym.');
   }catch(error){console.error('Readable Sheets sync failed for configured gym:',error.code||error.message)}
  }}finally{busy=false}
 }
 void tick();setInterval(tick,intervals).unref();
}
