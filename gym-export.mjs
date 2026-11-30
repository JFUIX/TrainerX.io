import ExcelJS from 'exceljs';
import { readableSections } from './sheets-readable.mjs';

const members = ['Members', ['Member ID','Name','Email','Status','Joined on','Phone','Age','Weight (kg)','Address','Emergency contact','Emergency phone','WhatsApp phone','Trainer','Staff notes'],
  `SELECT COALESCE(p.membership_no::text,u.id::text),p.full_name,u.email,
    CASE WHEN u.active THEN 'Active' ELSE 'Inactive' END,p.joined_on::text,p.phone,p.age,p.weight_kg::float8,
    p.residential_address,p.emergency_name,p.emergency_phone,p.whatsapp_phone,t.email,p.staff_notes
    FROM users u LEFT JOIN member_profiles p ON p.gym_id=u.gym_id AND p.user_id=u.id
    LEFT JOIN users t ON t.gym_id=p.gym_id AND t.id=p.trainer_id
    WHERE u.gym_id=$1 AND u.role='member' ORDER BY p.membership_no NULLS LAST,u.id`];
const expenses = ['Expenses',['Date','Category','Description','Amount','Expense ID'],
  'SELECT incurred_on::text,category,description,amount::float8,id::text FROM gym_expenses WHERE gym_id=$1 ORDER BY incurred_on DESC,id'];
const payments = ['Payments',['Member ID','Paid at','Billing month','Method','Reference','Amount','Receipt ID','Membership ID'],
  `SELECT COALESCE(p.membership_no::text,m.member_id::text),
    to_char(f.paid_at AT TIME ZONE gym_timezone($1),'YYYY-MM-DD HH24:MI'),to_char(f.billing_month,'YYYY-MM'),
    replace(f.method,'_',' '),f.reference,f.amount::float8,f.id::text,m.id::text
    FROM fee_payments f JOIN memberships m ON m.gym_id=f.gym_id AND m.id=f.membership_id
    LEFT JOIN member_profiles p ON p.gym_id=m.gym_id AND p.user_id=m.member_id
    WHERE f.gym_id=$1 ORDER BY f.paid_at DESC,f.id`];
const training = [
  ['Workout plans','workout_plans','exercises'],
  ['Diet plans','diet_plans','meals']
].map(([name,table,content])=>[name,['Member ID','Trainer','Program','Details','Updated at','Plan ID'],
  `SELECT COALESCE(p.membership_no::text,a.member_id::text),t.email,a.title,a.${content},
    to_char(a.updated_at AT TIME ZONE gym_timezone($1),'YYYY-MM-DD HH24:MI'),a.id::text
    FROM ${table} a JOIN users t ON t.gym_id=a.gym_id AND t.id=a.trainer_id
    LEFT JOIN member_profiles p ON p.gym_id=a.gym_id AND p.user_id=a.member_id
    WHERE a.gym_id=$1 ORDER BY a.updated_at DESC,a.id`]);
function formatTrainingDetails(items){
  return items.map(item=>Object.entries(item).map(([field,value])=>{
    const label=field.charAt(0).toUpperCase()+field.slice(1).replaceAll('_',' ');
    return label+': '+String(value);
  }).join(' · ')).join('\n');
}
const replacements = {Members:members,Expenses:expenses,Payments:payments};
const sections = readableSections.filter(([name])=>name!=='Training')
  .map(section=>replacements[section[0]]??section).concat(training,[
    ['Staff',['Email','Role','Status'],
      `SELECT email,role,CASE WHEN active THEN 'Active' ELSE 'Inactive' END
        FROM users WHERE gym_id=$1 AND role<>'member' ORDER BY role,email`]
  ]);

export async function gymWorkbook(db,gymId){
  const client=await db.connect();
  let gym;
  const tables=[];
  try{
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    ({rows:[gym]}=await client.query('SELECT name,currency,timezone,subscription_plan FROM gyms WHERE id=$1',[gymId]));
    for(const [name,headers,text] of sections){
      const {rows}=await client.query({text,values:[gymId],rowMode:'array'});
      tables.push({name,headers,rows});
    }
    await client.query('COMMIT');
  }catch(error){
    await client.query('ROLLBACK');
    throw error;
  }finally{
    client.release();
  }
  const workbook=new ExcelJS.Workbook();
  workbook.creator='TrainerX';
  const overview=workbook.addWorksheet('Overview');
  overview.columns=[{width:29},{width:64}];
  overview.addRows([['TrainerX gym export',gym.name],['Currency',gym.currency],['Timezone',gym.timezone],
    ['Subscription plan',gym.subscription_plan],['Exported at',new Date().toISOString()],[],
    ['Worksheet','Records'],...tables.map(table=>[table.name,table.rows.length])]);
  formatHeader(overview.getRow(1));
  formatHeader(overview.getRow(7));
  const moneyHeaders=new Set(['Price','Paid','Balance','Amount']);
  for(const {name,headers,rows} of tables){
    const sheet=workbook.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});
    sheet.columns=headers.map(header=>({header,width:Math.max(16,header.length+4)}));
    const detailsIndex=headers.indexOf('Details');
    if(detailsIndex>=0){
      for(const row of rows)row[detailsIndex]=formatTrainingDetails(row[detailsIndex]);
    }
    sheet.addRows(rows);
    sheet.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,rows.length+1),column:headers.length}};
    formatHeader(sheet.getRow(1));
    headers.forEach((header,index)=>{
      const column=sheet.getColumn(index+1);
      column.width=Math.min(54,rows.reduce((width,row)=>Math.max(width,String(row[index]??'').length+2),column.width));
      if(['Details','Description','Staff notes','Address'].includes(header))column.alignment={wrapText:true,vertical:'top'};
      if(moneyHeaders.has(header))column.numFmt=`"${gym.currency}" #,##0.00`;
    });
    sheet.eachRow((row,index)=>{
      if(index%2===0)row.eachCell(cell=>{cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF0F0F7'}}});
    });
  }
  return workbook.xlsx.writeBuffer();
}

function formatHeader(row){
  row.height=25;
  row.eachCell(cell=>{
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF242136'}};
    cell.font={bold:true,color:{argb:'FFFFFFFF'}};
    cell.alignment={vertical:'middle'};
  });
}
