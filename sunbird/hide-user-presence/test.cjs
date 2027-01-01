// Run with Node.js. No Discord connection or user data required.
const source = require('node:fs').readFileSync(__dirname + '/hide-user-presence.js', 'utf8');
const run = new Function('phoenix',source);
let n=0;
function check(ok,label) { if(!ok) throw Error(label); n++; }
const A='1'.repeat(19), B='2'.repeat(19), C='3'.repeat(19), SELF='4'.repeat(19);
const events=['ready','readySupplemental','presenceUpdate','guildCreate','guildMembersChunk','guildMemberListUpdate','presencesReplace'];
const db={}, prefs={offline:true,input:''};
let spec, hooks, actions, queue, page, failed=false, failRead=false;
function boot(limited=false) {
  hooks={}; actions=[]; queue=[]; page=null;
  const api={
    here:()=>({userId:SELF}),log:{warn(){}},
    gateway:Object.fromEntries(events.map(name=>[name,name])),
    hook:(sig,h)=>{hooks[sig]=h.before},
    enqueue:(sig,data)=>{check(sig==='presenceUpdate','local event');queue.push(data)},
    settings:{define(schema){spec=schema;return prefs}},
    storage:{
      get(key){if(failRead) throw Error();return db[key]},
      set(key,x){if(failed) throw Error();db[key]=x}
    },
    ui:{toast(){},addMessageAction(a){actions.push(a)},openPage(p){page=p;return {close(){}}}}
  };
  if(limited){delete api.gateway.presenceUpdate;delete api.ui.addMessageAction;delete api.enqueue}
  run(api);
}
const press=k=>spec[k].onPress();
const add=text=>{prefs.input=text;press('addUsers')};
const presence=id=>({user:{id},activities:[{type:0},{type:2}],hidden_activities:[{}],game:{},status:'idle',client_status:{mobile:'idle'}});
const ctx=id=>({message:{author:{id}},currentUserId:SELF});
function update(id){const p=presence(id);hooks.presenceUpdate(p);return p}
boot();
check(spec.input.default===''&&queue.length===0,'empty start');
check(Object.keys(hooks).length===7,'hooks');
check(update(A).activities.length===2,'no default target');
for(const bad of ['', '0', '-1', '01','1.5','18446744073709551616','<@&12>',SELF,'1e19']) {
  add(A+','+(bad||'bad')); check(!db.filteredUsers,'invalid batch '+bad);
}
add(A+', <@!'+B+'>; '+A);
check(db.filteredUsers.join()===A+','+B,'dedup');
check(queue.length===2&&queue[0].user.id===A&&queue[1].user.id===B,'exact IDs');
check(queue.every(p=>p.status==='offline'&&!p.activities.length),'local refresh');
add(B);check(queue.length===2,'duplicate');
press('refresh');check(queue.length===4,'apply all');
for(const id of [A,B]) {
  const p=update(id);
  check(!p.activities.length&&!p.hidden_activities.length&&p.game===null,'masked');
  check(p.status==='offline'&&!Object.keys(p.client_status).length,'offline');
}
for(const id of [SELF,C,Number(A)])check(JSON.stringify(update(id))===JSON.stringify(presence(id)),'unaffected');
prefs.offline=false;
check(update(A).status==='idle'&&update(A).client_status.mobile==='idle','keep status');
press('refresh');check(queue.length===4,'no offline event');
for(const name of ['ready','readySupplemental','guildCreate','guildMembersChunk']){
  const p=[presence(A),presence(B),presence(A),presence(B),presence(C)];
  hooks[name]({user:{id:SELF},presences:[p[0]],merged_presences:{friends:[p[1]],guilds:[[p[2],p[4]]]},guilds:[{presences:[p[3]]}]});
  check(p.every((r,i)=>r.activities.length===(i===4?2:0)),name);
}
const compact={user_id:A,activities:[1]};
hooks.presenceUpdate(compact);check(!compact.activities.length,'compact');
for(const wrap of [a=>a,a=>({presences:a})]){
  const p=presence(A);hooks.presencesReplace(wrap([p]));check(!p.activities.length,'replace');
}
for(const op of ['SYNC','UPDATE','INSERT']){
 const p={activities:[1]}, row={member:{user:{id:A},presence:p}};
 hooks.guildMemberListUpdate({ops:[op==='SYNC'?{items:[row]}:{item:row}]});
 check(!p.activities.length,op);
}
for(const f of Object.values(hooks))for(const bad of [null,{},[],{ops:[null],guilds:[null],presences:[null,[]]}])
  check(f(bad)===undefined,'malformed');
boot(); check(!update(A).activities.length&&queue.length===0,'restart');
check(actions.every(a=>!a.visible(ctx(SELF))&&!a.visible({})),'exclude self');
check(actions[0].visible(ctx(C))&&actions[1].visible(ctx(A)),'menu');
actions[0].onPress(ctx(C));check(!update(C).activities.length,'add via menu');
actions[1].onPress(ctx(A));check(update(A).activities.length===2,'remove via menu');
failed=true;actions[1].onPress(ctx(B));check(!update(B).activities.length,'failed write');failed=false;
press('manage');page.sections[0].buttons[0].onPress();
boot();check(update(B).activities.length===2&&prefs.input===B,'stale text ignored');
press('diagnostics');check(page.sections[0].text.includes('IDs activos: 1'),'diagnostic');
prefs.offline=true;
boot(true);add(A);check(!queue.length,'missing API');
failRead=true;boot();add(B);check(!db.filteredUsers.includes(B),'unreadable storage');
console.log(n+' checks passed');
