const crypto=require('crypto'),db=require('./db'),A=require('./auth');
const TOKEN=process.env.TELEGRAM_BOT_TOKEN;
const api=(m,b)=>fetch(`https://api.telegram.org/bot${TOKEN}/${m}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
const send=(chat_id,text,kb)=>api('sendMessage',{chat_id,text,reply_markup:kb&&{inline_keyboard:kb}});
const btn=(text,callback_data)=>({text,callback_data});
const until=m=>m?Date.now()+m*30*864e5:null;
const pending=()=>TOKEN&&A.OWNER;
function notify(r,u){if(pending())send(A.OWNER,`خرید جدید: ${u.name} (${u.tg||u.id})، ${r.months||'نامحدود'} ماه`,[[btn('تایید','ok:'+r.id),btn('رد کردن','no:'+r.id)]])}
async function handle(up){
  const q=up.callback_query,m=up.message||q?.message;
  if(!m||m.chat.type!=='private')return;
  const from=String((q||m).from.id),owner=from===A.OWNER;
  if(!q){
    if(!/^\/start/.test(m.text||''))return;
    const code=String(crypto.randomInt(1e9,1e10));
    db.prepare('INSERT OR REPLACE INTO codes VALUES(?,?,?)').run(from,code,Date.now()+6e5);
    await send(from,`آیدی عددی شما: ${from}\nکد ورود (۱۰ دقیقه اعتبار): ${code}\n\nاین کد را در اختیار هیچ‌کس قرار ندهید.`,
      owner?[[btn('پرو‌ساز','maker'),btn('لیست کاربران','users')]]:undefined);
    return;
  }
  api('answerCallbackQuery',{callback_query_id:q.id});
  if(!owner)return;
  const [cmd,arg]=q.data.split(':');
  if(cmd==='maker')await send(from,'مدت اکانت پریمیوم؟',[[btn('۱ ماه','mk:1'),btn('۲ ماه','mk:2')],[btn('۳ ماه','mk:3'),btn('نامحدود','mk:0')]]);
  if(cmd==='mk'){
    const user='pro_'+A.rand(3),pw=A.rand(6);
    db.prepare("INSERT INTO users(name,username,pass,role,until) VALUES(?,?,?,'pro',?)").run(user,user,A.hash(pw),until(+arg));
    await send(from,`نام کاربری: ${user}\nرمز: ${pw}`);
  }
  if(cmd==='ok'||cmd==='no'){
    const r=db.prepare("SELECT * FROM requests WHERE id=? AND status='pending'").get(arg);
    if(!r)return send(from,'قبلاً بررسی شده');
    db.prepare('UPDATE requests SET status=? WHERE id=?').run(cmd,r.id);
    if(cmd==='ok')db.prepare("UPDATE users SET role='pro',until=? WHERE id=? AND role!='owner'").run(until(r.months),r.uid);
    await send(from,cmd==='ok'?'تایید شد':'رد شد');
  }
  if(cmd==='users'){
    const rows=db.prepare("SELECT u.*,(SELECT action||' '||datetime(ts/1000,'unixepoch') FROM logs WHERE uid=u.id ORDER BY ts DESC LIMIT 1) last FROM users u").all();
    const text=rows.map(u=>`#${u.id} | ${u.tg||u.username||u.name} | ${A.role(u)} | ${u.phone||'-'} | ${u.last||'-'}`).join('\n')||'خالی';
    for(let i=0;i<text.length;i+=4000)await send(from,text.slice(i,i+4000));
  }
}
async function start(){
  if(!TOKEN)return console.warn('TELEGRAM_BOT_TOKEN تنظیم نشده');
  await api('deleteWebhook',{}).catch(()=>{});
  let offset=0;
  for(;;){
    try{
      const r=await api('getUpdates',{offset,timeout:30});
      if(!r.ok)throw Error(r.description);
      for(const u of r.result){offset=u.update_id+1;await handle(u)}
    }catch(e){console.error(e.message);await new Promise(s=>setTimeout(s,3000))}
  }
}
module.exports={start,notify};
