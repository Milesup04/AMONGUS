const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static("public"));

const rooms = new Map();
const makeCode = () => crypto.randomBytes(3).toString("hex").toUpperCase();
const cleanName = n => String(n || "Crewmate").replace(/[<>]/g,"").slice(0,14) || "Crewmate";
const publicRoom = room => ({
  code: room.code, phase: room.phase, host: room.host,
  settings: room.settings,
  players: [...room.players.values()].map(p => ({
    id:p.id, name:p.name, color:p.color, x:p.x, y:p.y,
    alive:p.alive, role: room.phase === "ended" ? p.role : undefined,
    ready:p.ready, connected:true
  })),
  tasksDone: room.tasksDone, tasksTotal: room.tasksTotal,
  votes: room.phase === "meeting" ? Object.keys(room.votes).length : 0
});
function emitRoom(room) { io.to(room.code).emit("state", publicRoom(room)); }
function createRoom(socket, name) {
  let code; do { code=makeCode(); } while(rooms.has(code));
  const room = { code, host:socket.id, phase:"lobby", players:new Map(),
    settings:{ impostors:1, maxPlayers:10, discussion:30, voting:60 },
    tasksDone:0, tasksTotal:0, votes:{}, meetingReason:"", bodies:[], lastKill:0 };
  rooms.set(code,room); addPlayer(room,socket,name); return room;
}
function addPlayer(room,socket,name) {
  const colors=["red","blue","green","pink","orange","yellow","black","white","purple","cyan"];
  const p={id:socket.id,name:cleanName(name),color:colors[room.players.size%colors.length],
    x:480+Math.random()*80,y:330+Math.random()*70,alive:true,role:"crewmate",
    ready:false,completed:[],lastMove:0};
  room.players.set(socket.id,p); socket.join(room.code); socket.data.room=room.code;
}
function getRoom(socket) { return rooms.get(socket.data.room); }
function startGame(room) {
  if(room.players.size<4) return false;
  const players=[...room.players.values()];
  players.forEach(p=>{p.role="crewmate";p.alive=true;p.completed=[];p.x=500+Math.random()*70;p.y=350+Math.random()*60;});
  const count=Math.min(room.settings.impostors,Math.max(1,Math.floor(players.length/3)));
  players.sort(()=>Math.random()-.5).slice(0,count).forEach(p=>p.role="impostor");
  room.tasksDone=0; room.tasksTotal=players.length*4; room.bodies=[]; room.votes={}; room.phase="playing";
  return true;
}
function endIfWon(room) {
  const alive=[...room.players.values()].filter(p=>p.alive);
  const imps=alive.filter(p=>p.role==="impostor").length;
  if(imps===0) room.phase="ended", room.result="Crewmates win!";
  else if(imps>=alive.length-imps) room.phase="ended", room.result="Impostors win!";
  else if(room.tasksDone>=room.tasksTotal) room.phase="ended", room.result="Crewmates win — tasks completed!";
  if(room.phase==="ended") io.to(room.code).emit("gameEnded",{result:room.result});
}
io.on("connection", socket=>{
  socket.on("createRoom",({name})=>{const r=createRoom(socket,name);socket.emit("joined",{code:r.code});emitRoom(r);});
  socket.on("joinRoom",({code,name})=>{
    const r=rooms.get(String(code||"").toUpperCase());
    if(!r) return socket.emit("errorMessage","Room not found.");
    if(r.phase!=="lobby" || r.players.size>=r.settings.maxPlayers) return socket.emit("errorMessage","That room is full or already in progress.");
    addPlayer(r,socket,name);socket.emit("joined",{code:r.code});emitRoom(r);
  });
  socket.on("settings",s=>{const r=getRoom(socket);if(!r||r.host!==socket.id||r.phase!=="lobby")return;
    r.settings.impostors=Math.max(1,Math.min(2,Number(s.impostors)||1));emitRoom(r);});
  socket.on("start",()=>{const r=getRoom(socket);if(!r||r.host!==socket.id)return;
    if(!startGame(r))return socket.emit("errorMessage","You need at least 4 players to start.");
    io.to(r.code).emit("gameStarted");emitRoom(r);
    for(const p of r.players.values()) io.to(p.id).emit("yourRole",{role:p.role,taskCount:4});
  });
  socket.on("move",pos=>{const r=getRoom(socket),p=r?.players.get(socket.id);if(!p||r.phase!=="playing"||!p.alive)return;
    const now=Date.now();if(now-p.lastMove<25)return;p.lastMove=now;
    p.x=Math.max(35,Math.min(965,Number(pos.x)||p.x));p.y=Math.max(35,Math.min(665,Number(pos.y)||p.y));
    socket.to(r.code).emit("playerMoved",{id:p.id,x:p.x,y:p.y});
  });
  socket.on("completeTask",()=>{const r=getRoom(socket),p=r?.players.get(socket.id);if(!p||r.phase!=="playing"||!p.alive||p.role!=="crewmate")return;
    if(p.completed.length>=4)return;p.completed.push(Date.now());r.tasksDone++;socket.emit("taskComplete",{count:p.completed.length});emitRoom(r);endIfWon(r);});
  socket.on("kill",targetId=>{const r=getRoom(socket),p=r?.players.get(socket.id),t=r?.players.get(targetId);
    if(!p||!t||r.phase!=="playing"||p.role!=="impostor"||!p.alive||!t.alive||t.role!=="crewmate")return;
    if(Math.hypot(p.x-t.x,p.y-t.y)>65||Date.now()-r.lastKill<18000)return;
    t.alive=false;r.bodies.push({x:t.x,y:t.y});r.lastKill=Date.now();
    io.to(r.code).emit("playerKilled",{id:t.id,x:t.x,y:t.y});emitRoom(r);endIfWon(r);
  });
  socket.on("report",()=>{const r=getRoom(socket),p=r?.players.get(socket.id);if(!r||!p||r.phase!=="playing"||!p.alive)return;
    r.phase="meeting";r.votes={};r.meetingReason="A body was reported";io.to(r.code).emit("meetingStarted",{reason:r.meetingReason});emitRoom(r);});
  socket.on("emergency",()=>{const r=getRoom(socket),p=r?.players.get(socket.id);if(!r||!p||r.phase!=="playing"||!p.alive)return;
    r.phase="meeting";r.votes={};r.meetingReason="Emergency meeting";io.to(r.code).emit("meetingStarted",{reason:r.meetingReason});emitRoom(r);});
  socket.on("vote",target=>{const r=getRoom(socket),p=r?.players.get(socket.id);if(!r||r.phase!=="meeting"||!p||!p.alive||r.votes[socket.id])return;
    r.votes[socket.id]=target;io.to(r.code).emit("voteUpdate",{count:Object.keys(r.votes).length,total:[...r.players.values()].filter(x=>x.alive).length});
    const alive=[...r.players.values()].filter(x=>x.alive);
    if(Object.keys(r.votes).length>=alive.length){
      const tally={};Object.values(r.votes).forEach(v=>{tally[v]=(tally[v]||0)+1;});
      const sorted=Object.entries(tally).sort((a,b)=>b[1]-a[1]);
      const ejected=sorted.length&&sorted[0][0]!=="skip"&&(!sorted[1]||sorted[0][1]>sorted[1][1])?sorted[0][0]:null;
      if(ejected&&r.players.has(ejected))r.players.get(ejected).alive=false;
      r.phase="playing";r.votes={};io.to(r.code).emit("meetingResult",{ejected:ejected? r.players.get(ejected).name:null,role:ejected?r.players.get(ejected).role:null});
      emitRoom(r);endIfWon(r);
    }
  });
  socket.on("disconnect",()=>{const r=getRoom(socket);if(!r)return;r.players.delete(socket.id);
    if(!r.players.size)rooms.delete(r.code);else{if(r.host===socket.id)r.host=r.players.keys().next().value;emitRoom(r);}});
});
const port=process.env.PORT||3000;
server.listen(port,()=>console.log(`SpaceCrew running on ${port}`));