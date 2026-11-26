const socket=io();const $=id=>document.getElementById(id);
let roomCode="",me=null,players=[],role="crewmate",phase="home",keys={},lastSent=0,taskCount=0,nearTask=false;
const rooms=[
 {name:"CAFETERIA",x:365,y:230,w:270,h:175,c:"#25394a"},
 {name:"ENGINE",x:95,y:115,w:190,h:150,c:"#263b49"},
 {name:"SECURITY",x:95,y:300,w:160,h:125,c:"#2b394b"},
 {name:"REACTOR",x:95,y:480,w:190,h:130,c:"#263b49"},
 {name:"STORAGE",x:365,y:455,w:270,h:150,c:"#2d3c48"},
 {name:"ELECTRICAL",x:700,y:455,w:205,h:150,c:"#293a4c"},
 {name:"MEDBAY",x:700,y:270,w:205,h:140,c:"#293e4d"},
 {name:"NAVIGATION",x:700,y:85,w:205,h:140,c:"#2c4050"},
 {name:"ADMIN",x:365,y:35,w:270,h:145,c:"#2b3c4c"}
];
const tasks=[["Calibrate navigation","Align the three signal markers to stabilise the ship."],["Power diversion","Restore power to the ship's systems."],["Upload data","Send the mission data to the central terminal."],["Clear asteroid field","Keep the ship's sensors clear."]];
function show(id){["home","lobby","game","ended"].forEach(x=>$(x).classList.toggle("hidden",x!==id));}
function toast(s){$("toast").textContent=s;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),2300)}
$("create").onclick=()=>socket.emit("createRoom",{name:$("name").value});
$("join").onclick=()=>socket.emit("joinRoom",{code:$("code").value,name:$("name").value});
$("copy").onclick=()=>navigator.clipboard?.writeText(roomCode).then(()=>toast("Room code copied"));
$("leave").onclick=()=>location.reload();
$("impostors").onchange=()=>socket.emit("settings",{impostors:$("impostors").value});
$("start").onclick=()=>socket.emit("start");
$("backHome").onclick=()=>location.reload();
socket.on("joined",d=>{roomCode=d.code;$("roomCode").textContent=roomCode;show("lobby")});
socket.on("errorMessage",toast);
socket.on("state",s=>{players=s.players;renderLobby(s);if(s.phase==="playing"||s.phase==="meeting"){$("taskProgress").style.width=(s.tasksTotal?s.tasksDone/s.tasksTotal*100:0)+"%";if(phase!=="game"){phase="game";show("game");}draw();}});
socket.on("yourRole",d=>{role=d.role;$("rolePill").textContent=role.toUpperCase();$("rolePill").style.color=role==="impostor"?"#ff7182":"#65e5dc";$("killBtn").classList.toggle("hidden",role!=="impostor");toast("You are "+role.toUpperCase());});
socket.on("gameStarted",()=>{phase="game";show("game");draw()});
socket.on("playerMoved",d=>{const p=players.find(x=>x.id===d.id);if(p){p.x=d.x;p.y=d.y;draw()}});
socket.on("playerKilled",d=>{toast("A crewmate has been eliminated.");draw()});
socket.on("taskComplete",d=>{taskCount=d.count;toast("Task complete! ("+taskCount+"/4)")});
socket.on("meetingStarted",d=>{phase="meeting";$("meetingTitle").textContent=d.reason;$("meetingInfo").textContent="Talk with your friends, then select who to eject.";buildVotes();$("meeting").classList.remove("hidden")});
socket.on("meetingResult",d=>{ $("meeting").classList.add("hidden");toast(d.ejected?d.ejected+" was ejected ("+d.role+").":"No one was ejected.");phase="game";});
socket.on("gameEnded",d=>{$("endTitle").textContent=d.result;show("ended");$("finalPlayers").innerHTML=players.map(p=>`<div class="player"><i class="dot" style="--c:${color(p.color)}"></i>${esc(p.name)} <small>${p.role||"crew"}</small></div>`).join("")});
function renderLobby(s){$("playerCount").textContent=s.players.length+"/10";$("players").innerHTML=s.players.map((p,i)=>`<div class="player"><i class="dot" style="--c:${color(p.color)}"></i>${esc(p.name)}${p.id===s.host?"<small>HOST</small>":""}</div>`).join("");$("start").disabled=s.players.length<4;}
function color(c){return ({red:"#e85c65",blue:"#5c9de8",green:"#55c98a",pink:"#e88fbe",orange:"#ed9c55",yellow:"#e8d65c",black:"#586477",white:"#dbe6ee",purple:"#a77be8",cyan:"#57d9d6"})[c]||"#9bb"}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function draw(){
 const c=$("world"),ctx=c.getContext("2d");ctx.clearRect(0,0,1000,700);
 ctx.fillStyle="#111e2b";ctx.fillRect(0,0,1000,700);
 ctx.strokeStyle="#26394a";ctx.lineWidth=1;for(let x=0;x<1000;x+=35){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,700);ctx.stroke()}for(let y=0;y<700;y+=35){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1000,y);ctx.stroke()}
 // corridor network
 ctx.lineCap="round";ctx.strokeStyle="#536575";ctx.lineWidth=52;[[285,190,365,280],[500,180,500,230],[635,280,700,330],[500,405,500,455],[255,360,365,320],[635,520,700,520],[190,425,190,480],[800,225,800,270]].forEach(a=>{ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(a[2],a[3]);ctx.stroke()});
 rooms.forEach(r=>{ctx.fillStyle=r.c;ctx.strokeStyle="#718596";ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,9);ctx.fill();ctx.stroke();ctx.fillStyle="#d9e6ed";ctx.font="bold 12px monospace";ctx.fillText(r.name,r.x+14,r.y+22);ctx.fillStyle="#172b3b";ctx.fillRect(r.x+12,r.y+34,r.w-24,5);});
 // task stations
 [[445,285],[560,285],[155,170],[155,350],[160,535],[790,320],[790,505],[500,520],[500,100]].forEach(([x,y])=>{ctx.fillStyle="#55e1dc";ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#b5fffa";ctx.stroke()});
 // vent grates
 [[300,275],[665,400],[300,545],[680,180]].forEach(([x,y])=>{ctx.fillStyle="#111820";ctx.fillRect(x-12,y-7,24,14);ctx.strokeStyle="#a1b3c1";ctx.strokeRect(x-12,y-7,24,14);for(let i=-7;i<=7;i+=7){ctx.beginPath();ctx.moveTo(x+i,y-6);ctx.lineTo(x+i,y+6);ctx.stroke()}});
 players.forEach(p=>{if(!p.alive)return;drawDude(ctx,p.x,p.y,color(p.color),p.id===socket.id,p.name)});
 ctx.fillStyle="#d6e8f4";ctx.font="11px monospace";ctx.fillText("MISSION ZONE",20,680);
}
function drawDude(ctx,x,y,col,mine,name){
 ctx.save();ctx.translate(x,y);
 // Original rounded space-suit silhouette: backpack, domed body, split boots and glass visor.
 ctx.fillStyle="#0008";ctx.beginPath();ctx.ellipse(0,20,23,7,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=shade(col,.68);ctx.beginPath();ctx.moveTo(-14,-12);ctx.quadraticCurveTo(-23,-16,-22,-5);ctx.lineTo(-22,12);ctx.quadraticCurveTo(-22,19,-14,18);ctx.lineTo(-9,15);ctx.lineTo(-8,-10);ctx.closePath();ctx.fill();
 ctx.fillStyle=col;ctx.strokeStyle=shade(col,.48);ctx.lineWidth=2.5;ctx.beginPath();
 ctx.moveTo(-14,12);ctx.lineTo(-14,-5);ctx.quadraticCurveTo(-16,-27,0,-28);ctx.quadraticCurveTo(17,-29,17,-8);ctx.lineTo(17,9);
 ctx.lineTo(14,22);ctx.quadraticCurveTo(12,26,6,26);ctx.lineTo(2,26);ctx.quadraticCurveTo(-3,26,-3,20);ctx.lineTo(-3,12);ctx.lineTo(-6,12);ctx.lineTo(-7,20);ctx.quadraticCurveTo(-8,26,-14,26);ctx.lineTo(-18,26);ctx.quadraticCurveTo(-23,25,-22,18);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle=shade(col,.78);ctx.beginPath();ctx.ellipse(1,-11,18,11,-.04,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#193448";ctx.strokeStyle="#0c2637";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(5,-12,19,12,-.08,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle="#83c9df";ctx.beginPath();ctx.ellipse(5,-13,15,8.5,-.08,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#e5fbff";ctx.beginPath();ctx.ellipse(11,-18,7,3.3,.25,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=mine?"#55e1dc":"#e8edf4";ctx.font="10px monospace";ctx.textAlign="center";ctx.fillText(name.slice(0,12),0,40);ctx.restore()
}
function shade(hex,f){const n=parseInt(hex.slice(1),16);const r=Math.max(0,Math.min(255,Math.round((n>>16)*f))),g=Math.max(0,Math.min(255,Math.round(((n>>8)&255)*f))),b=Math.max(0,Math.min(255,Math.round((n&255)*f)));return `rgb(${r},${g},${b})`}
function mePlayer(){return players.find(p=>p.id===socket.id)}
function nearest(){const p=mePlayer();if(!p)return null;return players.filter(q=>q.id!==p.id&&q.alive&&Math.hypot(q.x-p.x,q.y-p.y)<58).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]}
function move(){const p=mePlayer();if(!p||!p.alive||phase!=="game")return;let dx=0,dy=0;if(keys.w||keys.ArrowUp)dy-=1;if(keys.s||keys.ArrowDown)dy+=1;if(keys.a||keys.ArrowLeft)dx-=1;if(keys.d||keys.ArrowRight)dx+=1;if(!dx&&!dy)return;const l=Math.hypot(dx,dy);p.x=Math.max(30,Math.min(970,p.x+dx/l*4));p.y=Math.max(30,Math.min(670,p.y+dy/l*4));const now=Date.now();if(now-lastSent>40){socket.emit("move",{x:p.x,y:p.y});lastSent=now}draw()}
window.addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();if(e.key.toLowerCase()==="e")openTask();if(e.key.toLowerCase()==="r")report();});
window.addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
setInterval(move,30);
function openTask(){if(role==="impostor")return toast("Impostors cannot complete crew tasks.");const t=tasks[taskCount%tasks.length];$("taskTitle").textContent=t[0];$("taskDesc").textContent=t[1];$("taskPuzzle").innerHTML='<div class="task-puzzle"><button>◈</button><button>⌁</button><button>✦</button></div>'; $("taskModal").classList.remove("hidden")}
$("taskBtn").onclick=openTask;$("closeTask").onclick=()=>$("taskModal").classList.add("hidden");
$("finishTask").onclick=()=>{socket.emit("completeTask");$("taskModal").classList.add("hidden")};
function report(){socket.emit("report")}$("reportBtn").onclick=report;$("meetingBtn").onclick=()=>socket.emit("emergency");
$("killBtn").onclick=()=>{const p=nearest();if(!p)return toast("Get closer to a crewmate.");socket.emit("kill",p.id)};
function buildVotes(){const alive=players.filter(p=>p.alive);$("voteList").innerHTML=alive.map(p=>`<button class="vote" data-id="${p.id}">${esc(p.name)} <span>VOTE →</span></button>`).join("");$("voteList").querySelectorAll("button").forEach(b=>b.onclick=()=>{socket.emit("vote",b.dataset.id);$("meetingInfo").textContent="Vote submitted. Waiting for the others…";$("voteList").innerHTML=""})}
$("skipVote").onclick=()=>{socket.emit("vote","skip");$("meetingInfo").textContent="Vote skipped. Waiting for the others…";$("voteList").innerHTML=""};
