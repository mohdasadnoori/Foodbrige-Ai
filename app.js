/* FOODBRIDGE AI | Developed by Mohammad Asad Noori */
(() => {
  "use strict";

  const $ = (s, root = document) => root.querySelector(s);
  const config = window.FOODBRIDGE_CONFIG || {};
  let db = null;
  let listings = [];

  const foodForm = $("#foodForm");
  const ngoForm = $("#ngoForm");
  const listingsBox = $("#listings");
  const ngoDialog = $("#ngoDialog");
  const requestDialog = $("#requestDialog");
  const requestContent = $("#requestContent");

  function toast(message) {
    const el = $("#toast");
    if (!el) { alert(message); return; }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 4500);
  }

  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, c =>
      ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]
    );
  }

  function value(form, name) {
    return String(form.elements.namedItem(name)?.value || "").trim();
  }

  function iso(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  function openDialog(d) {
    if (!d) return;
    if (typeof d.showModal === "function") {
      if (!d.open) d.showModal();
    } else {
      d.hidden = false;
      d.classList.add("open");
    }
  }

  function closeDialog(d) {
    if (!d) return;
    if (typeof d.close === "function" && d.open) d.close();
    else { d.hidden = true; d.classList.remove("open"); }
  }

  // Register UI handlers even if the Supabase connection fails.
  function bindUI() {
    $("#menuToggle")?.addEventListener("click", () => $("#nav")?.classList.toggle("open"));
    $("#nav")?.querySelectorAll("a").forEach(a =>
      a.addEventListener("click", () => $("#nav")?.classList.remove("open"))
    );

    $("#openNgo")?.addEventListener("click", () => openDialog(ngoDialog));
    [ngoDialog, requestDialog].forEach(d => d?.addEventListener("click", e => {
      if (e.target === d) closeDialog(d);
    }));

    foodForm?.addEventListener("submit", submitFood);
    ngoForm?.addEventListener("submit", submitNGO);

    $("#search")?.addEventListener("input", renderListings);
    $("#category")?.addEventListener("change", renderListings);
    $("#status")?.addEventListener("change", renderListings);

    $("#year") && ($("#year").textContent = new Date().getFullYear());
  }

  function connectSupabase() {
    const url = config.supabaseUrl;
    const key = config.supabaseAnonKey;

    if (!url || !key) throw new Error("Supabase URL/key missing in config.js.");
    if (!window.supabase?.createClient) throw new Error("Supabase JS library did not load.");

    db = window.supabase.createClient(url, key);
  }

  async function submitFood(e) {
    e.preventDefault();
    if (!db) return toast("Database connection is not ready. Please refresh and try again.");

    const form = foodForm;
    const btn = form.querySelector('[type="submit"]');
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = "Submitting...";

    const quantity = Number(value(form, "quantity"));
    const row = {
      donor_name: value(form, "donor"),
      event_name: null,
      food_title: value(form, "category") + " surplus food",
      food_category: value(form, "category"),
      description: value(form, "notes") || null,
      quantity,
      quantity_unit: value(form, "quantityUnit") || "meals",
      area: value(form, "area"),
      city: value(form, "city"),
      state: value(form, "state"),
      pickup_start_at: null,
      pickup_end_at: iso(value(form, "until")),
      donor_phone: value(form, "phone"),
      food_prepared_at: iso(value(form, "preparedAt")),
      listing_status: "pending"
    };

    try {
      if (!row.donor_name || !row.food_category || !row.area || !row.city ||
          !row.state || !row.donor_phone || !Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Please complete all required food details.");
      }
      const { error } = await db.from("food_listings").insert(row);
      if (error) throw error;
      form.reset();
      toast("Food listing submitted. It will appear after admin approval.");
    } catch (err) {
      console.error("Food submission:", err);
      toast("Food listing failed: " + (err.message || "Unknown error"));
    } finally {
      btn.disabled = false; btn.textContent = old;
    }
  }

  async function submitNGO(e) {
    e.preventDefault();
    if (!db) return toast("Database connection is not ready. Please refresh and try again.");

    const form = ngoForm;
    const btn = form.querySelector('[type="submit"]');
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = "Submitting...";

    const row = {
      ngo_name: value(form, "name"),
      contact_person: value(form, "person"),
      phone: value(form, "phone"),
      email: value(form, "email"),
      address: value(form, "area"),
      city: value(form, "city"),
      state: value(form, "state"),
      description: value(form, "work") || null,
      verification_status: "pending"
    };

    try {
      if (!row.ngo_name || !row.contact_person || !row.phone || !row.email ||
          !row.address || !row.city || !row.state) {
        throw new Error("Please complete all required NGO details.");
      }
      const { error } = await db.from("ngos").insert(row);
      if (error) throw error;
      form.reset();
      closeDialog(ngoDialog);
      toast("NGO registration submitted successfully. Verification is pending.");
    } catch (err) {
      console.error("NGO registration:", err);
      toast("NGO registration failed: " + (err.message || "Unknown error"));
    } finally {
      btn.disabled = false; btn.textContent = old;
    }
  }

  async function loadListings() {
    if (!db || !listingsBox) return;
    listingsBox.innerHTML = '<div class="empty"><h3>Loading food listings...</h3><p>Please wait.</p></div>';

    try {
      const { data, error } = await db.from("public_food_listings")
        .select("*").order("created_at", { ascending: false });
      if (error) throw error;
      listings = data || [];
      renderListings();
    } catch (err) {
      console.error("Food board load:", err);
      listingsBox.innerHTML =
        '<div class="empty"><h3>Food board temporarily unavailable</h3><p>' +
        esc(err.message || "Could not load listings.") + '</p></div>';
    }
  }

  function renderListings() {
    if (!listingsBox) return;
    const q = ($("#search")?.value || "").toLowerCase();
    const cat = $("#category")?.value || "all";
    const status = ($("#status")?.value || "all").toLowerCase();

    const rows = listings.filter(x => {
      const hay = [x.food_title, x.food_category, x.description, x.area, x.city, x.state, x.donor_name].join(" ").toLowerCase();
      return hay.includes(q) &&
        (cat === "all" || x.food_category === cat) &&
        (status === "all" || status === "available" || status === "limited");
    });

    if (!rows.length) {
      listingsBox.innerHTML = '<div class="empty"><h3>No approved food listings yet</h3><p>Approved donations will appear here.</p></div>';
      return;
    }

    listingsBox.innerHTML = rows.map(x => `
      <article class="card">
        <div class="cardtop">🍱<span class="tag">${esc(x.food_category)}</span><span class="avail">Available</span></div>
        <div class="cardbody">
          <h3>${esc(x.food_title)}</h3>
          <p class="meta">${esc(x.description || "Surplus food available for collection.")}</p>
          <div class="meta">
            Quantity: ${esc(x.quantity)} ${esc(x.quantity_unit)}<br>
            Location: ${esc(x.area)}, ${esc(x.city)}, ${esc(x.state)}<br>
            ${x.pickup_end_at ? "Pickup until: " + esc(new Date(x.pickup_end_at).toLocaleString()) : ""}
          </div>
          <button type="button" class="btn request-food" data-id="${esc(x.id)}">Request Food</button>
        </div>
      </article>`).join("");

    listingsBox.querySelectorAll(".request-food").forEach(btn =>
      btn.addEventListener("click", () => {
        const item = listings.find(x => x.id === btn.dataset.id);
        if (item) showRequestForm(item);
      })
    );
  }

  function showRequestForm(item) {
    requestContent.innerHTML = `
      <h3>Request Food</h3>
      <p><b>${esc(item.food_title)}</b> — ${esc(item.quantity)} ${esc(item.quantity_unit)} available</p>
      <form id="donationRequestForm" class="grid">
        <label class="wide">Your name<input name="requesterName" required maxlength="100"></label>
        <label class="wide">NGO / organisation<input name="organisation" required maxlength="150"></label>
        <label class="wide">Email<input name="email" type="email"></label>
        <label class="wide">Phone<input name="phone" type="tel"></label>
        <label class="wide">Required quantity (${esc(item.quantity_unit)})<input name="quantity" type="number" min="0.01" max="${esc(item.quantity)}" step="0.01" required></label>
        <label class="wide">Message<textarea name="message" rows="3"></textarea></label>
        <p class="wide meta">Your request will be reviewed. Submission does not confirm collection.</p>
        <button class="btn wide" type="submit">Submit Request</button>
      </form>`;
    openDialog(requestDialog);

    $("#donationRequestForm")?.addEventListener("submit", async e => {
      e.preventDefault();
      if (!db) return toast("Database connection is not ready.");
      const f = e.currentTarget;
      const b = f.querySelector('[type="submit"]');
      const old = b.textContent;
      const email = value(f, "email"), phone = value(f, "phone");
      const qty = Number(value(f, "quantity"));
      if (!email && !phone) return toast("Enter an email address or phone number.");
      if (!Number.isFinite(qty) || qty <= 0 || qty > Number(item.quantity))
        return toast("Enter a valid quantity.");
      b.disabled = true; b.textContent = "Submitting...";
      try {
        const { error } = await db.rpc("submit_donation_request", {
          p_food_listing_id: item.id,
          p_requester_name: value(f, "requesterName"),
          p_requester_organisation: value(f, "organisation"),
          p_requester_email: email || null,
          p_requester_phone: phone || null,
          p_requested_quantity: qty,
          p_message: value(f, "message") || null
        });
        if (error) throw error;
        closeDialog(requestDialog);
        toast("Donation request submitted. It is pending review.");
      } catch (err) {
        console.error("Donation request:", err);
        toast("Request failed: " + (err.message || "Unknown error"));
      } finally {
        b.disabled = false; b.textContent = old;
      }
    });
  }

  function start() {
    bindUI();
    try {
      connectSupabase();
      loadListings();
    } catch (err) {
      console.error("FoodBridge initialization:", err);
      if (listingsBox) listingsBox.innerHTML =
        '<div class="empty"><h3>Connection problem</h3><p>' + esc(err.message) + '</p></div>';
      toast(err.message);
    }
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start);
  else start();
})();
