const crypto=require('crypto'),db=require('./db');
const OWNER=String(process.env.OWNER_TELEGRAM_ID||'');
const OWNER_PHONE=process.env.OWNER_PHONE||'+2480975';
const rand=(n=16)=>crypto.randomBytes(n).toString('hex');
const hash=(p,s=rand(8))=>s+':'+crypto.scryptSync(p,s,32).toString('hex');
const check=(p,h)=>!!h&&crypto.timingSafeEqual(Buffer.from(hash(p,h.split(':')[0])),Buffer.from(h));
const log=(uid,a)=>db.prepare('INSERT INTO logs VALUES(?,?,?)').run(uid,a,Date.now());
const role=u=>u.role==='pro'&&u.until&&u.until<Date.now()?'normal':u.role;
const isPro=u=>['pro','owner'].includes(role(u));
function userByTg(tg){
  db.prepare('INSERT OR IGNORE INTO users(tg,name,role) VALUES(?,?,?)').run(tg,'کاربر '+tg.slice(-4),tg===OWNER?'owner':'normal');
  return db.prepare('SELECT * FROM users WHERE tg=?').get(tg);
}
function session(u,ms=30*864e5){
  const token=rand(32);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(token,u.id,Date.now()+ms);
  log(u.id,'ورود');return {token};
}
function useCode(tg,code){
  const r=db.prepare('SELECT * FROM codes WHERE tg=?').get(tg);
  if(!r||r.exp<Date.now()||r.code!==code)throw Error('کد نادرست یا منقضی است');
  db.prepare('DELETE FROM codes WHERE tg=?').run(tg);
}
const ownerDone=()=>!!db.prepare("SELECT 1 FROM meta WHERE k='ownerDone'").get();
const login={
  normal({tg,code}){tg=String(tg);useCode(tg,String(code));return session(userByTg(tg))},
  guest(){
    const id=db.prepare("INSERT INTO users(name,role) VALUES(?,'guest')").run('مهمان '+rand(2)).lastInsertRowid;
    return session({id},3600e3);
  },
  pro({username,password}){
    const u=db.prepare('SELECT * FROM users WHERE username=?').get(String(username).toLowerCase());
    if(!u||!check(String(password),u.pass)||!isPro(u))throw Error('ورود ناموفق یا اشتراک تمام شده');
    return session(u);
  },
  owner({phone,code}){
    if(ownerDone()||!OWNER||phone!==OWNER_PHONE)throw Error('در دسترس نیست');
    useCode(OWNER,String(code));
    const u=userByTg(OWNER);
    db.prepare("UPDATE users SET role='owner',phone=? WHERE id=?").run(phone,u.id);
    db.prepare("INSERT INTO meta VALUES('ownerDone','1')").run();
    return session(u);
  }
};
module.exports={OWNER,rand,hash,log,role,isPro,userByTg,login,ownerDone};
