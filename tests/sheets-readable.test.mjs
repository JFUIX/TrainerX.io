import assert from 'node:assert/strict';
import test from 'node:test';
import {syncAdminSheets} from '../sheets-readable.mjs';

test('admin Sheets sync creates isolated tabs, keeps IDs on rename and leaves sample tabs alone',async()=>{
  const gyms=[
    {id:'12345678-0000-0000-0000-000000000001',name:'Core-X Fitness Gym',currency:'PKR',timezone:'Asia/Karachi'},
    {id:'12345678-0000-0000-0000-000000000002',name:'Core-X Fitness Gym',currency:'PKR',timezone:'Asia/Karachi'}
  ];
  const client={query:async (query,args)=>{
    if(query==='SELECT id,name FROM gyms ORDER BY id')return {rows:gyms};
    if(typeof query==='object')return {rows:query.text.includes("u.role='member'")?[[query.values[0],'Member', 'Active','2026-12-02']]:[]};
    return {rows:args?gyms.filter(gym=>gym.id===args[0]):[]};
  }};
  const sample={properties:{sheetId:99,title:'Core-X Fitness Gym'},values:[['sample']]};
  const tabs=[sample];
  const sheet=async(path,method,body)=>{
    if(path.startsWith('?'))return {sheets:structuredClone(tabs)};
    if(path.startsWith('/values/')){
      const title=decodeURIComponent(path.slice(8)).split("'")[1];
      return {values:tabs.find(tab=>tab.properties.title===title).values};
    }
    assert.equal(method,'POST');
    for(const request of body.requests){
      if(request.addSheet)tabs.push({properties:request.addSheet.properties});
      if(request.createDeveloperMetadata){
        const marker=request.createDeveloperMetadata.developerMetadata;
        tabs.find(tab=>tab.properties.sheetId===marker.location.sheetId).developerMetadata=[marker];
      }
      if(request.updateSheetProperties){
        const properties=request.updateSheetProperties.properties;
        tabs.find(tab=>tab.properties.sheetId===properties.sheetId).properties=properties;
      }
      if(request.updateCells){
        const {range,rows}=request.updateCells;
        tabs.find(tab=>tab.properties.sheetId===range.sheetId).values=rows.map(entry=>
          entry.values.map(cell=>cell.userEnteredValue?.numberValue??cell.userEnteredValue?.stringValue??''));
      }
      if(request.addProtectedRange){
        const protection=request.addProtectedRange.protectedRange;
        tabs.find(tab=>tab.properties.sheetId===protection.range.sheetId).protectedRanges=[{...protection,protectedRangeId:1}];
      }
    }
  };
  const errors=[];
  const run=()=>syncAdminSheets(client,sheet,(_,error)=>errors.push(error));
  await run();
  assert.deepEqual(errors,[]);
  assert.deepEqual(sample.values,[['sample']]);
  assert.equal(tabs.length,3);
  assert.equal(new Set(tabs.map(tab=>tab.properties.title)).size,3);
  const ids=tabs.slice(1).map(tab=>tab.properties.sheetId);
  for(const [index,tab] of tabs.slice(1).entries()){
    assert.equal(tab.developerMetadata[0].metadataValue,gyms[index].id);
    assert.ok(tab.values.some(row=>row[0]===gyms[index].id));
    assert.ok(!tab.values.some(row=>row[0]===gyms[1-index].id));
  }
  await run();
  assert.equal(tabs.length,3);
  gyms[0].name='Renamed Gym';
  gyms.push({id:'abcdef00-0000-0000-0000-000000000003',name:'New Gym',currency:'PKR',timezone:'Asia/Karachi'});
  await run();
  assert.deepEqual(errors,[]);
  assert.equal(tabs.length,4);
  assert.deepEqual(tabs.slice(1,3).map(tab=>tab.properties.sheetId),ids);
  assert.equal(tabs[1].properties.title,'Renamed Gym');
  assert.equal(tabs[3].properties.title,'New Gym');
});
