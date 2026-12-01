
/* ==========================================
   FOODBRIDGE AI
   Developed by Mohammad Asad Noori
   Supabase-connected application
========================================== */

(() => {
  "use strict";

  const config = window.FOODBRIDGE_CONFIG || {};

  const supabaseUrl =
    config.supabaseUrl || config.url || config.SUPABASE_URL;

  const supabaseKey =
    config.supabaseAnonKey || config.anonKey ||
    config.publishableKey || config.SUPABASE_ANON_KEY;

  const clientLibrary = window.supabase;

  const $ = (selector) => document.querySelector(selector);

  const foodForm = $("#foodForm");
  const ngoForm = $("#ngoForm");
  const listingsBox = $("#listings");
  const searchInput = $("#search");
  const categoryFilter = $("#category");
  const statusFilter = $("#status");
  const ngoDialog = $("#ngoDialog");
  const requestDialog = $("#requestDialog");
  const requestContent = $("#requestContent");

  let db = null;
  let allListings = [];

  // ---------- BASIC HELPERS ----------

  function toast(message) {
    const element = $("#toast");

    if (!element) {
      alert(message);
      return;
    }

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => {
      element.classList.remove("show");
    }, 3500);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formValue(form, name) {
    return form.elements.namedItem(name)?.value?.trim() || "";
  }

  function dateToISO(value) {
    if (!value) return null;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  function openModal(dialog) {
    if (!dialog) return;

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.hidden = false;
      dialog.classList.add("open");
    }
  }

  function closeModal(dialog) {
    if (!dialog) return;

    if (typeof dialog.close === "function" && dialog.open) {
      dialog.close();
    } else {
      dialog.hidden = true;
      dialog.classList.remove("open");
    }
  }

  // ---------- INITIALIZATION ----------

  function initialize() {
    if (!clientLibrary || typeof clientLibrary.createClient !== "function") {
      toast("Supabase library could not load. Please refresh the page.");
      return;
    }

    if (!supabaseUrl || !supabaseKey) {
      toast("Supabase configuration missing. Check config.js.");
      return;
    }

    db = clientLibrary.createClient(supabaseUrl, supabaseKey);

    setupNavigation();
    setupForms();
    setupFilters();
    setupDialogs();

    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();

    loadFoodListings();
  }

  // ---------- NAVIGATION ----------

  function setupNavigation() {
    const menuToggle = $("#menuToggle");
    const nav = $("#nav");

    menuToggle?.addEventListener("click", () => {
      nav?.classList.toggle("open");
    });

    nav?.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        nav.classList.remove("open");
      });
    });

    $("#openNgo")?.addEventListener("click", (event) => {
      event.preventDefault();
      openModal(ngoDialog);
    });
  }

  // ---------- DIALOGS ----------

  function setupDialogs() {
    [ngoDialog, requestDialog].forEach((dialog) => {
      if (!dialog) return;

      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) closeModal(dialog);
      });
    });

    document.querySelectorAll("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => {
        closeModal(button.closest("dialog"));
      });
    });
  }

  // ---------- FORM SUBMISSIONS ----------

  function setupForms() {
    foodForm?.addEventListener("submit", submitFoodListing);
    ngoForm?.addEventListener("submit", submitNGO);
  }

  async function submitFoodListing(event) {
    event.preventDefault();

    if (!db) return toast("Database is not connected.");

    const button = foodForm.querySelector('[type="submit"]');
    const originalText = button?.textContent;

    if (button) {
      button.disabled = true;
      button.textContent = "Submitting...";
    }

    const donor = formValue(foodForm, "donor");
    const category = formValue(foodForm, "category");
    const quantity = Number(formValue(foodForm, "quantity"));
    const unit = formValue(foodForm, "quantityUnit") || "meals";
    const area = formValue(foodForm, "area");
    const city = formValue(foodForm, "city");
    const state = formValue(foodForm, "state");
    const pickupEnd = dateToISO(formValue(foodForm, "until"));
    const phone = formValue(foodForm, "phone");
    const preparedAt = dateToISO(formValue(foodForm, "preparedAt"));
    const notes = formValue(foodForm, "notes");

    if (!donor || !category || !area || !city || !state || !phone ||
        !Number.isFinite(quantity) || quantity <= 0) {
      toast("Please fill all required fields correctly.");
      if (button) {
        button.disabled = false;
        button.textContent = originalText;
      }
      return;
    }

    const listing = {
      donor_name: donor,
      event_name: null,
      food_title: category + " surplus food",
      food_category: category,
      description: notes || null,
      quantity,
      quantity_unit: unit,
      area,
      city,
      state,
      pickup_start_at: null,
      pickup_end_at: pickupEnd,
      donor_phone: phone,
      food_prepared_at: preparedAt,
      listing_status: "pending"
    };

    try {
      const { error } = await db
        .from("food_listings")
        .insert([listing]);

      if (error) throw error;

      foodForm.reset();
      toast("Food listing submitted! It will appear after admin approval.");
    } catch (error) {
      console.error("Food submission error:", error);
      toast(error.message || "Could not submit food listing.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = originalText || "Submit";
      }
    }
  }

  async function submitNGO(event) {
    event.preventDefault();

    if (!db) return toast("Database is not connected.");

    const button = ngoForm.querySelector('[type="submit"]');
    const originalText = button?.textContent;

    if (button) {
      button.disabled = true;
      button.textContent = "Registering...";
    }

    const ngo = {
      ngo_name: formValue(ngoForm, "name"),
      contact_person: formValue(ngoForm, "person"),
      phone: formValue(ngoForm, "phone"),
      email: formValue(ngoForm, "email"),
      address: formValue(ngoForm, "area"),
      city: formValue(ngoForm, "city"),
      state: formValue(ngoForm, "state"),
      description: formValue(ngoForm, "work") || null,
      verification_status: "pending"
    };

    try {
      if (!ngo.ngo_name || !ngo.contact_person || !ngo.phone ||
          !ngo.email || !ngo.address || !ngo.city || !ngo.state) {
        throw new Error("Please complete all required NGO details.");
      }

      const { error } = await db.from("ngos").insert([ngo]);

      if (error) throw error;

      ngoForm.reset();
      closeModal(ngoDialog);
      toast("NGO registration submitted! Verification is pending.");
    } catch (error) {
      console.error("NGO registration error:", error);
      toast(error.message || "Could not register NGO.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = originalText || "Register NGO";
      }
    }
  }

  // ---------- LOAD FOOD BOARD ----------

  async function loadFoodListings() {
    if (!db || !listingsBox) return;

    listingsBox.innerHTML = "<p>Loading available food...</p>";

    try {
      const { data, error } = await db
        .from("public_food_listings")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      allListings = data || [];
      renderListings();
    } catch (error) {
      console.error("Food board error:", error);
      listingsBox.innerHTML =
        "<p>Food listings could not be loaded. Please refresh and try again.</p>";
    }
  }

  // ---------- RENDER FOOD CARDS ----------

  function renderListings() {
    if (!listingsBox) return;

    const search = (searchInput?.value || "").toLowerCase();
    const category = categoryFilter?.value || "";
    const status = statusFilter?.value || "";

    const filtered = allListings.filter((item) => {
      const searchable = [
        item.food_title,
        item.food_category,
        item.description,
        item.area,
        item.city,
        item.state,
        item.donor_name
      ].join(" ").toLowerCase();

      const matchesSearch = searchable.includes(search);
      const matchesCategory =
        !category ||
        category.toLowerCase() === "all" ||
        item.food_category === category;

      // The public view only returns approved, unexpired listings.
      const matchesStatus =
        !status ||
        status.toLowerCase() === "all" ||
        status.toLowerCase() === "available" ||
        status.toLowerCase() === "approved";

      return matchesSearch && matchesCategory && matchesStatus;
    });

    if (!filtered.length) {
      listingsBox.innerHTML =
        '<div class="empty-state"><h3>No food listings found</h3><p>Try another search or check back later.</p></div>';
      return;
    }

    listingsBox.innerHTML = filtered.map((item) => `
      <article class="listing-card">
        <div class="listing-card-content">
          <span class="listing-category">${escapeHTML(item.food_category)}</span>
          <h3>${escapeHTML(item.food_title)}</h3>
          <p>${escapeHTML(item.description || "Surplus food available for collection.")}</p>
          <div class="listing-meta">
            <span>Quantity: ${escapeHTML(item.quantity)} ${escapeHTML(item.quantity_unit)}</span>
            <span>Location: ${escapeHTML(item.area)}, ${escapeHTML(item.city)}, ${escapeHTML(item.state)}</span>
            ${item.pickup_end_at
              ? `<span>Pickup before: ${escapeHTML(new Date(item.pickup_end_at).toLocaleString())}</span>`
              : ""}
          </div>
          <span class="listing-status">Available</span>
          <button
            type="button"
            class="btn btn-primary request-food-btn"
            data-listing-id="${escapeHTML(item.id)}">
            Request Food
          </button>
        </div>
      </article>
    `).join("");

    listingsBox.querySelectorAll(".request-food-btn").forEach((button) => {
      button.addEventListener("click", () => {
        const listing = allListings.find(
          (item) => item.id === button.dataset.listingId
        );

        if (listing) openRequestForm(listing);
      });
    });
  }

  // ---------- SEARCH AND FILTERS ----------

  function setupFilters() {
    searchInput?.addEventListener("input", renderListings);
    categoryFilter?.addEventListener("change", renderListings);
    statusFilter?.addEventListener("change", renderListings);
  }

  // ---------- DONATION REQUEST FORM ----------

  function openRequestForm(listing) {
    if (!requestContent || !requestDialog) {
      toast("Request form could not be opened.");
      return;
    }

    requestContent.innerHTML = `
      <div class="request-form-wrapper">
        <h2>Request Food</h2>
        <p><strong>${escapeHTML(listing.food_title)}</strong></p>
        <p>Available quantity: ${escapeHTML(listing.quantity)} ${escapeHTML(listing.quantity_unit)}</p>

        <form id="donationRequestForm">
          <label>Your name</label>
          <input name="requesterName" required maxlength="100" placeholder="Enter your name">

          <label>NGO / Organisation name</label>
          <input name="organisation" required maxlength="150" placeholder="Organisation name">

          <label>Email address</label>
          <input name="email" type="email" placeholder="Email address">

          <label>Phone number</label>
          <input name="phone" type="tel" placeholder="Phone number">

          <label>Required quantity (${escapeHTML(listing.quantity_unit)})</label>
          <input name="quantity" type="number" min="0.01"
            max="${escapeHTML(listing.quantity)}" step="0.01" required>

          <label>Message</label>
          <textarea name="message" rows="3" placeholder="Tell us about your requirement"></textarea>

          <p class="form-note">Your request will be submitted for review. Submitting a request does not confirm a reservation.</p>

          <button type="submit" class="btn btn-primary">Submit Request</button>
          <button type="button" class="btn btn-secondary" id="cancelRequest">Cancel</button>
        </form>
      </div>
    `;

    openModal(requestDialog);

    $("#cancelRequest")?.addEventListener("click", () => {
      closeModal(requestDialog);
    });

    $("#donationRequestForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();

      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');

      const name = formValue(form, "requesterName");
      const organisation = formValue(form, "organisation");
      const email = formValue(form, "email");
      const phone = formValue(form, "phone");
      const quantity = Number(formValue(form, "quantity"));
      const message = formValue(form, "message");

      if (!email && !phone) {
        toast("Please enter an email address or phone number.");
        return;
      }

      if (!Number.isFinite(quantity) || quantity <= 0 ||
          quantity > Number(listing.quantity)) {
        toast("Please enter a valid requested quantity.");
        return;
      }

      button.disabled = true;
      button.textContent = "Submitting...";

      try {
        const { data, error } = await db.rpc(
          "submit_donation_request",
          {
            p_food_listing_id: listing.id,
            p_requester_name: name,
            p_requester_organisation: organisation,
            p_requester_email: email || null,
            p_requester_phone: phone || null,
            p_requested_quantity: quantity,
            p_message: message || null
          }
        );

        if (error) throw error;

        closeModal(requestDialog);
        toast("Request submitted successfully! It is pending review.");
        console.log("Donation request ID:", data);
      } catch (error) {
        console.error("Donation request error:", error);
        toast(error.message || "Could not submit donation request.");
      } finally {
        button.disabled = false;
        button.textContent = "Submit Request";
      }
    });
  }

  // ---------- START APP ----------

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }

})();
