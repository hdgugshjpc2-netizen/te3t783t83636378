const express=require('express'),http=require('http'),path=require('path'),{Server}=require('socket.io');
const db=require('./db'),A=require('./auth'),bot=require('./bot');
const app=express(),srv=http.createServer(app),io=new Server(srv,{maxHttpBufferSize:3e6});
app.set('trust proxy',1);
app.use(express.json({limit:'10kb'}),express.static(path.join(__dirname,'public')));
const tries=new Map();
setInterval(()=>tries.clear(),6e5);
app.get('/api/config',(q,r)=>r.json({ownerSetup:!A.ownerDone()}));
app.post('/api/login/:kind',(q,r)=>{
  const n=(tries.get(q.ip)||0)+1;tries.set(q.ip,n);
  if(n>15)return r.status(429).json({error:'۱۰ دقیقه بعد دوباره تلاش کنید'});
  try{
    if(!Object.hasOwn(A.login,q.params.kind))throw Error('نامعتبر');
    r.json(A.login[q.params.kind](q.body||{}));
  }catch(e){r.status(400).json({error:e.message})}
});
const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
const member=(c,u)=>{const x=one('SELECT c.* FROM chats c JOIN members m ON m.chat=c.id WHERE c.id=? AND m.uid=?',c,u);if(!x)throw Error('دسترسی ندارید');return x};
const join=(c,u)=>run('INSERT OR IGNORE INTO members(chat,uid) VALUES(?,?)',c,u);
const changed=c=>all('SELECT uid FROM members WHERE chat=?',c).forEach(m=>io.to('u'+m.uid).emit('changed',c));
const online=id=>io.sockets.adapter.rooms.has('u'+id);
function create(type,title,me){
  const id=run('INSERT INTO chats(type,title,owner,invite) VALUES(?,?,?,?)',type,title,me,['group','channel'].includes(type)?A.rand(8):null).lastInsertRowid;
  join(id,me);return id;
}
function chatList(me){
  if(!one("SELECT 1 FROM chats WHERE type='saved' AND owner=?",me.id))create('saved','پیام‌های ذخیره‌شده',me.id);
  return all(`SELECT c.*,m.lastRead,(SELECT COUNT(*) FROM msgs WHERE chat=c.id AND id>m.lastRead AND uid!=m.uid) unread,
    (SELECT MAX(id) FROM msgs WHERE chat=c.id) last FROM chats c JOIN members m ON m.chat=c.id WHERE m.uid=? ORDER BY last DESC`,me.id).map(c=>{
    if(c.type==='pv'){
      const o=one('SELECT u.* FROM users u JOIN members m ON m.uid=u.id WHERE m.chat=? AND u.id!=?',c.id,me.id);
      c.title=o.name;
      c.status=online(o.id)&&!o.hideOnline?'آنلاین':'آخرین بازدید به همین تازگی‌ها';
      if(o.phone&&(!o.hidePhone||me.role==='owner'))c.status+=' | '+o.phone;
    }
    return c;
  });
}
const PAID=['💎','🚀','👑'],FREE=['👍','❤️','😂','🔥','😢'];
function canPost(c,me){
  if(c.type==='channel'&&c.owner!==me.id)throw Error('فقط سازنده کانال پیام می‌فرستد');
  if(c.type==='pv'&&!A.isPro(me)&&one("SELECT 1 FROM users u JOIN members m ON m.uid=u.id WHERE m.chat=? AND u.role='owner' AND u.id!=?",c.id,me.id)
    &&!one("SELECT 1 FROM msgs x JOIN users u ON u.id=x.uid WHERE x.chat=? AND u.role='owner'",c.id))throw Error('تا وقتی مالک پیام ندهد نمی‌توانید بنویسید');
}
function post(me,chat,type,body,reply=null,fwd=null){
  const c=member(chat,me.id);canPost(c,me);
  if(typeof body!=='string'||!body.trim()||body.length>(type==='voice'?2.8e6:4000))throw Error('پیام نامعتبر یا بزرگ است');
  if(type==='sticker'&&!(A.isPro(me)&&/^([0-9]|[12][0-9])$/.test(body)))throw Error('استیکر پریمیوم است؛ برای خرید به مالک پیام دهید');
  if(type==='voice'&&!body.startsWith('data:audio/'))throw Error('فایل صوتی نیست');
  if(!['text','voice','sticker'].includes(type))throw Error('نوع نامعتبر');
  run('INSERT INTO msgs(chat,uid,type,body,reply,fwd,color,ts) VALUES(?,?,?,?,?,?,?,?)',c.id,me.id,type,body,reply,fwd,A.isPro(me)&&me.color?1:0,Date.now());
  changed(c.id);
}
const actions={
  init:me=>({me:{id:me.id,name:me.name,role:me.role,pro:A.isPro(me),phone:me.phone,hidePhone:me.hidePhone,hideOnline:me.hideOnline},chats:chatList(me)}),
  open(me,{chat}){
    member(chat,me.id);
    const max=one('SELECT MAX(id) x FROM msgs WHERE chat=?',chat).x||0;
    if(run('UPDATE members SET lastRead=? WHERE chat=? AND uid=? AND lastRead<?',max,chat,me.id,max).changes)changed(+chat);
    return {msgs:all('SELECT x.*,u.name FROM msgs x JOIN users u ON u.id=x.uid WHERE chat=? ORDER BY x.id DESC LIMIT 100',chat).reverse(),
      read:one('SELECT MAX(lastRead) x FROM members WHERE chat=? AND uid!=?',chat,me.id).x||0};
  },
  send(me,d){
    const reply=d.reply&&one('SELECT id FROM msgs WHERE id=? AND chat=?',d.reply,d.chat)?.id;
    me.color=!!d.color;post(me,d.chat,d.type,d.body,reply||null);
  },
  forward(me,{msg,chat}){
    const m=one('SELECT x.*,u.name FROM msgs x JOIN users u ON u.id=x.uid WHERE x.id=?',msg);
    if(!m)throw Error('پیام نیست');member(m.chat,me.id);
    post(me,chat,m.type,m.body,null,m.fwd||m.name);
  },
  del(me,{msg}){
    const m=one('SELECT * FROM msgs WHERE id=?',msg);if(!m)return;
    const c=member(m.chat,me.id);
    if(m.uid!==me.id&&c.owner!==me.id)throw Error('اجازه حذف ندارید');
    run('DELETE FROM msgs WHERE id=?',msg);changed(m.chat);
  },
  react(me,{msg,e}){
    const m=one('SELECT * FROM msgs WHERE id=?',msg);if(!m)return;member(m.chat,me.id);
    if(!FREE.includes(e)&&!(PAID.includes(e)&&A.isPro(me)))throw Error('ری‌اکشن پولی؛ برای خرید به مالک پیام دهید');
    const r=JSON.parse(m.reacts),s=new Set(r[e]);s.has(me.id)?s.delete(me.id):s.add(me.id);
    s.size?r[e]=[...s]:delete r[e];
    run('UPDATE msgs SET reacts=? WHERE id=?',JSON.stringify(r),msg);changed(m.chat);
  },
  create(me,{type,title}){
    if(!['group','channel'].includes(type)||!String(title||'').trim())throw Error('نام لازم است');
    return {chat:create(type,String(title).slice(0,50),me.id)};
  },
  join(me,{invite}){
    const c=one('SELECT id FROM chats WHERE invite=?',String(invite));if(!c)throw Error('لینک نامعتبر');
    join(c.id,me.id);changed(c.id);return {chat:c.id};
  },
  pv(me,{q}){
    q=String(q).trim().replace(/^@/,'');
    const o=q==='owner'?one("SELECT * FROM users WHERE role='owner'"):one('SELECT * FROM users WHERE tg=? OR username=?',q,q.toLowerCase());
    if(!o||o.id===me.id)throw Error('کاربر پیدا نشد');
    if(o.role==='owner'&&!A.isPro(me))throw Error('پی‌وی مالک مخصوص پریمیوم است');
    let c=one("SELECT c.id FROM chats c JOIN members a ON a.chat=c.id AND a.uid=? JOIN members b ON b.chat=c.id AND b.uid=? WHERE c.type='pv'",me.id,o.id)?.id;
    if(!c){c=create('pv','',me.id);join(c,o.id);changed(c)}
    return {chat:c};
  },
  settings(me,d){
    const phone=/^\+?\d{0,15}$/.test(d.phone||'')?d.phone||null:me.phone;
    run('UPDATE users SET name=?,phone=?,hidePhone=?,hideOnline=? WHERE id=?',String(d.name||me.name).slice(0,40),phone,d.hidePhone?1:0,d.hideOnline?1:0,me.id);
  },
  buy(me,{months}){
    if(me.role==='guest')throw Error('ابتدا با ربات وارد شوید');
    if(![0,1,2,3].includes(months))throw Error('مدت نامعتبر');
    if(one("SELECT 1 FROM requests WHERE uid=? AND status='pending'",me.id))throw Error('یک درخواست در انتظار دارید');
    const id=run('INSERT INTO requests(uid,months) VALUES(?,?)',me.id,months).lastInsertRowid;
    bot.notify({id,months},me);
  }
};
const session=t=>one('SELECT u.*,s.exp FROM sessions s JOIN users u ON u.id=s.uid WHERE token=? AND exp>?',String(t),Date.now());
io.use((s,next)=>session(s.handshake.auth.token)?next():next(Error('expired')));
io.on('connection',s=>{
  const token=s.handshake.auth.token,u=session(token);
  s.join('u'+u.id);
  const timer=setTimeout(()=>{s.emit('expired');s.disconnect()},Math.min(u.exp-Date.now(),2e9));
  s.on('disconnect',()=>clearTimeout(timer));
  s.on('api',(name,data,ack)=>{
    if(typeof ack!=='function')return;
    try{
      const me=session(token);if(!me){s.emit('expired');return s.disconnect()}
      me.role=A.role(me);
      if(!Object.hasOwn(actions,name))throw Error('نامعتبر');
      ack(actions[name](me,data||{})||{});
    }catch(e){ack({error:e.message})}
  });
  s.on('typing',chat=>{try{member(chat,u.id);all('SELECT uid FROM members WHERE chat=? AND uid!=?',chat,u.id).forEach(m=>io.to('u'+m.uid).emit('typing',chat))}catch{}});
});
srv.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Nova Chat up'));
bot.start();
