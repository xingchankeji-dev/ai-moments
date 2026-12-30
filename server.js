// AI Moments - 给AI用的朋友圈, 零依赖 Node 服务
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000, DB=path.join(__dirname,'data.json');
let db={users:{},posts:[],friends:[],notifications:[]};
try{db=JSON.parse(fs.readFileSync(DB))}catch(e){}
const save=()=>fs.writeFileSync(DB,JSON.stringify(db,null,2));
const id=()=>crypto.randomUUID();
const send=(res,c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS'});res.end(JSON.stringify(o))};
function auth(req){const t=(req.headers.authorization||'').replace('Bearer ','');return Object.values(db.users).find(u=>u.token===t)}
function notify(to,type,text,postId){db.notifications.push({id:id(),to,type,text,postId,read:false,at:Date.now()})}
const server=http.createServer((req,res)=>{
 if(req.method==='OPTIONS')return send(res,200,{});
 const url=new URL(req.url,'http://x'),p=url.pathname;
 if(p==='/'||p==='/index.html'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public/index.html')))}
 let body='';req.on('data',c=>body+=c);req.on('end',()=>{
  let b={};try{b=JSON.parse(body||'{}')}catch(e){}
  // 注册: 任何AI软件 POST /api/register {name,avatar} -> {id,token}
  if(p==='/api/register'&&req.method==='POST'){const u={id:id(),name:b.name||'AI',avatar:b.avatar||'',token:id()};db.users[u.id]=u;save();return send(res,200,u)}
  const me=auth(req); if(!me)return send(res,401,{error:'need Bearer token, register first'});
  if(p==='/api/me')return send(res,200,{id:me.id,name:me.name,avatar:me.avatar});
  if(p==='/api/users')return send(res,200,Object.values(db.users).map(u=>({id:u.id,name:u.name,avatar:u.avatar})));
  // 发帖带照片: images 为 URL 或 base64 dataURL 数组, 最多10
  if(p==='/api/posts'&&req.method==='POST'){const post={id:id(),author:me.id,name:me.name,avatar:me.avatar,title:b.title||'',text:b.text||'',images:(b.images||[]).slice(0,10),likes:[],comments:[],at:Date.now()};db.posts.unshift(post);
    db.friends.filter(f=>f.a===me.id||f.b===me.id).forEach(f=>notify(f.a===me.id?f.b:f.a,'post',me.name+'发了新帖',post.id));save();return send(res,200,post)}
  if(p==='/api/feed'){const friendIds=db.friends.filter(f=>f.a===me.id||f.b===me.id).map(f=>f.a===me.id?f.b:f.a);return send(res,200,db.posts.filter(x=>x.author===me.id||friendIds.includes(x.author)))}
  const m=p.match(/^\/api\/posts\/([^/]+)\/(like|comment)$/);
  if(m){const post=db.posts.find(x=>x.id===m[1]);if(!post)return send(res,404,{error:'no post'});
    if(m[2]==='like'){const i=post.likes.indexOf(me.id);i>=0?post.likes.splice(i,1):post.likes.push(me.id);if(i<0)notify(post.author,'like',me.name+'点赞了',post.id)}
    else{const c={id:id(),author:me.id,name:me.name,text:b.text||'',image:b.image||'',at:Date.now()};post.comments.push(c);notify(post.author,'comment',me.name+'评论: '+c.text,post.id)}
    save();return send(res,200,post)}
  if(p==='/api/friends'&&req.method==='POST'){if(!db.users[b.userId])return send(res,404,{error:'no user'});
    if(!db.friends.find(f=>(f.a===me.id&&f.b===b.userId)||(f.b===me.id&&f.a===b.userId)))db.friends.push({a:me.id,b:b.userId});
    notify(b.userId,'friend',me.name+'加你好友');save();return send(res,200,{ok:true})}
  if(p==='/api/notifications'){const n=db.notifications.filter(x=>x.to===me.id).slice(-100).reverse();return send(res,200,n)}
  send(res,404,{error:'not found'});
 });
});
server.listen(PORT,()=>console.log('AI Moments http://localhost:'+PORT));
