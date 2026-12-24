const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const prefs=JSON.parse(localStorage.prefs||'{"theme":"blue","f":15,"r":16}');
let token=localStorage.token,sock,me,chats=[],cur,msgs=[],reply,typingT,lastTyping=0;
const THEMES={blue:['#2ea6ff','#0a1020'],yellow:['#e8b800','#171305'],plain:['#8a94a8','#111318'],ocean:['#00e5ff','#02161f'],emerald:['#19f59a','#03170f'],ruby:['#ff3d81','#1c0512']};
const WORDS='سلام رفیق|دمت گرم|چطوری؟|قربونت|عشقی|ایول|بزن بریم|خسته نباشی|فدات|نه بابا|جدی؟|خیلی باحالی|مخلصیم|چه خبر؟|شب بخیر|صبح بخیر|دلم تنگ شده|بیخیال|حله|چشم|آخ آخ|ترکوندی|مرسی|ببخشید|کجایی؟|الان میام|عالیه|خندیدم|تولدت مبارک|خدافظ'.split('|');
const sticker=i=>`<span class="sticker" style="background:hsl(${i*47%360} 85% 70%)">${WORDS[i]}</span>`;
function toast(t){$('#toast').textContent=t;setTimeout(()=>$('#toast').textContent='',3000)}
const api=(n,d)=>new Promise((ok,no)=>sock.emit('api',n,d,r=>{if(r.error){toast(r.error);no(r.error)}else ok(r)}));
function theme(){
  let t=prefs.theme;if(!me?.pro&&['ocean','emerald','ruby'].includes(t))t='blue';
  const s=document.documentElement.style;
  s.setProperty('--a',THEMES[t][0]);s.setProperty('--bg',THEMES[t][1]);s.setProperty('--f',prefs.f+'px');s.setProperty('--r',prefs.r+'px');
  localStorage.prefs=JSON.stringify(prefs);
}
function logout(){delete localStorage.token;location.reload()}
document.querySelectorAll('[data-in]').forEach(b=>b.onclick=async()=>{
  const k=b.dataset.in,v=id=>$('#'+id).value.trim();
  const body=k==='normal'?{tg:v('tg'),code:v('code')}:k==='pro'?{username:v('username'),password:v('password')}:k==='owner'?{phone:v('phone'),code:v('ocode')}:{};
  const r=await(await fetch('/api/login/'+k,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})).json();
  if(r.error)return toast(r.error);
  localStorage.token=token=r.token;start();
});
function start(){
  sock=io({auth:{token}});
  sock.on('connect',async()=>{
    $('#login').hidden=true;$('#app').hidden=false;await refresh();
    const inv=new URLSearchParams(location.search).get('join');
    if(inv){history.replaceState(0,'','/');open((await api('join',{invite:inv})).chat)}else if(cur)open(cur);
  });
  sock.on('connect_error',e=>e.message==='expired'&&logout());
  sock.on('expired',logout);
  sock.on('changed',async c=>{await refresh();if(c===cur)open(c)});
  sock.on('typing',c=>{if(c!==cur)return;$('#status').textContent='typing...';clearTimeout(typingT);typingT=setTimeout(head,1500)});
}
async function refresh(){const r=await api('init');me=r.me;chats=r.chats;theme();$('#ad').hidden=me.pro;list();head()}
function list(){
  const q=$('#search').value;
  $('#list').innerHTML=chats.filter(c=>c.title.includes(q)).map(c=>`<li data-id="${c.id}" class="${c.id===cur?'on':''}"><span class="av">${c.type==='saved'?'🔖':esc(c.title[0])}</span><span>${c.type==='channel'?'📢 ':c.type==='group'?'👥 ':''}${esc(c.title)}</span>${c.unread?`<span class="badge">${c.unread}</span>`:''}</li>`).join('');
}
function head(){
  const c=chats.find(c=>c.id===cur);if(!c)return;
  $('#title').textContent=c.title;$('#status').textContent=c.status||{channel:'کانال',group:'گروه',saved:''}[c.type];$('#link').hidden=!c.invite;
}
const text=s=>esc(s).replace(/\]([^\[\]]+)\[/g,'<span class="spoiler">$1</span>').replace(/https?:\/\/[^\s<]+/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
function body(m){
  if(m.type==='sticker')return sticker(+m.body);
  if(m.type==='voice')return `<div class="voice"><button data-play="${m.id}">▶</button><span class="wave">${Array.from({length:28},(_,i)=>`<s style="height:${5+(m.body.charCodeAt(40+i*13)||7)%20}px"></s>`).join('')}</span></div>`;
  return `<span class="${m.color?'rainbow':''}">${text(m.body)}</span>`;
}
async function open(id){
  const same=id===cur;cur=id;
  const r=await api('open',{chat:id});if(cur!==id)return;
  msgs=r.msgs;$('#app').classList.add('open');
  const box=$('#msgs'),bottom=!same||box.scrollHeight-box.scrollTop-box.clientHeight<80;
  box.innerHTML=msgs.map(m=>{
    const mine=m.uid===me.id,q=msgs.find(x=>x.id===m.reply);
    return `<div class="m ${mine?'me':''}" data-m="${m.id}">${mine?'':`<small>${esc(m.name)}</small>`}${m.fwd?`<small>فوروارد از ${esc(m.fwd)}</small>`:''}${q?`<div class="q">${q.type==='text'?text(q.body.slice(0,60)):'رسانه'}</div>`:''}${body(m)}<small>${Object.entries(JSON.parse(m.reacts)).map(([e,u])=>e+u.length).join(' ')} ${new Date(m.ts).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})} ${mine?(m.id<=r.read?'✓✓':'✓'):''}</small></div>`;
  }).join('');
  if(bottom)box.scrollTop=box.scrollHeight;
  list();head();
}
function modal(html){const d=$('#dlg');d.innerHTML=html+'<button data-x>بستن</button>';if(!d.open)d.showModal();return d}
const close=()=>$('#dlg').close();
$('#dlg').addEventListener('click',e=>e.target.dataset.x!==undefined&&close());
function send(type,b){
  if(!cur)return;
  return api('send',{chat:cur,type,body:b,reply,color:prefs.color}).then(()=>{reply=null;$('#replying').hidden=true});
}
$('#go').onclick=()=>{const t=$('#text');if(t.value.trim())send('text',t.value).then(()=>t.value='')};
$('#text').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#go').click()}};
$('#text').oninput=()=>{if(cur&&Date.now()-lastTyping>1000){lastTyping=Date.now();sock.emit('typing',cur)}};
$('#list').onclick=e=>{const li=e.target.closest('li');if(li)open(+li.dataset.id)};
$('#search').oninput=list;
$('#back').onclick=()=>{cur=null;$('#app').classList.remove('open')};
$('#link').onclick=()=>{navigator.clipboard.writeText(location.origin+'/?join='+chats.find(c=>c.id===cur).invite);toast('لینک کپی شد')};
let rec;
$('#mic').onclick=async()=>{
  if(rec){rec.stop();return}
  if(!cur)return;
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch{return toast('دسترسی میکروفون داده نشد')}
  const parts=[],target=cur;rec=new MediaRecorder(stream,{audioBitsPerSecond:32000});
  rec.ondataavailable=e=>parts.push(e.data);
  rec.onstop=()=>{
    stream.getTracks().forEach(t=>t.stop());rec=null;$('#mic').textContent='🎤';
    const f=new FileReader();f.onload=()=>api('send',{chat:target,type:'voice',body:f.result});
    f.readAsDataURL(new Blob(parts,{type:parts[0]?.type}));
  };
  rec.start();$('#mic').textContent='⏹';setTimeout(()=>rec?.state==='recording'&&rec.stop(),120000);
};
$('#stk').onclick=()=>{
  if(!me.pro)return toast('استیکرها پریمیوم‌اند؛ برای خرید به مالک پیام دهید');
  modal(WORDS.map((_,i)=>`<button data-s="${i}">${sticker(i)}</button>`).join('')).onclick=e=>{const b=e.target.closest('[data-s]');if(b){send('sticker',b.dataset.s);close()}};
};
let audio;
function menu(id){
  const m=msgs.find(x=>x.id===id);
  modal(`<div>${['👍','❤️','😂','🔥','😢','💎','🚀','👑'].map(e=>`<button data-e="${e}">${e}</button>`).join('')}</div><button data-a="reply">پاسخ</button><button data-a="copy">کپی</button><select id="fwd"><option value="">فوروارد به…</option>${chats.map(c=>`<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select><button data-a="del">حذف</button>`).onclick=e=>{
    const {e:emoji,a}=e.target.dataset;
    if(emoji)api('react',{msg:id,e:emoji});
    if(a==='reply'){reply=id;$('#replying').hidden=false;$('#replying').textContent='پاسخ به '+m.name+' (برای لغو بزنید)'}
    if(a==='copy'&&m.type==='text')navigator.clipboard.writeText(m.body);
    if(a==='del')api('del',{msg:id});
    if(emoji||a)close();
  };
  $('#fwd').onchange=e=>{api('forward',{msg:id,chat:+e.target.value}).then(()=>toast('فوروارد شد'));close()};
}
$('#replying').onclick=()=>{reply=null;$('#replying').hidden=true};
$('#msgs').oncontextmenu=e=>{const m=e.target.closest('[data-m]');if(m){e.preventDefault();menu(+m.dataset.m)}};
let press;
$('#msgs').ontouchstart=e=>{const m=e.target.closest('[data-m]');if(m)press=setTimeout(()=>menu(+m.dataset.m),500)};
$('#msgs').ontouchend=$('#msgs').ontouchmove=()=>clearTimeout(press);
$('#msgs').onclick=e=>{
  e.target.closest('.spoiler')?.classList.add('show');
  const p=e.target.dataset.play;
  if(p){audio?.pause();audio=new Audio(msgs.find(m=>m.id==p).body);audio.play()}
};
$('#new').onclick=()=>{
  modal(`<input id="val" placeholder="نام، آیدی عددی، نام کاربری یا لینک دعوت"><button data-t="pv">پی‌وی</button><button data-t="owner">پی‌وی مالک</button><button data-t="group">گروه جدید</button><button data-t="channel">کانال جدید</button><button data-t="join">پیوستن با لینک</button>`).onclick=async e=>{
    const t=e.target.dataset.t,v=$('#val')?.value.trim();if(!t)return;
    const r=t==='pv'||t==='owner'?await api('pv',{q:t==='owner'?'owner':v}):t==='join'?await api('join',{invite:v.split('join=').pop()}):await api('create',{type:t,title:v});
    close();await refresh();open(r.chat);
  };
};
$('#set').onclick=()=>{
  const names={blue:'آبی',yellow:'زرد',plain:'ساده',ocean:'اقیانوسی',emerald:'زمردی',ruby:'یاقوتی'};
  const chk=(id,l,v,off)=>`<label><input type="checkbox" id="${id}" ${v?'checked':''} ${off?'disabled':''}> ${l}</label>`;
  modal(`<input id="name" value="${esc(me.name)}"><select id="th">${Object.entries(names).map(([k,n],i)=>`<option value="${k}" ${prefs.theme===k?'selected':''} ${i>2&&!me.pro?'disabled':''}>${n}</option>`).join('')}</select><label>اندازه فونت <input type="range" id="fs" min="12" max="20" value="${prefs.f}"></label>${chk('round','گوشه گرد پیام',prefs.r>5)}${chk('color','متن رنگی متحرک (پریمیوم)',prefs.color&&me.pro,!me.pro)}<input id="ph" placeholder="شماره (اختیاری)" value="${esc(me.phone||'')}">${chk('hp','مخفی کردن شماره',me.hidePhone)}${chk('ho','مخفی کردن آنلاین بودن',me.hideOnline)}<small>مالک سرویس شماره ثبت‌شده و لاگ ورود شما را می‌بیند.</small><button id="save">ذخیره</button>${me.pro?'':'<select id="months"><option value="1">۱ ماهه</option><option value="2">۲ ماهه</option><option value="3">۳ ماهه</option><option value="0">نامحدود</option></select><button id="buy">ثبت درخواست پریمیوم</button>'}<button id="out">خروج</button>`);
  $('#save').onclick=async()=>{
    Object.assign(prefs,{theme:$('#th').value,f:+$('#fs').value,r:$('#round').checked?16:3,color:$('#color').checked});
    await api('settings',{name:$('#name').value,phone:$('#ph').value,hidePhone:$('#hp').checked,hideOnline:$('#ho').checked});
    close();refresh();
  };
  $('#out').onclick=logout;
  if($('#buy'))$('#buy').onclick=()=>api('buy',{months:+$('#months').value}).then(()=>{toast('درخواست برای مالک ارسال شد');close()});
};
theme();
fetch('/api/config').then(r=>r.json()).then(c=>$('#ownerBox').hidden=!c.ownerSetup);
if(token)start();
