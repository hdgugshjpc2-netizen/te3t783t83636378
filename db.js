const fs=require('fs'),path=require('path'),Database=require('better-sqlite3');
const dir=process.env.DATA_DIR||path.join(__dirname,'data');
fs.mkdirSync(dir,{recursive:true});
const db=new Database(path.join(dir,'nova.db'));
db.pragma('journal_mode=WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,tg TEXT UNIQUE,name TEXT,username TEXT UNIQUE,pass TEXT,role TEXT,until INTEGER,phone TEXT,hidePhone INTEGER DEFAULT 1,hideOnline INTEGER DEFAULT 0,seen INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,exp INTEGER);
CREATE TABLE IF NOT EXISTS codes(tg TEXT PRIMARY KEY,code TEXT,exp INTEGER);
CREATE TABLE IF NOT EXISTS chats(id INTEGER PRIMARY KEY,type TEXT,title TEXT,owner INTEGER,invite TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS members(chat INTEGER,uid INTEGER,lastRead INTEGER DEFAULT 0,PRIMARY KEY(chat,uid));
CREATE TABLE IF NOT EXISTS msgs(id INTEGER PRIMARY KEY,chat INTEGER,uid INTEGER,type TEXT,body TEXT,reply INTEGER,fwd TEXT,color INTEGER,reacts TEXT DEFAULT '{}',ts INTEGER);
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY,uid INTEGER,months INTEGER,status TEXT DEFAULT 'pending');
CREATE TABLE IF NOT EXISTS logs(uid INTEGER,action TEXT,ts INTEGER);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT);`);
module.exports=db;
