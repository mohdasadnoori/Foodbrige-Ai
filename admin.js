/* FOODBRIDGE ADMIN | Developed by Mohammad Asad Noori */
(() => {
"use strict";
const $=s=>document.querySelector(s), cfg=window.FOODBRIDGE_CONFIG||{};
let db=null, currentAdmin=null, accessToken=null, cache={food:[],ngos:[],requests:[],help:[]};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=s=>{const el=$("#toast");el.textContent=s;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3500)};
const date=v=>v?new Date(v).toLocaleString():"—";
function status(s){return `<span class="status">${esc(s)}</span>`}
function renderFood(){const f=$("#foodFilter").value,rows=cache.food.filter(x=>f==="all"||x.listing_status===f);$("#foodRows").innerHTML=rows.length?rows.map(x=>`<article class="record"><div><h3>${esc(x.food_title)} ${status(x.listing_status)}</h3><p>${esc(x.quantity)} ${esc(x.quantity_unit)} · ${esc(x.area)}, ${esc(x.city)}, ${esc(x.state)}</p><p>Donor: ${esc(x.donor_name)} · Phone: ${esc(x.donor_phone)}</p><p>Pickup: ${date(x.pickup_start_at)} – ${date(x.pickup_end_at)}</p></div><div class="actions">${x.listing_status!=="approved"?`<button class="action approve" data-table="food_listings" data-id="${esc(x.id)}" data-status="approved">Approve</button>`:""}${x.listing_status!=="rejected"?`<button class="action reject" data-table="food_listings" data-id="${esc(x.id)}" data-status="rejected">Reject</button>`:""}</div></article>`).join(""):'<div class="empty">No food listings in this status.</div>'}
function renderNgos(){const f=$("#ngoFilter").value,rows=cache.ngos.filter(x=>f==="all"||x.verification_status===f);$("#ngoRows").innerHTML=rows.length?rows.map(x=>`<article class="record"><div><h3>${esc(x.ngo_name)} ${status(x.verification_status)}</h3><p>${esc(x.contact_person)} · ${esc(x.email)} · ${esc(x.phone)}</p><p>${esc(x.address)}, ${esc(x.city)}, ${esc(x.state)}</p><p>${esc(x.description||"")}</p></div><div class="actions">${x.verification_status!=="verified"?`<button class="action approve" data-table="ngos" data-id="${esc(x.id)}" data-status="verified">Verify</button>`:""}${x.verification_status!=="rejected"?`<button class="action reject" data-table="ngos" data-id="${esc(x.id)}" data-status="rejected">Reject</button>`:""}</div></article>`).join(""):'<div class="empty">No NGOs in this status.</div>'}
function renderRequests(){const f=$("#requestFilter").value,rows=cache.requests.filter(x=>f==="all"||x.request_status===f);$("#requestRows").innerHTML=rows.length?rows.map(x=>`<article class="record"><div><h3>Request ${esc(x.id).slice(0,8)} ${status(x.request_status)}</h3><p>Food listing: ${esc(x.food_listing_id)}</p><p>Quantity: ${esc(x.requested_quantity)}</p><p>Name: ${esc(x.requester_name||"Not provided")}</p><p>Organisation: ${esc(x.requester_organisation||"Not provided")}</p><p>Email: ${esc(x.requester_email||"Not provided")}</p><p><strong>Contact Number: ${esc(x.requester_phone||"Not provided")}</strong></p><p>Message: ${esc(x.message||"No message")}</p><p>${date(x.created_at)}</p></div><div class="actions">${x.request_status!=="accepted"?`<button class="action approve" data-table="donation_requests" data-id="${esc(x.id)}" data-status="accepted">Accept</button>`:""}${x.request_status!=="rejected"?`<button class="action reject" data-table="donation_requests" data-id="${esc(x.id)}" data-status="rejected">Reject</button>`:""}${x.request_status!=="completed"?`<button class="action neutral" data-table="donation_requests" data-id="${esc(x.id)}" data-status="completed">Complete</button>`:""}</div></article>`).join(""):'<div class="empty">No donation requests in this status.</div>'}

function renderHelpRequests(){
 const f=$("#helpFilter").value,rows=cache.help.filter(x=>f==="all"||x.request_status===f),verified=cache.ngos.filter(n=>n.verification_status==="verified");
 $("#helpRows").innerHTML=rows.length?rows.map(x=>{
  const assigned=cache.ngos.find(n=>n.id===x.accepted_ngo_id);
  const options=verified.map(n=>`<option value="${esc(n.id)}" ${n.id===x.accepted_ngo_id?"selected":""}>${esc(n.ngo_name)} · ${esc(n.city)}</option>`).join("");
  return `<article class="record help-record"><div class="help-details"><h3>${esc(x.help_category)} ${status(x.request_status)}</h3><p><strong>Requester:</strong> ${esc(x.requester_name)}</p><p><strong>Mobile:</strong> ${esc(x.requester_phone)} · <strong>Email:</strong> ${esc(x.requester_email||"Not provided")}</p><p><strong>Location:</strong> ${esc(x.area)}, ${esc(x.city)}</p><p><strong>People:</strong> ${esc(x.people_count)}</p><p><strong>Details:</strong> ${esc(x.details)}</p><p><strong>Submitted:</strong> ${date(x.created_at)}</p><p><strong>Assigned NGO:</strong> ${esc(assigned?.ngo_name||"Not assigned")}</p></div><div class="help-actions">${["pending","reopened"].includes(x.request_status)?`<label class="assign-label">Assign verified NGO<select data-help-assign="${esc(x.id)}"><option value="">Select an NGO</option>${options}</select></label><button class="action approve" data-help-assign-save="${esc(x.id)}">Assign &amp; Approve</button><button class="action reject" data-table="help_requests" data-id="${esc(x.id)}" data-status="rejected">Reject</button>`:""}${x.request_status==="accepted"?`<button class="action neutral" data-table="help_requests" data-id="${esc(x.id)}" data-status="completed">Mark Completed</button>`:""}${["rejected","completed"].includes(x.request_status)?`<button class="action neutral" data-table="help_requests" data-id="${esc(x.id)}" data-status="reopened">Reopen</button>`:""}</div></article>`
 }).join(""):'<div class="empty">No help requests in this status.</div>';
}
async function load(){
 const [a,b,c,d]=await Promise.all([
  db.from("food_listings").select("*").order("created_at",{ascending:false}),
  db.from("ngos").select("*").order("created_at",{ascending:false}),
  db.from("donation_requests").select("*").order("created_at",{ascending:false}),
  db.from("help_requests").select("*").order("created_at",{ascending:false})
 ]);
 for(const r of [a,b,c,d])if(r.error)throw r.error;
 cache={food:a.data||[],ngos:b.data||[],requests:c.data||[],help:d.data||[]};
 $("#ngoCount").textContent=cache.ngos.length;$("#foodCount").textContent=cache.food.length;
 $("#pendingCount").textContent=cache.food.filter(x=>x.listing_status==="pending").length+cache.ngos.filter(x=>x.verification_status==="pending").length+cache.help.filter(x=>["pending","reopened"].includes(x.request_status)).length;
 $("#requestCount").textContent=cache.requests.length;$("#helpCount").textContent=cache.help.length;
 renderFood();renderNgos();renderRequests();renderHelpRequests();
}
async function update(table,id,value){
 const col=table==="food_listings"?"listing_status":table==="ngos"?"verification_status":"request_status";
 const patch={[col]:value};if(table==="help_requests"&&["rejected","reopened"].includes(value))patch.accepted_ngo_id=null;
 const {error}=await db.from(table).update(patch).eq("id",id);if(error)throw error;msg("Status updated successfully.");await load();
}
async function assignHelpRequest(id){
 const select=document.querySelector(`[data-help-assign="${CSS.escape(id)}"]`),ngoId=select?.value;
 if(!ngoId)throw new Error("Please select a verified NGO first.");
 const ngo=cache.ngos.find(n=>n.id===ngoId&&n.verification_status==="verified");if(!ngo)throw new Error("Only verified NGOs can be assigned.");
 const {error}=await db.from("help_requests").update({accepted_ngo_id:ngoId,request_status:"accepted"}).eq("id",id);
 if(error)throw error;msg("Help request assigned to "+ngo.ngo_name+".");await load();
}
async function teamApi(action,payload={}){const res=await fetch(`${cfg.supabaseUrl}/functions/v1/manage-team`,{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${accessToken}`,"apikey":cfg.supabaseAnonKey},body:JSON.stringify({action,...payload})});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Team service request failed.");return data}
function renderTeam(rows){$("#teamRows").innerHTML=rows.length?rows.map(x=>`<article class="record"><div><h3>${esc(x.full_name||"Team Member")} ${status("Team")}</h3><p>${esc(x.email||"Email unavailable")}</p><p>Account ID: ${esc(x.user_id)}</p></div></article>`).join(""):'<div class="empty">No team members added yet.</div>'}
async function loadTeam(){const r=await teamApi("list");renderTeam(r.members||[])}
async function showDashboard(session){accessToken=session.access_token;const {data,error}=await db.from("admin_users").select("full_name,role").eq("user_id",session.user.id).maybeSingle();if(error)throw error;if(!data)throw new Error("This account is not authorised for FoodBridge.");currentAdmin=data;const isSuper=data.role==="super_admin";$("#adminIdentity").textContent=`${data.full_name||session.user.email} · ${isSuper?"Admin":"Team"}`;$("#teamTab").hidden=!isSuper;$("#loginPanel").hidden=true;$("#dashboard").hidden=false;$("#logoutBtn").hidden=false;await load()}
async function init(){if(!cfg.supabaseUrl||!cfg.supabaseAnonKey||!window.supabase?.createClient){$("#loginMessage").textContent="Supabase configuration or library is missing.";return}db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector("button");b.disabled=true;b.textContent="Signing in…";$("#loginMessage").textContent="";try{const {data,error}=await db.auth.signInWithPassword({email:f.email.value.trim(),password:f.password.value});if(error)throw error;await showDashboard(data.session)}catch(err){$("#loginMessage").textContent=err.message;await db.auth.signOut()}finally{b.disabled=false;b.textContent="Sign in"}});
$("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload()});$("#refreshBtn").addEventListener("click",()=>load().catch(e=>msg(e.message)));
[["foodFilter",renderFood],["ngoFilter",renderNgos],["requestFilter",renderRequests],["helpFilter",renderHelpRequests]].forEach(([id,fn])=>$("#"+id).addEventListener("change",fn));
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{if(btn.dataset.tab==="team"&&currentAdmin?.role!=="super_admin")return;document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));["food","ngos","requests","help","team"].forEach(k=>$("#panel-"+k).hidden=k!==btn.dataset.tab);if(btn.dataset.tab==="team")loadTeam().catch(e=>$("#teamMessage").textContent=e.message)}));
document.body.addEventListener("click",async e=>{const assign=e.target.closest("[data-help-assign-save]");if(assign){assign.disabled=true;try{await assignHelpRequest(assign.dataset.helpAssignSave)}catch(err){msg(err.message)}finally{assign.disabled=false}return}const b=e.target.closest("[data-table]");if(!b)return;if(!confirm(`Change status to ${b.dataset.status}?`))return;b.disabled=true;try{await update(b.dataset.table,b.dataset.id,b.dataset.status)}catch(err){msg(err.message)}finally{b.disabled=false}});
$("#addMemberBtn").addEventListener("click",()=>{$("#memberForm").reset();$("#memberFormMessage").textContent="";$("#memberDialog").showModal()});$("#closeMember").addEventListener("click",()=>$("#memberDialog").close());
$("#memberForm").addEventListener("submit",async e=>{e.preventDefault();if(currentAdmin?.role!=="super_admin")return;const f=e.currentTarget,b=f.querySelector("button[type=submit]");b.disabled=true;b.textContent="Creating…";$("#memberFormMessage").textContent="";try{await teamApi("create",{full_name:f.full_name.value.trim(),email:f.email.value.trim(),password:f.password.value});$("#memberDialog").close();msg("Team account created successfully.");await loadTeam()}catch(err){$("#memberFormMessage").textContent=err.message}finally{b.disabled=false;b.textContent="Create Team Account"}});
const {data:{session}}=await db.auth.getSession();if(session){try{await showDashboard(session)}catch(e){$("#loginMessage").textContent=e.message;await db.auth.signOut()}}}
document.addEventListener("DOMContentLoaded",init);
})();
