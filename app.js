/* FOODBRIDGE | Developed by Mohammad Asad Noori */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const config = window.FOODBRIDGE_CONFIG || {};
  let db = null;
  let listings = [];

  const foodForm = $("#foodForm");
  const ngoForm = $("#ngoForm");
  const listingsBox = $("#listings");
  const foodDialog = $("#foodDialog");
  const ngoDialog = $("#ngoDialog");
  const requestDialog = $("#requestDialog");
  const helpRequestDialog = $("#helpRequestDialog");
  const helpRequestForm = $("#helpRequestForm");
  const requestContent = $("#requestContent");

  function toast(message) {
    const el = $("#toast");
    if (!el) { window.alert(message); return; }
    el.textContent = message;
    el.classList.add("show");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => el.classList.remove("show"), 4500);
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function value(form, name) {
    const field = form.elements.namedItem(name);
    return String(field?.value ?? "").trim();
  }

  function toISOFromFields(form, dateName, timeName) {
    const datePart = value(form, dateName);
    const timePart = value(form, timeName);
    if (!datePart || !timePart) return null;
    const date = new Date(`${datePart}T${timePart}`);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  function setCurrentPickupStart(form) {
    if (!form) return;
    const now = new Date();
    const dateField = form.elements.namedItem("pickupFromDate");
    const timeField = form.elements.namedItem("pickupFromTime");
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    const stamp = localDate.toISOString();
    if (dateField) dateField.value = stamp.slice(0, 10);
    if (timeField) timeField.value = stamp.slice(11, 16);
  }

  function formatDate(dateValue) {
    if (!dateValue) return "Not specified";
    const date = new Date(dateValue);
    return Number.isNaN(date.getTime()) ? "Not specified" : date.toLocaleString();
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.hidden = false;
      dialog.classList.add("open");
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else {
      dialog.hidden = true;
      dialog.classList.remove("open");
    }
  }

  function bindUI() {
    $("#menuToggle")?.addEventListener("click", () => $("#nav")?.classList.toggle("open"));
    $("#nav")?.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => $("#nav")?.classList.remove("open"));
    });

    $("#openFoodForm")?.addEventListener("click", () => openDialog(foodDialog));
    $("#openFoodFormNav")?.addEventListener("click", () => {
      $("#nav")?.classList.remove("open");
      openDialog(foodDialog);
    });
    $("#openNgo")?.addEventListener("click", () => openDialog(ngoDialog));
    $("#openHelpRequest")?.addEventListener("click", () => openDialog(helpRequestDialog));
    [foodDialog, ngoDialog, requestDialog, helpRequestDialog].forEach(dialog => {
      dialog?.addEventListener("click", event => {
        if (event.target === dialog) closeDialog(dialog);
      });
    });

    foodForm?.addEventListener("submit", submitFood);
    ngoForm?.addEventListener("submit", startNGORegistration);
    $("#ngoVerifyForm")?.addEventListener("submit", verifyNGORegistration);
    $("#ngoResendOtp")?.addEventListener("click", resendNGOOTP);
    $("#ngoBackToDetails")?.addEventListener("click", () => {
      $("#ngoVerifyForm").hidden = true;
      ngoForm.hidden = false;
    });
    helpRequestForm?.addEventListener("submit", submitHelpRequest);
    $("#search")?.addEventListener("input", renderListings);
    $("#category")?.addEventListener("change", renderListings);
    $("#status")?.addEventListener("change", renderListings);

    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();

    // Default pickup date/time separately for better Android browser support.
    if (foodForm && !value(foodForm, "pickupFromDate")) setCurrentPickupStart(foodForm);
  }

  function connectSupabase() {
    const url = config.supabaseUrl;
    const key = config.supabaseAnonKey;
    if (!url || !key) throw new Error("Supabase URL/key missing in config.js.");
    if (!window.supabase?.createClient) throw new Error("Supabase JS library did not load.");
    db = window.supabase.createClient(url, key);
  }

  async function submitFood(event) {
    event.preventDefault();
    if (!db) return toast("Database connection is not ready. Please refresh and try again.");

    const form = foodForm;
    const button = form.querySelector('[type="submit"]');
    const originalText = button.textContent;

    const quantity = Number(value(form, "quantity"));
    const pickupStart = toISOFromFields(form, "pickupFromDate", "pickupFromTime");
    const pickupEnd = toISOFromFields(form, "untilDate", "untilTime");
    const preparedDate = value(form, "preparedAtDate");
    const preparedTime = value(form, "preparedAtTime");
    const preparedAt = toISOFromFields(form, "preparedAtDate", "preparedAtTime");

    const row = {
      donor_name: value(form, "donor"),
      event_name: null,
      food_title: value(form, "foodTitle"),
      food_category: value(form, "category"),
      description: value(form, "notes") || null,
      quantity,
      quantity_unit: value(form, "quantityUnit") || "meals",
      area: value(form, "area"),
      city: value(form, "city"),
      state: value(form, "state"),
      pickup_start_at: pickupStart,
      pickup_end_at: pickupEnd,
      donor_phone: value(form, "phone"),
      food_prepared_at: preparedAt,
      listing_status: "pending"
    };

    try {
      if (!row.donor_name || !row.food_title || !row.food_category ||
          !row.area || !row.city || !row.state || !row.donor_phone) {
        throw new Error("Please complete all required food details.");
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Enter a valid food quantity greater than zero.");
      }
      if (!pickupStart || !pickupEnd) {
        throw new Error("Please select both pickup start and available-until times.");
      }
      if (new Date(pickupEnd).getTime() <= new Date(pickupStart).getTime()) {
        throw new Error("Available-until time must be later than pickup start time.");
      }
      if ((preparedDate && !preparedTime) || (!preparedDate && preparedTime)) {
        throw new Error("Please select both the food preparation date and time, or leave both empty.");
      }
      if ((preparedDate || preparedTime) && !preparedAt) {
        throw new Error("Please enter a valid food preparation date and time.");
      }

      button.disabled = true;
      button.textContent = "Submitting...";
      const { error } = await db.from("food_listings").insert(row);
      if (error) throw error;

      form.reset();
      closeDialog(foodDialog);
      setCurrentPickupStart(form);
      toast("Food listing submitted. It will appear after admin approval.");
    } catch (error) {
      console.error("Food submission:", error);
      toast("Food listing failed: " + (error.message || "Unknown error"));
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  async function submitHelpRequest(event) {
    event.preventDefault();
    if (!db) return toast("Database connection is not ready. Please refresh and try again.");

    const form = helpRequestForm;
    const button = form.querySelector('[type="submit"]');
    const originalText = button.textContent;
    const row = {
      requester_name: value(form, "fullName"),
      requester_phone: value(form, "phone"),
      requester_email: value(form, "email") || null,
      help_category: value(form, "helpCategory"),
      city: value(form, "city"),
      area: value(form, "area"),
      people_count: Number(value(form, "peopleCount")),
      details: value(form, "details"),
      request_status: "pending"
    };

    try {
      if (!row.requester_name || !row.requester_phone || !row.help_category || !row.city || !row.area || !row.details) {
        throw new Error("Please complete all required details.");
      }
      if (!Number.isInteger(row.people_count) || row.people_count < 1 || row.people_count > 10000) {
        throw new Error("Enter a valid number of people.");
      }
      button.disabled = true;
      button.textContent = "Submitting...";
      const { error } = await db.from("help_requests").insert(row);
      if (error) throw error;
      form.reset();
      closeDialog(helpRequestDialog);
      toast("Your help request has been submitted. FoodBridge will review it.");
    } catch (error) {
      console.error("Help request:", error);
      toast("Help request failed: " + (error.message || "Unknown error"));
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  async function startNGORegistration(event) {
    event.preventDefault();
    if (!db) return toast("Database connection is not ready. Please refresh and try again.");

    const form = ngoForm;
    const button = $("#ngoSendOtp");
    const v = Object.fromEntries(new FormData(form).entries());
    if (v.password !== v.confirm_password) return toast("Passwords do not match.");
    if ((v.password || "").length < 8) return toast("Use a password with at least 8 characters.");

    const registration = {
      ngo_name: (v.name || "").trim(),
      registration_number: null,
      contact_person: (v.person || "").trim(),
      email: (v.email || "").trim().toLowerCase(),
      phone: (v.phone || "").trim(),
      address: (v.area || "").trim(),
      city: (v.city || "").trim(),
      state: (v.state || "").trim(),
      description: (v.work || "").trim() || null
    };

    button.disabled = true;
    const original = button.textContent;
    button.textContent = "Sending OTP…";
    try {
      const { data, error } = await db.auth.signUp({
        email: registration.email,
        password: v.password,
        options: { data: { account_type: "ngo" } }
      });
      if (error) throw error;
      if (!data?.user) throw new Error("Account could not be created. Please try again.");
      form.dataset.registration = JSON.stringify(registration);
      form.hidden = true;
      $("#ngoVerifyForm").hidden = false;
      $("#ngoVerifyForm").querySelector('[name="token"]').focus();
      toast("OTP request submitted. Check your email, including Spam.");
    } catch (error) {
      console.error("NGO OTP send:", error);
      toast("Could not send OTP: " + (error.message || "Please try again."));
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  }

  async function verifyNGORegistration(event) {
    event.preventDefault();
    const form = ngoForm;
    let registration;
    try { registration = JSON.parse(form.dataset.registration || ""); }
    catch { return toast("Please start NGO registration again."); }

    const verifyForm = $("#ngoVerifyForm");
    const button = $("#ngoVerifyOtp");
    const token = (verifyForm.elements.namedItem("token").value || "").trim();
    button.disabled = true;
    const original = button.textContent;
    button.textContent = "Verifying…";
    try {
      const { data: sessionData } = await db.auth.getSession();
      let activeSession = sessionData?.session || null;
      if (!activeSession || activeSession.user?.email?.toLowerCase() !== registration.email) {
        const { data, error } = await db.auth.verifyOtp({
          email: registration.email,
          token,
          type: "signup"
        });
        if (error) throw error;
        activeSession = data?.session || null;
      }
      if (!activeSession) throw new Error("Email verified, but login session was not created. Please try logging in.");

      const { data: result, error: rpcError } = await db.rpc("ngo_register_authenticated", {
        p_ngo_name: registration.ngo_name,
        p_registration_number: registration.registration_number,
        p_contact_person: registration.contact_person,
        p_phone: registration.phone,
        p_address: registration.address,
        p_city: registration.city,
        p_state: registration.state,
        p_description: registration.description
      });
      if (rpcError) throw rpcError;
      if (result && result.ok === false) throw new Error(result.message || "NGO registration could not be submitted.");

      await db.auth.signOut();
      form.reset();
      delete form.dataset.registration;
      verifyForm.reset();
      verifyForm.hidden = true;
      form.hidden = false;
      closeDialog(ngoDialog);
      toast("Email verified! NGO registration submitted. Admin approval is pending. You can log in after approval.");
    } catch (error) {
      console.error("NGO OTP verification/registration:", error);
      toast("Verification/registration failed: " + (error.message || "Please try again. If email is already verified, submit again to retry registration."));
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  }

  async function resendNGOOTP() {
    const form = ngoForm;
    let registration;
    try { registration = JSON.parse(form.dataset.registration || ""); }
    catch { return toast("Please start NGO registration again."); }
    const button = $("#ngoResendOtp");
    button.disabled = true;
    try {
      const { error } = await db.auth.resend({ type: "signup", email: registration.email });
      if (error) throw error;
      toast("OTP resend request submitted. Check your inbox and Spam folder.");
    } catch (error) {
      toast("Could not resend OTP: " + (error.message || "Please try again later."));
    } finally {
      button.disabled = false;
    }
  }

  async function loadListings() {
    if (!db || !listingsBox) return;
    listingsBox.innerHTML = '<div class="empty"><h3>Loading food listings...</h3><p>Please wait.</p></div>';

    try {
      // This view should expose only admin-approved listings to public visitors.
      const { data, error } = await db.from("public_food_listings")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const now = Date.now();
      listings = (data || []).filter(item => {
        if (!item.pickup_end_at) return true;
        const end = new Date(item.pickup_end_at).getTime();
        return Number.isFinite(end) && end > now;
      });
      renderListings();
    } catch (error) {
      console.error("Food board load:", error);
      listingsBox.innerHTML =
        '<div class="empty"><h3>Food board temporarily unavailable</h3><p>' +
        esc(error.message || "Could not load listings.") + '</p></div>';
    }
  }

  function renderListings() {
    if (!listingsBox) return;
    const query = ($("#search")?.value || "").trim().toLowerCase();
    const category = $("#category")?.value || "all";
    const availability = $("#status")?.value || "all";
    const now = Date.now();
    const endingSoonLimit = now + (24 * 60 * 60 * 1000);

    const rows = listings.filter(item => {
      const searchable = [
        item.food_title, item.food_category, item.description, item.area,
        item.city, item.state, item.donor_name, item.event_name
      ].join(" ").toLowerCase();

      const end = item.pickup_end_at ? new Date(item.pickup_end_at).getTime() : null;
      const isEndingSoon = Number.isFinite(end) && end <= endingSoonLimit;

      return searchable.includes(query) &&
        (category === "all" || item.food_category === category) &&
        (availability === "all" ||
          (availability === "available" && !isEndingSoon) ||
          (availability === "ending" && isEndingSoon));
    });

    if (!rows.length) {
      listingsBox.innerHTML =
        '<div class="empty"><h3>No approved food listings found</h3><p>Try changing the search or filters. New approved donations will appear here.</p></div>';
      return;
    }

    listingsBox.innerHTML = rows.map(item => {
      const end = item.pickup_end_at ? new Date(item.pickup_end_at).getTime() : null;
      const endingSoon = Number.isFinite(end) && end <= endingSoonLimit;
      return `
        <article class="card">
          <div class="cardtop">
            🍱
            <span class="tag">${esc(item.food_category || "Food")}</span>
            <span class="avail">${endingSoon ? "Ending soon" : "Available"}</span>
          </div>
          <div class="cardbody">
            <h3>${esc(item.food_title || item.food_category || "Food donation")}</h3>
            <p class="meta">${esc(item.description || "Surplus food available for collection.")}</p>
            <div class="meta">
              Quantity: ${esc(item.quantity)} ${esc(item.quantity_unit)}<br>
              Location: ${esc(item.area)}, ${esc(item.city)}, ${esc(item.state)}<br>
              Pickup from: ${esc(formatDate(item.pickup_start_at))}<br>
              Available until: ${esc(formatDate(item.pickup_end_at))}
            </div>
            <button type="button" class="btn request-food" data-id="${esc(item.id)}">Request Food</button>
          </div>
        </article>`;
    }).join("");

    listingsBox.querySelectorAll(".request-food").forEach(button => {
      button.addEventListener("click", () => {
        const item = listings.find(entry => String(entry.id) === String(button.dataset.id));
        if (item) showRequestForm(item);
      });
    });
  }

  function showRequestForm(item) {
    if (!requestContent || !requestDialog) return;
    requestContent.innerHTML = `
      <h3>Request Food</h3>
      <p><b>${esc(item.food_title || item.food_category)}</b> — ${esc(item.quantity)} ${esc(item.quantity_unit)} available</p>
      <form id="donationRequestForm" class="grid">
        <label class="wide">Your name<input name="requesterName" required maxlength="100"></label>
        <label class="wide">NGO / organisation<input name="organisation" required maxlength="150"></label>
        <label class="wide">Email<input name="email" type="email" maxlength="254"></label>
        <label class="wide">Phone<input name="phone" type="tel" maxlength="25"></label>
        <label class="wide">Required quantity (${esc(item.quantity_unit)})<input name="quantity" type="number" min="0.01" max="${esc(item.quantity)}" step="0.01" required></label>
        <label class="wide">Message<textarea name="message" rows="3" maxlength="1500"></textarea></label>
        <p class="wide meta">Enter at least one contact method. Your request will be reviewed; submission does not confirm collection.</p>
        <button class="btn wide" type="submit">Submit Request</button>
      </form>`;

    openDialog(requestDialog);
    $("#donationRequestForm")?.addEventListener("submit", async event => {
      event.preventDefault();
      if (!db) return toast("Database connection is not ready.");

      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      const originalText = button.textContent;
      const email = value(form, "email");
      const phone = value(form, "phone");
      const quantity = Number(value(form, "quantity"));

      if (!email && !phone) return toast("Enter an email address or phone number.");
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > Number(item.quantity)) {
        return toast("Enter a valid quantity within the available amount.");
      }

      button.disabled = true;
      button.textContent = "Submitting...";
      try {
        const { error } = await db.rpc("submit_donation_request", {
          p_food_listing_id: item.id,
          p_requester_name: value(form, "requesterName"),
          p_requester_organisation: value(form, "organisation"),
          p_requester_email: email || null,
          p_requester_phone: phone || null,
          p_requested_quantity: quantity,
          p_message: value(form, "message") || null
        });
        if (error) throw error;
        closeDialog(requestDialog);
        toast("Donation request submitted. It is pending review.");
      } catch (error) {
        console.error("Donation request:", error);
        toast("Request failed: " + (error.message || "Unknown error"));
      } finally {
        button.disabled = false;
        button.textContent = originalText;
      }
    });
  }

  function start() {
    bindUI();
    try {
      connectSupabase();
      loadListings();
    } catch (error) {
      console.error("FoodBridge initialization:", error);
      if (listingsBox) {
        listingsBox.innerHTML = '<div class="empty"><h3>Connection problem</h3><p>' +
          esc(error.message) + '</p></div>';
      }
      toast(error.message);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
