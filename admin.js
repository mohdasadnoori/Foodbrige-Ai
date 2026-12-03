/* FOODBRIDGE AI ADMIN | Developed by Mohammad Asad Noori */
(() => {
"use strict";
const $=s=>document.querySelector(s), cfg=window.FOODBRIDGE_CONFIG||{};
let db=null, currentAdmin=null, cache={food:[],ngos:[],requests:[]};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=(s)=>{const el=$("#toast");el.textContent=s;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3500)};
const date=v=>v?new Date(v).toLocaleString():"—";
function status(s){return `<span class="status">${esc(s)}</span>`}
function actions(table,id,statuses){return `<div class="actions">${statuses.map(x=>`<button class="action ${x.cls}" data-table="${table}" data-id="${esc(id)}" data-status="${x.value}">${x.label}</button>`).join("")}</div>`}
function renderFood(){const f=$("#foodFilter").value, rows=cache.food.filter(x=>f==="all"||x.listing_status===f);$("#foodRows").innerHTML=rows.length?rows.map(x=>`<article class="record"><div><h3>${esc(x.food_title)} ${status(x.listing_status)}</h3><p>${esc(x.quantity)} ${esc(x.quantity_unit)} · ${esc(x.area)}, ${esc(x.city)}, ${esc(x.state)}</p><p>Donor: ${esc(x.donor_name)} · Phone: ${esc(x.donor_phone)}</p><p>Pickup: ${date(x.pickup_start_at)} – ${date(x.pickup_end_at)}</p></div><div class="actions">${x.listing_status!=="approved"?`<button class="action approve" data-table="food_listings" data-id="${x.id}" data-status="approved">Approve</button>`:""}${x.listing_status!=="rejected"?`<button class="action reject" data-table="food_listings" data-id="${x.id}" data-status="rejected">Reject</button>`:""}</div></article>`).join(""):'<div class="empty">No food listings in this status.</div>'}
function renderNgos(){const f=$("#ngoFilter").value,rows=cache.ngos.filter(x=>f==="all"||x.verification_status===f);$("#ngoRows").innerHTML=rows.length?rows.map(x=>`<article class="record"><div><h3>${esc(x.ngo_name)} ${status(x.verification_status)}</h3><p>${esc(x.contact_person)} · ${esc(x.email)} · ${esc(x.phone)}</p><p>${esc(x.address)}, ${esc(x.city)}, ${esc(x.state)}</p><p>${esc(x.description||"")}</p></div><div class="actions">${x.verification_status!=="verified"?`<button class="action approve" data-table="ngos" data-id="${x.id}" data-status="verified">Verify</button>`:""}${x.verification_status!=="rejected"?`<button class="action reject" data-table="ngos" data-id="${x.id}" data-status="rejected">Reject</button>`:""}</div></article>`).join(""):'<div class="empty">No NGOs in this status.</div>'}
function renderRequests(){
  const f=$("#requestFilter").value;
  const rows=cache.requests.filter(
    x=>f==="all"||x.request_status===f
  );

  $("#requestRows").innerHTML=rows.length
    ? rows.map(x=>`
      <article class="record">
        <div>
          <h3>Request ${esc(x.id).slice(0,8)} ${status(x.request_status)}</h3>

          <p>Food listing: ${esc(x.food_listing_id)}</p>
          <p>Quantity: ${esc(x.requested_quantity)}</p>

          <p>Name: ${esc(x.requester_name||"Not provided")}</p>
          <p>Organisation: ${esc(x.requester_organisation||"Not provided")}</p>
          <p>Email: ${esc(x.requester_email||"Not provided")}</p>

          <p><strong>Contact Number: ${esc(x.requester_phone||"Not provided")}</strong></p>

          <p>Message: ${esc(x.message||"No message")}</p>
          <p>${date(x.created_at)}</p>
        </div>

        <div class="actions">
          ${x.request_status!=="accepted"
            ? `<button class="action approve" data-table="donation_requests" data-id="${x.id}" data-status="accepted">Accept</button>`:""}

          ${x.request_status!=="rejected"
            ? `<button class="action reject" data-table="donation_requests" data-id="${x.id}" data-status="rejected">Reject</button>`:""}

          ${x.request_status!=="completed"
            ? `<button class="action neutral" data-table="donation_requests" data-id="${x.id}" data-status="completed">Complete</button>`:""}
        </div>
      </article>
    `).join("")
    : '<div class="empty">No donation requests in this status.</div>';
}
async function load(){const [a,b,c]=await Promise.all([db.from("food_listings").select("*").order("created_at",{ascending:false}),db.from("ngos").select("*").order("created_at",{ascending:false}),db.from("donation_requests").select("*").order("created_at",{ascending:false})]);for(const r of [a,b,c])if(r.error)throw r.error;cache={food:a.data||[],ngos:b.data||[],requests:c.data||[]};$("#ngoCount").textContent=cache.ngos.length;$("#foodCount").textContent=cache.food.length;$("#pendingCount").textContent=cache.food.filter(x=>x.listing_status==="pending").length+cache.ngos.filter(x=>x.verification_status==="pending").length;$("#requestCount").textContent=cache.requests.length;renderFood();renderNgos();renderRequests()}
async function update(table,id,statusValue){const col=table==="food_listings"?"listing_status":table==="ngos"?"verification_status":"request_status";const {error}=await db.from(table).update({[col]:statusValue}).eq("id",id);if(error)throw error;msg("Status updated successfully.");await load()}
async function showDashboard(session){const {data,error}=await db.from("admin_users").select("full_name,role").eq("user_id",session.user.id).maybeSingle();if(error)throw error;if(!data)throw new Error("This account is not authorized as a FoodBridge admin.");currentAdmin=data;$("#adminIdentity").textContent=`${data.full_name} · ${data.role}`;$("#loginPanel").hidden=true;$("#dashboard").hidden=false;$("#logoutBtn").hidden=false;await load()}
async function init(){if(!cfg.supabaseUrl||!cfg.supabaseAnonKey||!window.supabase?.createClient){$("#loginMessage").textContent="Supabase configuration or library is missing.";return}db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector("button");b.disabled=true;b.textContent="Signing in…";$("#loginMessage").textContent="";try{const {data,error}=await db.auth.signInWithPassword({email:f.email.value.trim(),password:f.password.value});if(error)throw error;await showDashboard(data.session)}catch(err){$("#loginMessage").textContent=err.message;await db.auth.signOut()}finally{b.disabled=false;b.textContent="Sign in"}});$("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload()});$("#refreshBtn").addEventListener("click",()=>load().catch(e=>msg(e.message)));["food","ngos","requests"].forEach(k=>$("#"+(k==="food"?"food":k==="ngos"?"ngo":"request")+"Filter").addEventListener("change",{"food":renderFood,"ngos":renderNgos,"requests":renderRequests}[k]));document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));["food","ngos","requests"].forEach(k=>$("#panel-"+k).hidden=k!==btn.dataset.tab)}));document.body.addEventListener("click",async e=>{const b=e.target.closest("[data-table]");if(!b)return;if(!confirm(`Change status to ${b.dataset.status}?`))return;b.disabled=true;try{await update(b.dataset.table,b.dataset.id,b.dataset.status)}catch(err){msg(err.message)}finally{b.disabled=false}});const {data:{session}}=await db.auth.getSession();if(session){try{await showDashboard(session)}catch(e){$("#loginMessage").textContent=e.message;await db.auth.signOut()}}}
document.addEventListener("DOMContentLoaded",init);
})();
