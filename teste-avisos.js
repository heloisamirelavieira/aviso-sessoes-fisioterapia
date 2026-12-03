const vm=require('vm'),fs=require('fs');
const sheets={};let sent=[];let fail=false;
function mk(){const r=[];return{r,appendRow:x=>r.push([...x]),getLastRow:()=>r.length,setFrozenRows(){},getDataRange:()=>({getValues:()=>r.map(x=>[...x])}),getRange:(a,b)=>({setValue:v=>r[a-1][b-1]=v})}}
const ctx={console,
SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n],insertSheet:n=>sheets[n]=mk()}),flush(){}},
PropertiesService:{getScriptProperties:()=>({getProperty:()=>'x'})},
LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
UrlFetchApp:{fetch:(u,o)=>{if(!fail)sent.push(JSON.parse(o.payload));return{getContentText:()=>JSON.stringify(fail?{ok:false,description:'blocked'}:{ok:true})}}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('Codigo.gs','utf8'),ctx);
ctx.prepararPlanilha();const p=sheets.Pacientes.r,l=sheets.Log.r;
p[1][2]='111';p[2][2]='222';
const a=require('assert');
ctx.simular();a.equal(sent.length,0);
fail=true;ctx.enviarAvisos();a.equal(p[1][7],'');fail=false;
ctx.enviarAvisos();a.equal(sent.length,1);ctx.enviarAvisos();a.equal(sent.length,1);
p[1][5]=9;ctx.enviarAvisos();a.equal(sent.length,2);
p[1][5]=10;ctx.enviarAvisos();a.equal(sent.length,3);
p[1][5]=11;ctx.enviarAvisos();a.equal(sent.length,3);
p[1][3]='PED-009';p[1][5]=8;ctx.enviarAvisos();a.equal(sent.length,4);
p[2][5]='';ctx.enviarAvisos();a.equal(sent.length,4);
console.log('OK',sent.map(s=>s.text));
