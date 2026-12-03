const vm=require('vm'),fs=require('fs'),a=require('assert'),crypto=require('crypto');
const sheets={};let sent=[],queue=[],props={},block=false;
function mk(){const r=[];return{r,appendRow:x=>r.push([...x]),getLastRow:()=>r.length,setFrozenRows(){},getDataRange:()=>({getValues:()=>{const w=Math.max(...r.map(x=>x.length));return r.map(x=>Array.from({length:w},(_,i)=>x[i]??''))}}),getRange:(i,j)=>({setValue:v=>r[i-1][j-1]=v})}}
const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n],insertSheet:n=>sheets[n]=mk()}),flush(){}},
PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='TELEGRAM_TOKEN'?'x':props[k],setProperty:(k,v)=>props[k]=v})},
LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{getUuid:()=>crypto.randomUUID()},
UrlFetchApp:{fetch:(u,o)=>{const m=u.split('/').pop(),d=JSON.parse(o.payload);let res={ok:true};if(m==='getMe')res.result={username:'bot'};else if(m==='getUpdates')res.result=queue.filter(q=>q.update_id>=d.offset);else{if(block)res={ok:false,description:'blocked'};else sent.push(d)}return{getContentText:()=>JSON.stringify(res)}}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('Codigo.gs','utf8'),ctx);
ctx.prepararPlanilha();const p=sheets.Pacientes.r;p[1][2]='111';
ctx.gerarLinks();a.equal(p[0][9],'Codigo');a.ok(!p[1][9]);const c=p[2][9];a.match(c,/^C[0-9a-f]{16}$/);
ctx.gerarLinks();a.equal(p[2][9],c);
let n=1;const msg=(id,text)=>{queue.push({update_id:n++,message:{text,chat:{id,type:'private'}}});ctx.verificarCadastros()};
msg(999,'/start errado');a.equal(p[2][2],'');
msg(222,'/start '+c);a.equal(p[2][2],'222');a.equal(p[2][6],'PENDENTE');a.equal(p[2][9],'');
p[2][5]=8;let k=sent.length;ctx.enviarAvisos();a.ok(!sent.slice(k).some(s=>s.chat_id==='222'));
msg(333,'/start '+c);a.equal(p[2][2],'222');
msg(222,'sim');a.equal(p[2][6],'SIM');
k=sent.length;ctx.enviarAvisos();a.ok(sent.slice(k).some(s=>s.chat_id==='222'));
k=sent.length;ctx.verificarCadastros();a.equal(sent.length,k);
block=true;msg(222,'/parar');a.equal(p[2][6],'NAO');a.equal(props.TG_OFFSET,String(n));
console.log('OK cadastro')
