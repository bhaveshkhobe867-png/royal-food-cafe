import {db} from "./firebase-config.js";
import {collection,onSnapshot,addDoc,doc,serverTimestamp,query,orderBy} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const TAX=0.05, cur=n=>"₹"+Number(n).toFixed(2);
const STEPS=["pending","accepted","preparing","ready","served"];
const GAL=["photo-1517248135467-4c7edcad34c4","photo-1414235077428-338989a2e8c0","photo-1565299624946-b28f40a0ae38","photo-1568901346375-23c9450c58cd","photo-1555939594-58d7cb561ad1","photo-1621996346565-e3dbc646d9a9","photo-1544025162-d76694265947","photo-1578985545062-69928b1d9587","photo-1567620905732-2d1ec7ab7445"];
let menu=[],cat="All",cart={},unsub=null;

// Table number from QR (?table=5)
const tq=new URLSearchParams(location.search).get("table");
if(tq&&+tq>0)localStorage.rf_table=String(parseInt(tq));
const table=localStorage.rf_table||"";
if(table){$("#tb").hidden=false;$("#tb").textContent="Table "+table;$("#tn").value=table;if(tq)$("#tn").readOnly=true}
$("#yr").textContent=new Date().getFullYear();
$("#gal").innerHTML=GAL.map(g=>`<img loading="lazy" alt="Royal Food Cafe" src="https://images.unsplash.com/${g}?auto=format&fit=crop&w=800&q=80">`).join("");

// Router
function route(){const h=(location.hash||"#home").slice(1);const ok=document.getElementById(h)?.classList.contains("page")?h:"home";
 document.querySelectorAll(".page").forEach(s=>s.hidden=s.id!==ok);
 document.querySelectorAll("#links a").forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#"+ok));
 $("#links").classList.remove("open");scrollTo(0,0)}
addEventListener("hashchange",route);route();
$("#bg").onclick=()=>$("#links").classList.toggle("open");
const toast=t=>{const e=document.createElement("div");e.className="toast";e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),2200)};

// Live menu
onSnapshot(query(collection(db,"menu"),orderBy("name")),s=>{
 menu=s.docs.map(d=>({id:d.id,...d.data()})).filter(m=>m.available!==false);
 Object.keys(cart).forEach(id=>{if(!menu.some(m=>m.id===id))delete cart[id]});
 render()},e=>{$("#grid").innerHTML=$("#feat").innerHTML=`<p class="empty">Menu unavailable. Check firebase-config.js and your Firestore rules.</p>`;console.error(e)});

const card=m=>{const q=cart[m.id]||0;return `<div class="card"><img loading="lazy" src="${esc(m.image||"")}" alt="${esc(m.name)}" onerror="this.style.visibility='hidden'"><div class="b"><h3>${esc(m.name)}</h3><p>${esc(m.description||"")}</p><div class="r"><span class="price">${cur(m.price)}</span>${q?`<span class="qty"><button data-a="dec" data-id="${m.id}" aria-label="Remove one">−</button><b>${q}</b><button data-a="inc" data-id="${m.id}" aria-label="Add one">+</button></span>`:`<button class="btn sm" data-a="inc" data-id="${m.id}">Add to cart</button>`}</div></div></div>`};
function render(){
 const cats=["All",...new Set(menu.map(m=>m.category||"Other"))];if(!cats.includes(cat))cat="All";
 $("#chips").innerHTML=cats.map(c=>`<button class="chip ${c===cat?"on":""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
 const list=menu.filter(m=>cat==="All"||(m.category||"Other")===cat);
 const empty=`<p class="empty">No dishes yet. The cafe owner can add items in the admin panel.</p>`;
 $("#grid").innerHTML=list.map(card).join("")||empty;
 $("#feat").innerHTML=menu.slice(0,3).map(card).join("")||empty;
 renderCart()}
const items=()=>Object.entries(cart).map(([id,qty])=>{const m=menu.find(x=>x.id===id);return m&&{id,name:m.name,price:+m.price,qty}}).filter(Boolean);
const totals=its=>{const sub=its.reduce((a,i)=>a+i.price*i.qty,0),tax=+(sub*TAX).toFixed(2);return{sub,tax,total:+(sub+tax).toFixed(2)}};
function renderCart(){
 const its=items(),t=totals(its);$("#cc").textContent=its.reduce((a,i)=>a+i.qty,0);
 $("#lines").innerHTML=its.map(i=>`<div class="line"><div><b>${esc(i.name)}</b><br><small class="gold">${cur(i.price)}</small></div><span class="qty"><button data-a="dec" data-id="${i.id}">−</button><b>${i.qty}</b><button data-a="inc" data-id="${i.id}">+</button></span><b>${cur(i.price*i.qty)}</b></div>`).join("")||`<p class="empty">Your cart is empty.</p>`;
 $("#sum").innerHTML=its.length?`<div class="tot"><span>Subtotal</span><span>${cur(t.sub)}</span></div><div class="tot"><span>GST (5%)</span><span>${cur(t.tax)}</span></div><div class="tot f"><span>Total</span><span>${cur(t.total)}</span></div><br>`:""}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-a],[data-cat],[data-close]");if(!b)return;
 if(b.dataset.cat){cat=b.dataset.cat;render();return}
 if(b.hasAttribute("data-close")){$("#drawer").hidden=true;return}
 const id=b.dataset.id;cart[id]=(cart[id]||0)+(b.dataset.a==="inc"?1:-1);if(cart[id]<=0)delete cart[id];render()});
$("#cartBtn").onclick=()=>$("#drawer").hidden=false;
$("#drawer").onclick=e=>{if(e.target.id==="drawer")e.target.hidden=true};

// Place order
$("#place").onclick=async()=>{
 const its=items(),name=$("#cn").value.trim(),tn=parseInt($("#tn").value);
 if(!its.length)return toast("Add at least one dish");
 if(!name)return toast("Enter your name");
 if(!(tn>0))return toast("Enter a valid table number");
 const btn=$("#place");btn.disabled=true;btn.textContent="Placing…";
 try{const t=totals(its);
  const ref=await addDoc(collection(db,"orders"),{customer:name,table:tn,note:$("#nt").value.trim(),items:its,subtotal:t.sub,tax:t.tax,total:t.total,status:"pending",createdAt:serverTimestamp()});
  cart={};render();$("#drawer").hidden=true;$("#nt").value="";localStorage.rf_order=ref.id;track(ref.id)}
 catch(err){console.error(err);toast("Could not place order. Try again.")}
 btn.disabled=false;btn.textContent="Place order"};

// Live bill + status
function track(id){unsub&&unsub();$("#billw").hidden=false;
 unsub=onSnapshot(doc(db,"orders",id),s=>{if(!s.exists())return;const o=s.data();
  const rej=o.status==="rejected",at=STEPS.indexOf(o.status);
  $("#bill").innerHTML=`<h3>Bill <button class="x no-print" data-x>×</button></h3>
  <p>Royal Food Cafe<br>Order #${id.slice(-6).toUpperCase()} · Table ${o.table}<br>${esc(o.customer)} · ${o.createdAt?o.createdAt.toDate().toLocaleString():""}</p>
  ${rej?`<p class="gold"><b>Sorry, the kitchen could not accept this order. Please ask the staff.</b></p>`:`<div class="steps no-print">${STEPS.map((x,i)=>`<span class="${i<=at?"d":""}">${x}</span>`).join("")}</div>`}
  ${o.items.map(i=>`<div class="line"><span>${i.qty} × ${esc(i.name)}</span><span>${cur(i.price*i.qty)}</span></div>`).join("")}
  <div class="tot"><span>Subtotal</span><span>${cur(o.subtotal)}</span></div><div class="tot"><span>GST (5%)</span><span>${cur(o.tax)}</span></div><div class="tot f"><span>Total</span><span>${cur(o.total)}</span></div><br>
  <button class="btn no-print" onclick="print()">Print bill</button>`;
  $("#bill [data-x]")?.addEventListener("click",()=>$("#billw").hidden=true)})}
$("#billw").onclick=e=>{if(e.target.id==="billw")e.target.hidden=true};
if(localStorage.rf_order){track(localStorage.rf_order);$("#billw").hidden=true;
 $("#links").insertAdjacentHTML("beforeend",`<li><a href="#" id="mo">My order</a></li>`);
 $("#mo").onclick=e=>{e.preventDefault();track(localStorage.rf_order)}}
