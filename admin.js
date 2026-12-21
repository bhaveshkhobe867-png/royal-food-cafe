import {db,auth} from "./firebase-config.js";
import {signInWithEmailAndPassword,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {collection,onSnapshot,addDoc,setDoc,updateDoc,deleteDoc,doc,query,orderBy} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cur=n=>"₹"+Number(n).toFixed(2);
const NEXT={pending:["accepted","Accept"],accepted:["preparing","Start cooking"],preparing:["ready","Mark ready"],ready:["served","Mark served"]};
let unsubs=[],orders=[],menu=[],first=true;

$("#lf").onsubmit=async e=>{e.preventDefault();$("#le").textContent="";
 try{await signInWithEmailAndPassword(auth,$("#em").value,$("#pw").value)}catch{$("#le").textContent="Wrong email or password."}};
$("#out").onclick=()=>signOut(auth);
onAuthStateChanged(auth,u=>{$("#lf").hidden=!!u;$("#app").hidden=!u;unsubs.forEach(f=>f());unsubs=[];if(u)start()});

document.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{
 document.querySelectorAll("[data-t]").forEach(x=>x.classList.toggle("on",x===b));
 document.querySelectorAll(".tp").forEach(p=>p.hidden=p.id!==b.dataset.t)});

function beep(){try{const c=new AudioContext(),o=c.createOscillator();o.frequency.value=880;o.connect(c.destination);o.start();o.stop(c.currentTime+.25)}catch{}}
function start(){first=true;
 unsubs.push(onSnapshot(query(collection(db,"orders"),orderBy("createdAt","desc")),s=>{
  if(!first&&s.docChanges().some(c=>c.type==="added"))beep();first=false;
  orders=s.docs.map(d=>({id:d.id,...d.data()}));renderOrders()},e=>alert("Orders error: "+e.message)));
 unsubs.push(onSnapshot(query(collection(db,"menu"),orderBy("name")),s=>{menu=s.docs.map(d=>({id:d.id,...d.data()}));renderMenu()}));
 $("#qu").value=location.origin+"/"}

const ocard=(o,k)=>{const a=NEXT[o.status];
 return `<div class="ord ${o.status==="pending"?"new":""}"><div style="display:flex;justify-content:space-between"><b>Table ${o.table} · ${esc(o.customer)}</b><span class="st">${o.status}</span></div>
 <small>#${o.id.slice(-6).toUpperCase()} · ${o.createdAt?o.createdAt.toDate().toLocaleTimeString():"…"}</small>
 ${o.items.map(i=>`<div>${i.qty} × ${esc(i.name)}</div>`).join("")}
 ${o.note?`<div class="gold">Note: ${esc(o.note)}</div>`:""}
 ${k?"":`<b class="price">Total ${cur(o.total)}</b>`}
 <div class="acts">${a?`<button class="btn sm" data-s="${a[0]}" data-id="${o.id}">${a[1]}</button>`:""}${o.status==="pending"?`<button class="btn sm red" data-s="rejected" data-id="${o.id}">Reject</button>`:""}</div></div>`};
function renderOrders(){
 const today=new Date().toDateString(),td=orders.filter(o=>o.createdAt&&o.createdAt.toDate().toDateString()===today&&o.status!=="rejected");
 $("#stats").innerHTML=`<div><b>${orders.filter(o=>o.status==="pending").length}</b>New orders</div><div><b>${orders.filter(o=>["accepted","preparing"].includes(o.status)).length}</b>In kitchen</div><div><b>${td.length}</b>Orders today</div><div><b>${cur(td.reduce((a,o)=>a+o.total,0))}</b>Sales today</div>`;
 $("#ol").innerHTML=orders.slice(0,60).map(o=>ocard(o)).join("")||`<p class="empty">No orders yet. New orders appear here live.</p>`;
 const k=orders.filter(o=>["accepted","preparing","ready"].includes(o.status)).reverse();
 $("#kl").innerHTML=k.map(o=>ocard(o,1)).join("")||`<p class="empty">No orders in the kitchen right now.</p>`}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-s]");if(!b)return;b.disabled=true;
 try{await updateDoc(doc(db,"orders",b.dataset.id),{status:b.dataset.s})}catch(x){alert(x.message);b.disabled=false}});

// Menu management
function renderMenu(){$("#mtb").innerHTML=menu.map(m=>`<tr><td><img src="${esc(m.image)}" width="56" height="42" style="object-fit:cover;border-radius:6px" alt=""></td><td>${esc(m.name)}</td><td>${esc(m.category)}</td><td>${cur(m.price)}</td>
 <td><button class="btn sm ghost" data-av="${m.id}">${m.available===false?"Hidden":"Available"}</button></td>
 <td class="acts"><button class="btn sm ghost" data-ed="${m.id}">Edit</button><button class="btn sm red" data-del="${m.id}">Delete</button></td></tr>`).join("")||`<tr><td colspan="6" class="empty">No items. Add one or load the sample menu.</td></tr>`}
const clear=()=>{$("#mf").reset();$("#mid").value="";$("#mt").textContent="Add food item"};
$("#mx").onclick=clear;
$("#mf").onsubmit=async e=>{e.preventDefault();
 const d={name:$("#mn").value.trim(),category:$("#mc").value.trim(),price:parseFloat($("#mp").value),image:$("#mi").value.trim(),description:$("#md").value.trim()};
 try{const id=$("#mid").value;if(id)await updateDoc(doc(db,"menu",id),d);else await addDoc(collection(db,"menu"),{...d,available:true});clear()}catch(x){alert(x.message)}};
$("#mtb").onclick=async e=>{const t=e.target.closest("button");if(!t)return;
 const m=menu.find(x=>x.id===(t.dataset.ed||t.dataset.av||t.dataset.del));
 if(t.dataset.ed){$("#mid").value=m.id;$("#mn").value=m.name;$("#mc").value=m.category;$("#mp").value=m.price;$("#mi").value=m.image;$("#md").value=m.description||"";$("#mt").textContent="Edit food item";scrollTo(0,0)}
 if(t.dataset.av)await updateDoc(doc(db,"menu",m.id),{available:m.available===false});
 if(t.dataset.del&&confirm(`Delete ${m.name}?`))await deleteDoc(doc(db,"menu",m.id))};
const U=(id)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`;
const SAMPLE=[
["Garden Fresh Salad","Starters",189,"photo-1546069901-ba9599a7e63c","Crisp greens, cherry tomatoes, cucumber and a lemon herb dressing."],
["Tandoori Grill Platter","Starters",349,"photo-1555939594-58d7cb561ad1","Chargrilled skewers with mint chutney and onion rings."],
["Signature Beef Burger","Burgers",299,"photo-1568901346375-23c9450c58cd","Juicy patty, melted cheese, fresh lettuce and house sauce on a toasted bun."],
["Margherita Pizza","Pizza & Pasta",329,"photo-1565299624946-b28f40a0ae38","Stone-baked crust, tomato sauce, mozzarella and basil."],
["Creamy Alfredo Pasta","Pizza & Pasta",309,"photo-1621996346565-e3dbc646d9a9","Fettuccine in a rich parmesan cream sauce."],
["Royal Grilled Steak","Mains",599,"photo-1544025162-d76694265947","Tender steak grilled to order with herb butter and sides."],
["Fluffy Pancake Stack","Desserts",229,"photo-1567620905732-2d1ec7ab7445","Warm pancakes with maple syrup and fresh berries."],
["Chocolate Truffle Cake","Desserts",199,"photo-1578985545062-69928b1d9587","Dense chocolate sponge with silky ganache."],
["Glazed Donuts","Desserts",149,"photo-1551024601-bec78aea704b","Soft ring donuts with sweet glaze and toppings."],
["Signature Mocktail","Drinks",169,"photo-1544145945-f90425340c7e","Chilled fruit cooler with fresh mint and ice."]];
$("#seed").onclick=async()=>{if(!confirm("Add 10 sample items?"))return;
 for(const [name,category,price,img,description] of SAMPLE)await addDoc(collection(db,"menu"),{name,category,price,image:U(img),description,available:true})};

// QR codes: one unique URL per table
$("#qg").onclick=()=>{const base=$("#qu").value.trim().replace(/\/?$/,"/"),n=Math.min(200,Math.max(1,parseInt($("#qn").value)||1)),box=$("#qg2");box.innerHTML="";
 for(let i=1;i<=n;i++){const d=document.createElement("div"),q=document.createElement("div");
  d.innerHTML=`<b>Royal Food Cafe</b><br>Table ${i}`;d.append(q);new QRCode(q,{text:`${base}?table=${i}`,width:170,height:170});
  const a=document.createElement("button");a.className="btn sm no-print";a.textContent="Download";
  a.onclick=()=>{const c=q.querySelector("canvas"),l=document.createElement("a");l.download=`table-${i}.png`;l.href=c.toDataURL();l.click()};
  d.append(document.createElement("br"),a);box.append(d)}};
