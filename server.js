const http = require('node:http')
const fs = require('node:fs')
const crypto = require('node:crypto')
const path = require('node:path')
const rooms = new Map()
const saveDir = process.env.SAVE_DIR || path.join(__dirname,'.saves')
const savePath = code => path.join(saveDir,`${code}.json`)
function save(code, room){
  fs.mkdirSync(saveDir,{recursive:true,mode:0o700})
  fs.writeFileSync(savePath(code)+'.tmp',JSON.stringify(room),{mode:0o600,flush:true})
  fs.renameSync(savePath(code)+'.tmp',savePath(code))
}
function restore(code){
  if(rooms.has(code))return rooms.get(code)
  if(!/^[A-F0-9]{8}$/.test(code)||!fs.existsSync(savePath(code)))return
  const room=JSON.parse(fs.readFileSync(savePath(code),'utf8'))
  rooms.set(code,room)
  return room
}
const counts = [2,9,17,17,2,13,13,5,5,6,2,8,3]
const titles = ['玩法说明','导游工作手册','导游剧本','游客剧本','怪谈旅行团免责声明','怪谈收藏册','探案手记','河原隆一失踪案','怪谈作家杀人案','废纸条','早见的信','真相手册','雾散时分']
const stages = ['入馆登记','欢迎来到怪谈收藏馆','怪谈之夜 · 1 号展厅','怪谈之夜 · 2 号展厅','怪谈之夜 · 3 号展厅','记忆碎片','最大的谎言','终幕','雾散时分','真相复盘']
const questions = {
  2:['小野家一共有几位家庭成员？','小野家着火的原因是什么？','怪屋里看到的孩子是谁？'],
  3:['鬼童是谁？为什么这个名字一直出现在孤儿院？','宿舍大火中被烧焦的尸体是谁？'],
  4:['课本为什么会自杀？','谁写的诅咒信？','吊在天花板上的人是谁？谁杀了 TA？'],
  5:['三个怪谈的真相是什么？写下你们从手记中找到的联系与依据。'],
  6:['怪谈作者是谁？','她为什么突然联系河原隆一？','案件真相是什么？凶手是谁？'],
  7:['河原隆一相框里的人是谁？','两具尸体分别是谁？谁杀了他们，为什么？','你的名字是？','你对面的人是谁？']
}
const cutUntil = {'2-7':3,'3-7':3,'2-8':4}
function library(step, role){
  const books = []
  function add(id,end=counts[id],start=1){
    books.push({id,title:titles[id],end,start})
  }
  add(0); add(4)
  if(step) add(role+2,[0,4,7,8,10,12,14,17,17,17][step],[0,1,5,7,role?9:8,11,13,15,15,15][step])
  if(step>=2){
    const hall=Math.min(step-2,2)
    add(5,[6,10,13][hall],[1,7,11][hall])
    if(role===0) add(1,[4,6,9][hall],[1,5,7][hall])
    else add(9,[2,3,6][hall],[1,3,4][hall])
  }
  for(const [threshold,id] of [[5,6],[6,8],[7,7],[8,12],[9,11],[9,10]]) if(step>=threshold)add(id)
  return books
}
setInterval(()=>{for(const [code,room] of rooms) if(Date.now()-room.last>43200000)rooms.delete(code)},600000).unref()
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  function send(data,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  function file(path,type){res.setHeader('Content-Type',type);fs.createReadStream(path).on('error',()=>res.destroy()).pipe(res)}
  try{
    const url=new URL(req.url,'http://localhost')
    if(url.pathname==='/')return file('index.html','text/html; charset=utf-8')
    if(url.pathname==='/art')return file('pages/0-1.jpg','image/jpeg')
    if(!['/api','/page'].includes(url.pathname))return send({},404)
    const chunks=[]
    let size=0
    for await(const chunk of req){size+=chunk.length;if(size>12288)return send({},413);chunks.push(chunk)}
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')
    let code=String(data.code||url.searchParams.get('code'))
    if(data.action==='create'){
      if(process.env.INVITE && data.invite!==process.env.INVITE)return send({error:'开房口令不正确'})
      if(rooms.size>=500)return send({error:'房间已满'})
      do{code=crypto.randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code)||fs.existsSync(savePath(code)))
    rooms.set(code,{players:[],step:0,last:Date.now(),messages:[],answers:{}})
    }
    const saved=restore(code)
    const room=saved && structuredClone(saved)
    if(!room)return send({error:'房间不存在或已过期',expired:true})
    const token=req.headers.authorization||req.headers.cookie?.split('; ').find(item=>item.startsWith('key'+code+'='))?.split('=')[1]
    let role=room.players.findIndex(player=>player?.token && player.token===token)
    if(['create','join'].includes(data.action)&&role<0){
      role=data.role
      if(![0,1].includes(role)||room.players[role])return send({error:'角色已被选择，请换另一个角色'})
      room.players[role]={token:crypto.randomUUID(),name:'',ready:false}
    }
    if(role<0)return send({error:'请重新入馆',expired:true})
    const books=library(room.step,role)
    if(url.pathname==='/page'){
      const id=Number(url.searchParams.get('id')),page=Number(url.searchParams.get('p'))
      if(!Number.isInteger(page)||page<1||!books.some(book=>book.id===id&&page<=book.end))return send({},403)
      const key=`${id}-${page}`
      return file(`pages/${key}${room.step<cutUntil[key]?'-cut':''}.jpg`,'image/jpeg')
    }
    const me=room.players[role]
    room.last=me.seen=Date.now()
    const text=String(data.text||'').trim()
    room.answers ||= {}
    if(data.action==='answer'){
      const prompts=questions[room.step]
      if(data.step!==room.step||!prompts||me.ready)return send({error:'此幕已关闭提交，或请先撤回确认'})
      if(!Array.isArray(data.answers)||data.answers.length!==prompts.length||data.answers.some(answer=>typeof answer!=='string'||!answer.trim()||answer.length>500))return send({error:'请填写本幕所有问题，每题不超过 500 字'})
      room.answers[room.step] ||= {}
      room.answers[room.step][role]=data.answers.map(answer=>answer.trim())
    }
    if(data.action==='chat'&&text){room.messages.push({role,text:text.slice(0,500)});if(room.messages.length>100)room.messages.shift()}
    if(data.action==='ready'&&data.step===room.step&&room.step<9){
      if(questions[room.step]&&!room.answers[room.step]?.[role])return send({error:'请先提交本幕推理'})
      if(!room.step&&!me.ready){if(!text)return send({error:'请先阅读声明并署名'});me.name=text.slice(0,16)}
      me.ready=!me.ready
      if(room.players[0]?.ready&&room.players[1]?.ready){room.step++;room.players.forEach(player=>player.ready=false)}
    }
    if(data.action!=='sync')save(code,room)
    rooms.set(code,room)
    res.setHeader('Set-Cookie',`key${code}=${me.token}; HttpOnly; SameSite=Lax; Path=/page; Max-Age=43200${req.headers['x-forwarded-proto']==='https'?'; Secure':''}`)
    send({code,role,token:me.token,step:room.step,title:stages[room.step],books:library(room.step,role),questions:questions[room.step]||[],answers:room.answers[room.step]?.[role]||[],review:room.step===9?Object.entries(room.answers).map(([step,answers])=>({title:stages[step],questions:questions[step],answers})):[],players:[0,1].map(index=>{
      const player=room.players[index]
      return player?{name:player.name,ready:player.ready,online:Date.now()-player.seen<15000}:null
    }),messages:room.messages})
  }catch(error){console.error(error.message);send({error:'请求或存档失败，请检查服务日志后重试'},400)}
})
if(require.main===module)server.listen(process.env.PORT||3000,process.env.RENDER?'0.0.0.0':'127.0.0.1')
module.exports=server
