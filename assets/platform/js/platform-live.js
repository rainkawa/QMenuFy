(() => {
  "use strict";

  const API = "../api/";
  let csrfToken = "";
  let restaurants = [];
  let plans = [];
  let dashboard = {};
  let activity = [];
  let settings = {};
  let currentUser = null;

  const $ = (selector, parent = document) =>
    parent.querySelector(selector);

  const $$ = (selector, parent = document) =>
    Array.from(parent.querySelectorAll(selector));

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  async function request(path, options = {}) {
    const headers = {
      Accept: "application/json",
      ...(options.headers || {})
    };

    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(API + path, {
      credentials: "same-origin",
      ...options,
      headers
    });

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error("The server returned an invalid response.");
    }

    if (!response.ok || result.success !== true) {
      const error = new Error(
        result?.error?.message || "Request failed."
      );
      error.status = response.status;
      throw error;
    }

    return result.data || {};
  }

  async function getCsrf() {
    const data = await request("auth/csrf.php");
    csrfToken = data.csrf_token || "";
    return csrfToken;
  }

  async function getCurrentUser() {
    const data = await request("auth/me.php");
    currentUser = data.user || null;
    csrfToken = data.csrf_token || csrfToken;
    return currentUser;
  }

  function addStyles() {
    if ($("#platformLiveStyles")) return;

    const style = document.createElement("style");
    style.id = "platformLiveStyles";
    style.textContent = `
      .live-auth-screen {
        position:fixed; inset:0; z-index:9999;
        display:grid; place-items:center; padding:20px;
        background:#0b0a10;
      }
      .live-auth-card {
        width:min(100%,420px); padding:28px;
        border:1px solid rgba(255,255,255,.1);
        border-radius:16px; background:#15141e;
        box-shadow:0 25px 90px #0009;
      }
      .live-auth-card h1 {
        margin:8px 0; font:800 25px Manrope,sans-serif;
        color:#f4f1fa;
      }
      .live-auth-card p {
        margin:8px 0 20px; color:#918c9e;
        font-size:12px; line-height:1.6;
      }
      .live-auth-card label {
        display:grid; gap:8px; margin:14px 0;
        color:#c7c2d0; font-size:11px;
      }
      .live-auth-card input {
        width:100%; height:43px; padding:0 12px;
        border:1px solid rgba(255,255,255,.1);
        border-radius:8px; background:#0e0d14;
        color:#fff; font:12px inherit;
      }
      .live-auth-card button {
        width:100%; min-height:43px; margin-top:10px;
        border:0; border-radius:8px;
        background:linear-gradient(135deg,#c4b5fd,#9b7af0);
        color:#171020; font-weight:800;
      }
      .live-auth-error {
        min-height:18px; margin-top:12px;
        color:#f17e91; font-size:11px;
      }
      .live-logout {
        min-height:32px; padding:0 11px;
        border:1px solid rgba(255,255,255,.1);
        border-radius:7px; background:#ffffff08;
        color:#ddd5ed; font-size:10px;
      }
      .live-status-archived {
        background:#f2b76d18!important; color:#f2b76d!important;
      }
      .live-readonly-note {
        margin-top:12px; color:#918c9e;
        font-size:10px; line-height:1.6;
      }
      .live-plan-actions {
        display:flex; flex-wrap:wrap; gap:8px; margin-top:16px;
      }
      .live-plan-actions button {
        flex:1; min-width:110px;
      }
      .live-plan-assignment {
        display:grid; gap:9px; margin:14px 0 18px;
        padding:14px; border:1px solid rgba(255,255,255,.08);
        border-radius:10px; background:#ffffff05;
      }
      .live-plan-assignment label {
        color:#c7c2d0; font-size:11px; font-weight:700;
      }
      .live-plan-assignment-row {
        display:flex; flex-wrap:wrap; gap:8px;
      }
      .live-plan-assignment select {
        flex:1; min-width:150px; min-height:40px;
        padding:0 10px; border:1px solid rgba(255,255,255,.12);
        border-radius:7px; background:#111019; color:#eee;
      }
      .live-plan-assignment p,
      .live-activity-actor {
        display:block; margin:0; color:#918c9e;
        font-size:10px; line-height:1.5;
      }
    `;
    document.head.appendChild(style);
  }

  function showAuthScreen(message = "") {
    $(".layout").hidden = true;

    let screen = $("#platformLiveAuth");

    if (!screen) {
      screen = document.createElement("div");
      screen.id = "platformLiveAuth";
      screen.className = "live-auth-screen";
      screen.innerHTML = `
        <form class="live-auth-card" id="platformLiveLogin">
          <span class="eyebrow">QMENUFY PLATFORM</span>
          <h1>Administrator login</h1>
          <p>
            Sign in with your QMenuFy account that has
            platform administrator permissions.
          </p>
          <label>
            Email address
            <input name="email" type="email" maxlength="190"
              autocomplete="username" required>
          </label>
          <label>
            Password
            <input name="password" type="password"
              autocomplete="current-password" required>
          </label>
          <button type="submit">Sign in to platform</button>
          <div class="live-auth-error" id="platformLiveAuthError"
            role="status">${escapeHTML(message)}</div>
        </form>
      `;
      document.body.appendChild(screen);

      $("#platformLiveLogin").addEventListener("submit", login);
    } else {
      $("#platformLiveAuthError").textContent = message;
      screen.hidden = false;
    }
  }

  function showAccessDenied(message) {
    showAuthScreen(message);
    const form = $("#platformLiveLogin");
    if (form) {
      form.querySelectorAll("input,button").forEach(input => {
        input.disabled = true;
      });
      $("#platformLiveAuthError").textContent = message;
    }
  }

  async function login(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector("button");
    const errorBox = $("#platformLiveAuthError");
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    button.disabled = true;
    button.textContent = "Signing in...";
    errorBox.textContent = "";

    try {
      await getCsrf();

      const data = await request("auth/login.php", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ email, password })
      });

      csrfToken = data.csrf_token || csrfToken;

      await getCurrentUser();
      await loadPlatform();

      $("#platformLiveAuth").hidden = true;
      $(".layout").hidden = false;
      addLogoutButton();
      notify("Platform administrator authenticated.");
    } catch (error) {
      errorBox.textContent =
        error.status === 403
          ? "Your account does not have platform administrator access."
          : error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Sign in to platform";
    }
  }

  function notify(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function addLogoutButton() {
    const actions = $(".top-actions");
    if (!actions || $("#platformLiveLogout")) return;

    const button = document.createElement("button");
    button.id = "platformLiveLogout";
    button.className = "live-logout";
    button.type = "button";
    button.textContent = "Log out";
    button.addEventListener("click", logout);
    actions.prepend(button);

    if (!$("#platformLiveRefresh")) {
      const refresh = document.createElement("button");
      refresh.id = "platformLiveRefresh";
      refresh.className = "live-logout";
      refresh.type = "button";
      refresh.textContent = "Refresh data";
      refresh.addEventListener("click", refreshPlatform);
      actions.prepend(refresh);
    }

    const adminName = $(".admin-card strong");
    if (adminName && currentUser?.name) {
      adminName.textContent = currentUser.name;
    }

    const adminEmail = $(".admin-card small");
    if (adminEmail && currentUser?.email) {
      adminEmail.textContent = currentUser.email;
    }

    const demoNote = $(".demo-note");
    if (demoNote) {
      demoNote.innerHTML = `
        <strong>Live environment</strong>
        <p>Platform data is loaded from the QMenuFy backend.</p>
      `;
    }

    const environment = $(".environment");
    if (environment) {
      environment.innerHTML = "<span></span> LIVE API";
    }

    const footer = $(".sidebar-footer");
    if (footer) footer.innerHTML = "QMenuFy Platform <span>v1.0.0</span>";
  }

  async function refreshPlatform() {
    const button = $("#platformLiveRefresh");
    if (button) {
      button.disabled = true;
      button.textContent = "Refreshing...";
    }

    try {
      await loadPlatform();
      notify("Platform data refreshed.");
    } catch (error) {
      notify(error.message || "Could not refresh platform data.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Refresh data";
      }
    }
  }

  async function logout() {
    try {
      await request("auth/logout.php", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify({})
      });
    } catch (error) {
      console.error("Logout request failed:", error);
    }

    currentUser = null;
    restaurants = [];
    plans = [];
    activity = [];
    csrfToken = "";

    const button = $("#platformLiveLogout");
    if (button) button.remove();

    showAuthScreen("You have been logged out.");
  }

  async function loadPlatform() {
    const [dashboardData, restaurantData, planData, settingsData, activityData] =
      await Promise.all([
        request("platform/dashboard.php"),
        request("platform/restaurants.php"),
        request("platform/plans.php"),
        request("platform/settings.php"),
        request("platform/activity.php?limit=100")
      ]);

    dashboard = dashboardData.dashboard || {};
    restaurants = restaurantData.restaurants || [];
    plans = planData.plans || [];
    settings = settingsData.settings || {};
    activity = activityData.activity || [];

    syncRestaurantPlanFilter();
    renderLiveOverview();
    renderLiveRestaurants();
    renderLivePlans();
    renderLiveSettings();
    renderLiveActivity();
    disableUnintegratedActions();
  }

  function statusPill(status) {
    const label = status === "active"
      ? "Active"
      : status === "archived"
        ? "Archived"
        : "Inactive";

    const extra = status === "archived"
      ? " live-status-archived"
      : "";

    return `<span class="status-pill ${status === "active" ? "active" : "inactive"}${extra}">
      ${label}
    </span>`;
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = new Date(String(value).replace(" ", "T") + "Z");
    return Number.isNaN(date.getTime())
      ? escapeHTML(value)
      : escapeHTML(date.toLocaleDateString());
  }

  function renderLiveOverview() {
    const r = dashboard.restaurants || {};

    $("#statRestaurants").textContent = r.total ?? 0;
    $("#statActive").textContent = r.active ?? 0;
    $("#statInactive").textContent = r.inactive ?? 0;
    $("#statQR").textContent = dashboard.users ?? 0;
    $("#statPlans").textContent = dashboard.active_plans ?? 0;
    $("#statPlanValue").textContent = dashboard.products ?? 0;

    const cards = $$(".stat-card");
    const labels = [
      ["Total restaurants", "Registered database records"],
      ["Active restaurants", "Currently active"],
      ["Inactive restaurants", "Currently inactive"],
      ["Registered users", "Platform user accounts"],
      ["Available plans", "Active plan records"],
      ["Total products", "Products across all restaurants"]
    ];

    cards.forEach((card, index) => {
      if (!labels[index]) return;
      const title = $(".stat-head", card);
      const small = $("small", card);
      if (title) title.childNodes[0].textContent = labels[index][0] + " ";
      if (small) small.textContent = labels[index][1];
    });

    $("#restaurantCount").textContent = r.total ?? 0;

    const total = Math.max(Number(r.total) || 0, 1);
    const active = Number(r.active) || 0;
    const inactive = Number(r.inactive) || 0;

    $("#statusBreakdown").innerHTML = `
      <div class="analytics-line">
        <div class="analytics-line-head"><span>Active</span><strong>${active}</strong></div>
        <div class="analytics-track"><span class="analytics-fill active-fill"
          style="width:${active / total * 100}%"></span></div>
      </div>
      <div class="analytics-line">
        <div class="analytics-line-head"><span>Inactive</span><strong>${inactive}</strong></div>
        <div class="analytics-track"><span class="analytics-fill inactive-fill"
          style="width:${inactive / total * 100}%"></span></div>
      </div>
      <div class="analytics-line-head">
        <span>Archived</span><strong>${r.archived ?? 0}</strong>
      </div>
      <div class="analytics-summary">
        <span>${r.total ?? 0} total records</span>
        <span>${r.archived ?? 0} archived</span>
      </div>
    `;

    const counts = plans.map(plan => {
      const count = restaurants.filter(
        restaurant => String(restaurant.plan_id) === String(plan.id)
      ).length;
      return { name: plan.name, count };
    });

    $("#planBreakdown").innerHTML = counts.length
      ? counts.map(plan => `
          <div class="analytics-line">
            <div class="analytics-line-head">
              <span>${escapeHTML(plan.name)}</span>
              <strong>${plan.count}</strong>
            </div>
            <div class="analytics-track">
              <span class="analytics-fill plan-fill"
                style="width:${plan.count / total * 100}%"></span>
            </div>
          </div>
        `).join("")
      : '<div class="empty">No plans configured.</div>';

    const recent = [...restaurants].slice(0, 5);

    $("#recentRestaurants").innerHTML = recent.map(item => `
      <tr>
        <td>
          <div class="restaurant-cell">
            <span class="restaurant-symbol">${escapeHTML(
              (item.name || "R").charAt(0).toUpperCase()
            )}</span>
            <div>
              <strong>${escapeHTML(item.name)}</strong>
              <small>${escapeHTML(item.owner_email || item.slug || "")}</small>
            </div>
          </div>
        </td>
        <td>${escapeHTML(item.plan_name || "No plan")}</td>
        <td>${statusPill(item.status)}</td>
        <td>${formatDate(item.created_at)}</td>
      </tr>
    `).join("");

    $("#recentEmpty").hidden = recent.length > 0;

    const statusRows = $$(".status-row");
    if (statusRows[1]) {
      $("small", statusRows[1]).textContent = "MariaDB database";
      $(".status-text", statusRows[1]).textContent = "CONNECTED";
      $(".status-text", statusRows[1]).classList.remove("pending");
    }
    if (statusRows[2]) {
      $("small", statusRows[2]).textContent = "Not connected";
      $(".status-text", statusRows[2]).textContent = "PENDING";
    }
    if (statusRows[3]) {
      $("small", statusRows[3]).textContent = "Session + platform role";
      $(".status-text", statusRows[3]).textContent = "ACTIVE";
      $(".status-text", statusRows[3]).classList.remove("pending");
    }
  }

  function syncRestaurantPlanFilter() {
    const select = $("#restaurantPlanFilter");
    if (!select) return;

    const previous = select.value;
    const names = [...new Set(
      plans.map(plan => String(plan.name || "").trim()).filter(Boolean)
    )];

    select.innerHTML = [
      '<option value="all">All plans</option>',
      ...names.map(name =>
        `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`
      )
    ].join("");

    select.value = names.includes(previous) ? previous : "all";
  }

  function renderLiveRestaurants() {
    const search = ($("#restaurantSearch")?.value || "").trim().toLowerCase();
    const filter = $("#restaurantFilter")?.value || "all";
    const planFilter = $("#restaurantPlanFilter")?.value || "all";
    const sort = $("#restaurantSort")?.value || "newest";

    const list = restaurants.filter(item => {
      const text = [
        item.name, item.email, item.owner_email, item.phone,
        item.address, item.website, item.slug
      ].join(" ").toLowerCase();

      return text.includes(search)
        && (filter === "all" || item.status === filter)
        && (planFilter === "all" || item.plan_name === planFilter);
    });

    list.sort((a, b) => {
      if (sort === "name-asc") return a.name.localeCompare(b.name);
      if (sort === "name-desc") return b.name.localeCompare(a.name);
      if (sort === "oldest") return String(a.created_at).localeCompare(String(b.created_at));
      if (sort === "status") return String(a.status).localeCompare(String(b.status));
      return String(b.created_at).localeCompare(String(a.created_at));
    });

    $("#restaurantTable").innerHTML = list.map(item => `
      <tr>
        <td>
          <div class="restaurant-cell">
            <span class="restaurant-symbol">${escapeHTML(
              (item.name || "R").charAt(0).toUpperCase()
            )}</span>
            <div>
              <strong>${escapeHTML(item.name)}</strong>
              <small>#${escapeHTML(item.id)} · ${escapeHTML(item.slug)}</small>
            </div>
          </div>
        </td>
        <td>${escapeHTML(item.owner_email || item.email || "—")}</td>
        <td>${escapeHTML(item.plan_name || "No plan")}</td>
        <td>${statusPill(item.status)}</td>
        <td>
          <div class="action-group">
            <button class="action-btn" data-live-open="${item.id}"
              title="View details">↗</button>
            <button class="action-btn" data-live-toggle="${item.id}"
              title="Change status">${item.status === "active" ? "Ⅱ" : "▶"}</button>
          </div>
        </td>
      </tr>
    `).join("");

    $("#restaurantEmpty").hidden = list.length > 0;
  }

  function showLiveDetail(id) {
    const item = restaurants.find(r => String(r.id) === String(id));
    if (!item) return;

    $$(".view").forEach(view =>
      view.classList.toggle("active", view.id === "view-restaurant-detail")
    );

    $$(".nav-item").forEach(button =>
      button.classList.toggle("active", button.dataset.view === "restaurants")
    );

    $("#breadcrumb").textContent = "Restaurant Details";
    $("#detailName").textContent = item.name;
    $("#detailTitle").textContent = item.name;
    $("#detailId").textContent = "Restaurant #" + item.id;
    $("#detailAvatar").textContent = (item.name || "R").charAt(0).toUpperCase();
    $("#detailEmail").textContent = item.email || item.owner_email || "—";
    $("#detailPhone").textContent = item.phone || "—";
    $("#detailAddress").textContent = item.address || "—";
    $("#detailWebsite").textContent = item.website || "—";
    $("#detailMenuUrl").textContent = item.slug ? "/" + item.slug : "—";
    $("#detailUpdated").textContent = item.updated_at || "—";
    $("#detailNotes").textContent = "Not available";

    const customerPanel = $("#customerAccountPanel");
    const hasCustomer = Boolean(item.owner_user_id);

    customerPanel.hidden = !hasCustomer;

    if (hasCustomer) {
      $("#detailCustomerName").textContent = item.owner_name || "—";
      $("#detailCustomerEmail").textContent = item.owner_email || "—";
      $("#detailCustomerStatus").textContent =
        item.owner_status === "active" ? "Active" : "Inactive — access blocked";

      const customerButton = $("#detailCustomerToggle");
      customerButton.textContent =
        item.owner_status === "active"
          ? "Suspend customer account"
          : "Reactivate customer account";
      customerButton.dataset.liveCustomer = item.owner_user_id;
      customerButton.disabled = false;
    }

    $("#detailPlan").textContent = item.plan_name || "No plan";
    renderRestaurantPlanControl(item);
    $("#detailStatusText").textContent = item.status;
    $("#detailCreated").textContent = item.created_at || "—";
    $("#detailStatus").innerHTML = statusPill(item.status);
    $("#detailToggle").textContent =
      item.status === "active" ? "Deactivate account" : "Activate account";

    $("#detailToggle").dataset.liveRestaurant = item.id;
    $("#detailEdit").disabled = true;
    $("#detailDelete").disabled = true;
  }

  async function changeStatus(id) {
    const item = restaurants.find(r => String(r.id) === String(id));
    if (!item) return;

    const nextStatus = item.status === "active" ? "inactive" : "active";

    if (!confirm(
      `Change ${item.name} status to ${nextStatus}?`
    )) return;

    try {
      await request(`platform/restaurant.php?id=${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ status: nextStatus })
      });

      await loadPlatform();
      showLiveDetail(id);
      notify("Restaurant status updated.");
    } catch (error) {
      notify(error.message);
    }
  }

  async function changeCustomerStatus(customerId) {
    const item = restaurants.find(
      restaurant => String(restaurant.owner_user_id) === String(customerId)
    );

    if (!item) return;

    const nextStatus =
      item.owner_status === "active" ? "inactive" : "active";

    const action =
      nextStatus === "inactive" ? "Suspend" : "Reactivate";

    if (!confirm(
      `${action} the customer login for ${item.name}? Restaurant data will be preserved.`
    )) return;

    const button = $("#detailCustomerToggle");
    button.disabled = true;

    try {
      await request(
        `platform/customer.php?id=${encodeURIComponent(customerId)}`,
        {
          method: "PATCH",
          headers: { "X-CSRF-Token": csrfToken },
          body: JSON.stringify({ status: nextStatus })
        }
      );

      await loadPlatform();
      showLiveDetail(item.id);

      notify(
        nextStatus === "inactive"
          ? "Customer account suspended."
          : "Customer account reactivated."
      );
    } catch (error) {
      notify(error.message);
    } finally {
      button.disabled = false;
    }
  }

  function renderRestaurantPlanControl(item) {
    const anchor = $(".subscription-card");
    if (!anchor) return;

    let control = $("#liveRestaurantPlanControl");

    if (!control) {
      control = document.createElement("div");
      control.id = "liveRestaurantPlanControl";
      control.className = "live-plan-assignment";
      anchor.insertAdjacentElement("afterend", control);
    }

    const available = plans.filter(plan =>
      Number(plan.is_active) === 1 || String(plan.id) === String(item.plan_id)
    );

    control.innerHTML = `
      <label for="liveRestaurantPlanSelect">Change assigned package</label>
      <div class="live-plan-assignment-row">
        <select id="liveRestaurantPlanSelect">
          <option value="">Select a package</option>
          ${available.map(plan => `
            <option value="${escapeHTML(plan.id)}"
              ${String(plan.id) === String(item.plan_id) ? "selected" : ""}>
              ${escapeHTML(plan.name)}${Number(plan.is_active) ? "" : " (inactive)"}
            </option>
          `).join("")}
        </select>
        <button class="primary-btn" type="button" data-live-save-plan>
          Save package
        </button>
      </div>
      <p>Package changes are saved to the database and recorded in Activity Log.</p>
    `;
  }

  async function saveRestaurantPlan(id) {
    const select = $("#liveRestaurantPlanSelect");
    const planId = Number(select?.value);

    if (!Number.isInteger(planId) || planId < 1) {
      notify("Select a valid active package.");
      return;
    }

    const item = restaurants.find(r => String(r.id) === String(id));
    if (!item) return;

    const selectedPlan = plans.find(p => Number(p.id) === planId);
    if (!selectedPlan) {
      notify("Selected package was not found.");
      return;
    }

    if (!confirm(`Assign ${selectedPlan.name} to ${item.name}?`)) return;

    try {
      await request(`platform/restaurant.php?id=${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ plan_id: planId })
      });

      await loadPlatform();
      showLiveDetail(id);
      notify("Restaurant package updated.");
    } catch (error) {
      notify(error.message);
    }
  }

  async function updatePlan(planId, payload, description) {
    try {
      await request(`platform/plan.php?id=${encodeURIComponent(planId)}`, {
        method: "PATCH",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify(payload)
      });

      await loadPlatform();
      notify(description);
    } catch (error) {
      notify(error.message);
    }
  }

  function editPlanPrice(planId) {
    const plan = plans.find(item => String(item.id) === String(planId));
    if (!plan) return;

    const current = (Number(plan.price_cents) / 100).toFixed(2);
    const value = prompt(
      `Set ${plan.name} price in EUR:`,
      current
    );

    if (value === null) return;

    const normalized = value.trim().replace(",", ".");
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(normalized)) {
      notify("Enter a valid price with up to 2 decimal places.");
      return;
    }

    const amount = Number(normalized);
    if (!Number.isFinite(amount) || amount < 0 || amount > 999999.99) {
      notify("Price must be between 0 and 999999.99 EUR.");
      return;
    }

    const priceCents = Math.round(amount * 100);

    if (priceCents === Number(plan.price_cents)) return;

    updatePlan(
      plan.id,
      { price_cents: priceCents },
      `${plan.name} price updated.`
    );
  }

  function togglePlanStatus(planId) {
    const plan = plans.find(item => String(item.id) === String(planId));
    if (!plan) return;

    const active = Number(plan.is_active) === 1;
    const next = !active;

    if (!confirm(
      `${next ? "Activate" : "Deactivate"} the ${plan.name} package?`
    )) return;

    updatePlan(
      plan.id,
      { is_active: next },
      `${plan.name} package ${next ? "activated" : "deactivated"}.`
    );
  }

  function renderLivePlans() {
    $("#planGrid").innerHTML = plans.length
      ? plans.map(plan => {
          const active = Number(plan.is_active) === 1;
          return `
            <article class="plan-card">
              <div class="plan-top">
                <h2>${escapeHTML(plan.name)}</h2>
                <span class="plan-tag">${active ? "ACTIVE" : "INACTIVE"}</span>
              </div>
              <div class="plan-price">
                €${(Number(plan.price_cents) / 100).toFixed(2)}
                <small> / ${escapeHTML(plan.currency || "EUR")}</small>
              </div>
              <p>${escapeHTML(plan.code || "")}</p>
              <ul class="plan-features">
                <li>Active restaurant assignments:
                  ${Number(plan.active_restaurants) || 0}
                </li>
                <li>Plan ID: ${Number(plan.id)}</li>
              </ul>
              <div class="live-plan-actions">
                <button class="secondary-btn" type="button"
                  data-live-plan-price="${escapeHTML(plan.id)}">
                  Edit price
                </button>
                <button class="secondary-btn" type="button"
                  data-live-plan-toggle="${escapeHTML(plan.id)}">
                  ${active ? "Deactivate" : "Activate"}
                </button>
              </div>
            </article>
          `;
        }).join("")
      : '<div class="empty">No plans found.</div>';

    const notice = $(".notice");
    if (notice) {
      notice.innerHTML = `
        <strong>Live package configuration</strong>
        <p>Prices and package availability are saved directly to the database. Existing restaurant assignments are preserved when a package is deactivated.</p>
      `;
    }
  }

  function renderLiveSettings() {
    $("#settingName").value = settings.name || "QMenuFy";
    $("#settingEmail").value = settings.support_email || "";
    $("#settingCurrency").value = settings.currency || "EUR";
  }

  function renderLiveActivity() {
    $("#activityCount").textContent = activity.length;

    $("#activityTable").innerHTML = activity.map(entry => `
      <tr>
        <td>${escapeHTML(entry.created_at || "—")}</td>
        <td><strong>${escapeHTML(entry.action)}</strong></td>
        <td>
          ${escapeHTML(entry.details || "—")}
          <small class="live-activity-actor">
            ${escapeHTML(entry.actor_name || entry.actor_email || "System")}
            ${entry.restaurant_name ? " · " + escapeHTML(entry.restaurant_name) : ""}
          </small>
        </td>
        <td><code>${escapeHTML(entry.id)}</code></td>
        <td>${escapeHTML(entry.restaurant_id || "—")}</td>
      </tr>
    `).join("");

    $("#activityEmpty").hidden = activity.length > 0;

    const heading = $("#view-activity .page-heading p");
    if (heading) heading.textContent =
      "Recent actions recorded by the QMenuFy backend.";

    const note = $("#view-activity .footnote");
    if (note) note.textContent =
      "Activity history is loaded from the centralized platform database.";
  }


  function openCustomerOnboarding() {
    let modal = $("#customerOnboardingModal");

    if (!modal) {
      const style = document.createElement("style");
      style.id = "customerOnboardingStyles";
      style.textContent = `
        .customer-onboard-backdrop {
          position:fixed; inset:0; z-index:10000;
          display:grid; place-items:center; padding:16px;
          background:rgba(0,0,0,.78); backdrop-filter:blur(9px);
        }
        .customer-onboard-card {
          width:min(100%,620px); max-height:92vh; overflow:auto;
          padding:24px; border-radius:15px;
          border:1px solid #ffffff20; background:#171520;
          color:#f5f3fa; box-shadow:0 25px 90px #0009;
        }
        .customer-onboard-card h2 { margin:0 0 7px; }
        .customer-onboard-card p {
          color:#aaa; font-size:12px; line-height:1.5;
        }
        .customer-onboard-grid {
          display:grid; grid-template-columns:1fr 1fr; gap:12px;
        }
        .customer-onboard-card label {
          display:grid; gap:6px; margin:12px 0;
          color:#c9c4d2; font-size:11px;
        }
        .customer-onboard-card input,
        .customer-onboard-card select {
          width:100%; min-height:42px; box-sizing:border-box;
          padding:9px 11px; border-radius:8px;
          border:1px solid #ffffff20; background:#0d0c13;
          color:#fff;
        }
        .customer-onboard-section {
          margin-top:18px; padding-top:14px;
          border-top:1px solid #ffffff18;
        }
        .customer-onboard-actions {
          display:flex; justify-content:flex-end;
          flex-wrap:wrap; gap:9px; margin-top:20px;
        }
        .customer-onboard-error {
          min-height:18px; color:#fb7185; font-size:12px;
        }
        @media(max-width:520px) {
          .customer-onboard-grid { grid-template-columns:1fr; gap:0; }
          .customer-onboard-card { padding:18px; }
        }
      `;
      document.head.appendChild(style);

      modal = document.createElement("div");
      modal.id = "customerOnboardingModal";
      modal.className = "customer-onboard-backdrop";
      modal.hidden = true;

      modal.innerHTML = `
        <form class="customer-onboard-card" id="customerOnboardingForm">
          <span class="eyebrow">NEW CUSTOMER</span>
          <h2>Create customer and restaurant</h2>
          <p>
            This creates the customer's login and restaurant together.
            The customer can then access the restaurant panel.
          </p>

          <div class="customer-onboard-section">
            <strong>Customer account</strong>
            <div class="customer-onboard-grid">
              <label>Customer full name
                <input name="owner_name" required minlength="2"
                  maxlength="120" autocomplete="name">
              </label>
              <label>Customer email
                <input name="owner_email" type="email" required
                  maxlength="190" autocomplete="email">
              </label>
            </div>
            <label>Initial password
              <input name="password" type="password" required
                minlength="12" maxlength="72"
                autocomplete="new-password">
            </label>
            <p>Use at least 12 characters. Give the password directly to the customer.</p>
          </div>

          <div class="customer-onboard-section">
            <strong>Restaurant information</strong>
            <label>Restaurant name
              <input name="restaurant_name" required minlength="2"
                maxlength="160" placeholder="Restaurant name">
            </label>
            <div class="customer-onboard-grid">
              <label>Contact email
                <input name="restaurant_email" type="email" maxlength="190">
              </label>
              <label>Phone
                <input name="phone" maxlength="40">
              </label>
              <label>Address
                <input name="address" maxlength="255">
              </label>
              <label>Website
                <input name="website" type="url" maxlength="255"
                  placeholder="https://">
              </label>
            </div>
            <label>Initial package (optional)
              <select name="plan_id" id="customerOnboardingPlan">
                <option value="">Assign later</option>
              </select>
            </label>
          </div>

          <div class="customer-onboard-error" id="customerOnboardingError"
            role="alert"></div>

          <div class="customer-onboard-actions">
            <button class="secondary-btn" type="button"
              id="customerOnboardingCancel">Cancel</button>
            <button class="primary-btn" type="submit">
              Create customer
            </button>
          </div>
        </form>
      `;

      document.body.appendChild(modal);

      $("#customerOnboardingCancel").addEventListener("click", () => {
        modal.hidden = true;
      });

      modal.addEventListener("click", event => {
        if (event.target === modal) modal.hidden = true;
      });

      $("#customerOnboardingForm").addEventListener("submit", submitCustomerOnboarding);
    }

    const select = $("#customerOnboardingPlan");
    select.innerHTML = [
      '<option value="">Assign later</option>',
      ...plans.filter(plan => Number(plan.is_active) === 1).map(plan =>
        `<option value="${escapeHTML(plan.id)}">${escapeHTML(plan.name)}</option>`
      )
    ].join("");

    $("#customerOnboardingError").textContent = "";
    $("#customerOnboardingForm").reset();
    modal.hidden = false;
  }

  async function submitCustomerOnboarding(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector("button[type='submit']");
    const errorBox = $("#customerOnboardingError");
    const values = Object.fromEntries(new FormData(form).entries());

    const payload = {
      owner_name: values.owner_name.trim(),
      owner_email: values.owner_email.trim(),
      password: values.password,
      restaurant_name: values.restaurant_name.trim(),
      restaurant_email: values.restaurant_email.trim() || null,
      phone: values.phone.trim() || null,
      address: values.address.trim() || null,
      website: values.website.trim() || null,
      plan_id: values.plan_id || null
    };

    button.disabled = true;
    button.textContent = "Creating...";
    errorBox.textContent = "";

    try {
      const result = await request("platform/onboard.php", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify(payload)
      });

      $("#customerOnboardingModal").hidden = true;
      form.reset();

      await loadPlatform();

      notify(
        `Created ${result.restaurant.name} and account ${result.user.email}.`
      );

      showLiveDetail(result.restaurant.id);
    } catch (error) {
      errorBox.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Create customer";
    }
  }

  function disableUnintegratedActions() {
    [
      "#detailEdit",
      "#detailDelete",
      "#exportBackup",
      "#importBackupButton",
      "#exportRestaurantsCSV",
      "#clearActivityLog",
      "#resetDemo"
    ].forEach(selector => {
      const element = $(selector);
      if (element) {
        element.disabled = true;
        element.title = "This action is not available in v1.0.0.";
      }
    });

    const note = $("#view-restaurants .footnote");
    if (note) note.textContent =
      "Create customer accounts and their restaurants here. No online checkout or online payment is used.";

    const activityNote = $("#view-activity .footnote");
    if (activityNote) activityNote.textContent =
      "Activity history is available as a read-only audit record.";
  }

  async function saveSettings(event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    const payload = {
      name: $("#settingName").value.trim(),
      support_email: $("#settingEmail").value.trim(),
      currency: $("#settingCurrency").value
    };

    try {
      const result = await request("platform/settings.php", {
        method: "PATCH",
        headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify(payload)
      });

      settings = { ...settings, ...(result.settings || payload) };
      renderLiveSettings();
      notify("Platform settings saved.");
    } catch (error) {
      notify(error.message);
    }
  }

  function bindLiveEvents() {
    $$(".nav-item").forEach(button => {
      button.addEventListener("click", () => {
        setTimeout(() => {
          const view = button.dataset.view;
          if (view === "restaurants") renderLiveRestaurants();
          if (view === "plans") renderLivePlans();
          if (view === "settings") renderLiveSettings();
          if (view === "activity") renderLiveActivity();
          if (view === "overview") renderLiveOverview();
        }, 0);
      });
    });

    const createButton = $("#addRestaurant");
    if (createButton) {
      createButton.disabled = false;
      createButton.innerHTML = "＋ Add customer + restaurant";
      createButton.addEventListener("click", openCustomerOnboarding);
    }

    $("#restaurantSearch").addEventListener("input", renderLiveRestaurants);
    $("#restaurantFilter").addEventListener("change", renderLiveRestaurants);
    $("#restaurantPlanFilter").addEventListener("change", renderLiveRestaurants);
    $("#restaurantSort").addEventListener("change", renderLiveRestaurants);

    $("#restaurantTable").addEventListener("click", event => {
      const open = event.target.closest("[data-live-open]");
      const toggle = event.target.closest("[data-live-toggle]");

      if (open) {
        event.preventDefault();
        event.stopImmediatePropagation();
        showLiveDetail(open.dataset.liveOpen);
      } else if (toggle) {
        event.preventDefault();
        event.stopImmediatePropagation();
        changeStatus(toggle.dataset.liveToggle);
      }
    }, true);

    $("#planGrid").addEventListener("click", event => {
      const priceButton = event.target.closest("[data-live-plan-price]");
      const toggleButton = event.target.closest("[data-live-plan-toggle]");

      if (priceButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        editPlanPrice(priceButton.dataset.livePlanPrice);
      } else if (toggleButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        togglePlanStatus(toggleButton.dataset.livePlanToggle);
      }
    }, true);

    $("#view-restaurant-detail").addEventListener("click", event => {
      const saveButton = event.target.closest("[data-live-save-plan]");
      if (!saveButton) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      const id = $("#detailToggle").dataset.liveRestaurant;
      if (id) saveRestaurantPlan(id);
    }, true);

    $("#detailToggle").addEventListener("click", event => {
      const id = event.currentTarget.dataset.liveRestaurant;
      if (!id) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      changeStatus(id);
    }, true);

    $("#backToRestaurants").addEventListener("click", () => {
      setTimeout(renderLiveRestaurants, 0);
    });

    $("#settingsForm").addEventListener("submit", saveSettings, true);
  }

  async function boot() {
    addStyles();
    $(".layout").hidden = true;

    try {
      await getCurrentUser();
      await loadPlatform();
      $(".layout").hidden = false;
      addLogoutButton();
      bindLiveEvents();
    } catch (error) {
      if (error.status === 401) {
        showAuthScreen();
        return;
      }

      if (error.status === 403) {
        showAccessDenied(
          "This account is not a platform administrator. Ask an existing administrator to grant platform access."
        );
        return;
      }

      showAuthScreen(error.message);
    }
  }

  boot();
})();
