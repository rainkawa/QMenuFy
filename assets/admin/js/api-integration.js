(() => {
    "use strict";

    const API = new URL("/api", window.location.origin).toString();
    const state = {
        user: null,
        csrf: "",
        restaurants: [],
        restaurant: null,
        categories: [],
        products: [],
        busy: false
    };

    const $ = (selector, parent = document) => parent.querySelector(selector);
    const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

    const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);

    const localeNames = {
        sq: "Albanian",
        en: "English",
        tr: "Turkish",
        de: "German"
    };

    function toast(message) {
        const element = $("#toast");
        if (!element) return;
        element.textContent = message;
        element.classList.add("show");
        clearTimeout(toast.timer);
        toast.timer = setTimeout(() => element.classList.remove("show"), 3500);
    }

    async function request(path, options = {}) {
        const headers = {
            "Accept": "application/json",
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.csrf && state.csrf ? { "X-CSRF-Token": state.csrf } : {}),
            ...(options.headers || {})
        };

        const response = await fetch(`${API}${path}`, {
            method: options.method || "GET",
            credentials: "same-origin",
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined
        });

        let result;
        try {
            result = await response.json();
        } catch {
            throw new Error(`Server returned an invalid response (${response.status}).`);
        }

        if (!response.ok || result.success !== true) {
            if (response.status === 401) {
                showLogin("Your session has expired. Please sign in again.");
            }

            throw new Error(result.error?.message || `Request failed (${response.status}).`);
        }

        return result.data || {};
    }

    function injectStyles() {
        if ($("#qmfApiStyles")) return;

        const style = document.createElement("style");
        style.id = "qmfApiStyles";
        style.textContent = `
            .qmf-login-backdrop {
                position:fixed; inset:0; z-index:10000; display:grid;
                place-items:center; padding:20px; background:rgba(8,7,13,.96);
                backdrop-filter:blur(14px);
            }
            .qmf-login-card {
                width:min(100%,420px); padding:30px; border:1px solid rgba(255,255,255,.1);
                border-radius:20px; background:#15121e; color:#fff;
                box-shadow:0 25px 90px rgba(0,0,0,.5);
            }
            .qmf-login-card h2 { margin:0 0 8px; font-size:25px; }
            .qmf-login-card p { color:#aaa; line-height:1.5; margin:0 0 22px; }
            .qmf-login-card label { display:block; margin:14px 0 7px; color:#ccc; font-size:13px; }
            .qmf-login-card input {
                width:100%; min-height:46px; padding:11px 13px; border-radius:10px;
                border:1px solid rgba(255,255,255,.14); background:#0d0b13; color:#fff;
                box-sizing:border-box;
            }
            .qmf-login-card button {
                width:100%; min-height:46px; margin-top:20px; border:0; border-radius:10px;
                background:#8b5cf6; color:white; font-weight:700; cursor:pointer;
            }
            .qmf-login-error { min-height:20px; margin-top:12px; color:#fb7185; font-size:13px; }
            .qmf-auth-switch {
                display:block; width:100%; margin-top:14px; padding:10px;
                border:1px solid rgba(167,139,250,.28); border-radius:9px;
                background:transparent; color:#c4b5fd; cursor:pointer;
                font:inherit; font-size:13px;
            }
            .qmf-auth-switch:hover { background:rgba(139,92,246,.12); }

            .qmf-account-modal {
                position:fixed; inset:0; z-index:10001; display:grid;
                place-items:center; padding:18px; background:rgba(5,4,9,.82);
                backdrop-filter:blur(10px);
            }
            .qmf-account-card {
                width:min(100%,460px); max-height:90vh; overflow:auto;
                padding:24px; border:1px solid rgba(255,255,255,.12);
                border-radius:16px; background:#17131f; color:#fff;
            }
            .qmf-account-card h2 { margin:0 0 6px; font-size:22px; }
            .qmf-account-card p { color:#aaa; font-size:13px; line-height:1.5; }
            .qmf-account-card label {
                display:block; margin:14px 0 6px; color:#ccc; font-size:12px;
            }
            .qmf-account-card input {
                width:100%; min-height:43px; box-sizing:border-box;
                padding:10px 12px; border:1px solid #ffffff22;
                border-radius:8px; background:#0d0b13; color:#fff;
            }
            .qmf-account-card button {
                min-height:42px; padding:0 14px; border:0;
                border-radius:8px; background:#8b5cf6; color:white;
                font-weight:700; cursor:pointer;
            }
            .qmf-account-card .qmf-account-secondary {
                background:#ffffff12; color:#ddd;
            }
            .qmf-account-section {
                margin-top:20px; padding-top:17px;
                border-top:1px solid #ffffff18;
            }
            .qmf-account-actions {
                display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px;
                margin-top:18px;
            }
            .qmf-account-button {
                white-space:nowrap;
            }
            @media(max-width:480px) {
                .qmf-account-card { padding:19px; }
            }
            #qmfRegisterNameField[hidden] { display:none; }
            .qmf-login-brand { color:#a78bfa; font-weight:800; margin-bottom:24px; letter-spacing:.4px; }
            .qmf-restaurant-select {
                max-width:190px; min-width:110px; padding:8px; border-radius:8px;
                border:1px solid rgba(255,255,255,.15); background:#17131f; color:inherit;
            }
            .qmf-account-button {
                border:0; background:transparent; color:inherit; cursor:pointer;
                padding:8px; border-radius:8px; font:inherit;
            }
            .qmf-loading { opacity:.6; pointer-events:none; }
            .qmf-api-note {
                margin:12px 0; padding:12px 14px; border-radius:10px;
                background:rgba(139,92,246,.1); color:#c4b5fd; font-size:13px;
            }
            .qmf-restaurant-actions {
                display:flex; flex-wrap:wrap; gap:6px;
                margin-top:10px; width:100%;
            }
            .qmf-restaurant-actions button {
                border:1px solid rgba(255,255,255,.14);
                background:rgba(139,92,246,.12); color:#c4b5fd;
                border-radius:7px; padding:7px 10px;
                font:inherit; font-size:12px; cursor:pointer;
            }
            .qmf-restaurant-actions button.danger {
                color:#fda4af; background:rgba(244,63,94,.08);
            }
            .qmf-restaurant-actions button:disabled {
                opacity:.5; cursor:not-allowed;
            }
            @media(max-width:600px) {
                .qmf-login-card { padding:23px; }
                .qmf-restaurant-select { max-width:130px; }
            }
            .qmf-setup-guide {
                margin: 0 0 24px;
                padding: 22px;
                border: 1px solid rgba(167,139,250,.2);
                border-radius: 16px;
                background: linear-gradient(120deg,rgba(139,92,246,.10),rgba(255,255,255,.025));
            }
            .qmf-setup-head {
                display:flex; align-items:flex-start; justify-content:space-between;
                gap:16px; flex-wrap:wrap; margin-bottom:16px;
            }
            .qmf-setup-head h2 { margin:0 0 5px; font-size:18px; }
            .qmf-setup-head p { margin:0; color:#aaa; font-size:13px; }
            .qmf-setup-score {
                min-width:78px; text-align:right; color:#c4b5fd;
                font-size:25px; font-weight:800;
            }
            .qmf-setup-score small {
                display:block; color:#999; font-size:11px; font-weight:500;
            }
            .qmf-setup-track {
                height:7px; overflow:hidden; border-radius:20px;
                background:rgba(255,255,255,.09); margin-bottom:17px;
            }
            .qmf-setup-fill {
                height:100%; border-radius:20px;
                background:linear-gradient(90deg,#8b5cf6,#c4b5fd);
                transition:width .25s ease;
            }
            .qmf-setup-list {
                display:grid; grid-template-columns:repeat(2,minmax(0,1fr));
                gap:9px;
            }
            .qmf-setup-item {
                display:flex; align-items:center; gap:10px;
                min-width:0; padding:11px 12px; border-radius:10px;
                background:rgba(0,0,0,.16); border:1px solid rgba(255,255,255,.055);
            }
            .qmf-setup-mark {
                width:23px; height:23px; flex:0 0 23px;
                display:grid; place-items:center; border-radius:50%;
                background:rgba(255,255,255,.08); color:#aaa; font-size:12px;
            }
            .qmf-setup-item.done .qmf-setup-mark {
                color:#86efac; background:rgba(34,197,94,.13);
            }
            .qmf-setup-copy { min-width:0; flex:1; }
            .qmf-setup-copy strong { display:block; font-size:12px; }
            .qmf-setup-copy small { display:block; margin-top:3px; color:#999; font-size:11px; }
            .qmf-setup-action {
                border:0; background:transparent; color:#c4b5fd;
                font:inherit; font-size:11px; font-weight:700;
                cursor:pointer; white-space:nowrap; padding:6px;
            }
            .qmf-setup-action:hover { color:#fff; }
            .qmf-setup-complete {
                margin-top:14px; color:#86efac; font-size:12px;
            }
            @media(max-width:650px) {
                .qmf-setup-list { grid-template-columns:1fr; }
                .qmf-setup-guide { padding:16px; }
            }

        `;

        document.head.appendChild(style);
    }

    function showLogin(message = "") {
        let backdrop = $("#qmfLogin");

        if (!backdrop) {
            backdrop = document.createElement("div");
            backdrop.id = "qmfLogin";
            backdrop.className = "qmf-login-backdrop";
            backdrop.innerHTML = `
                <form class="qmf-login-card" id="qmfLoginForm">
                    <div class="qmf-login-brand">QMenuFy</div>
                    <h2 id="qmfAuthTitle">Restaurant panel</h2>
                    <p id="qmfAuthDescription">Sign in to manage your restaurant menu.</p>

                    <div id="qmfRegisterNameField" hidden>
                        <label for="qmfName">Your name</label>
                        <input id="qmfName" type="text" maxlength="120"
                            autocomplete="name" placeholder="Your full name">
                    </div>

                    <label for="qmfEmail">Email address</label>
                    <input id="qmfEmail" type="email" autocomplete="username"
                        placeholder="you@example.com" required maxlength="190">

                    <label for="qmfPassword">Password</label>
                    <input id="qmfPassword" type="password"
                        autocomplete="current-password"
                        placeholder="At least 12 characters"
                        required maxlength="72">

                    <div class="qmf-login-error" id="qmfLoginError" role="alert"></div>
                    <button type="submit" id="qmfLoginSubmit">Sign in</button>

                    <button type="button" class="qmf-auth-switch"
                        id="qmfAuthSwitch">Create an account</button>
                </form>
            `;
            document.body.appendChild(backdrop);

            const form = $("#qmfLoginForm");
            const switchButton = $("#qmfAuthSwitch");
            let mode = "login";

            switchButton.addEventListener("click", () => {
                mode = mode === "login" ? "register" : "login";

                const registering = mode === "register";
                $("#qmfAuthTitle").textContent = registering
                    ? "Create your account"
                    : "Restaurant panel";
                $("#qmfAuthDescription").textContent = registering
                    ? "Create an account to set up your restaurant."
                    : "Sign in to manage your restaurant menu.";
                $("#qmfRegisterNameField").hidden = !registering;
                $("#qmfName").required = registering;
                $("#qmfPassword").autocomplete = registering
                    ? "new-password"
                    : "current-password";
                $("#qmfPassword").placeholder = registering
                    ? "At least 12 characters"
                    : "Your password";
                $("#qmfLoginSubmit").textContent = registering
                    ? "Create account"
                    : "Sign in";
                switchButton.textContent = registering
                    ? "Already have an account? Sign in"
                    : "Create an account";
                $("#qmfLoginError").textContent = "";
            });

            form.addEventListener("submit", async event => {
                event.preventDefault();

                const button = $("#qmfLoginSubmit");
                const error = $("#qmfLoginError");
                const email = $("#qmfEmail").value.trim();
                const password = $("#qmfPassword").value;

                button.disabled = true;
                button.textContent = mode === "register"
                    ? "Creating account..."
                    : "Signing in...";
                error.textContent = "";

                try {
                    if (mode === "register") {
                        const name = $("#qmfName").value.trim();

                        await request("/auth/register.php", {
                            method: "POST",
                            csrf: true,
                            body: { name, email, password }
                        });
                    }

                    await request("/auth/login.php", {
                        method: "POST",
                        csrf: true,
                        body: { email, password }
                    });

                    const session = await request("/auth/me.php");
                    state.user = session.user || null;
                    state.csrf = session.csrf_token || state.csrf;

                    backdrop.remove();
                    await initializeAuthenticatedPanel();

                    if (mode === "register" && !state.restaurant) {
                        const restaurantName = prompt(
                            "Account created. Enter your first restaurant name:"
                        );

                        if (restaurantName && restaurantName.trim()) {
                            await request("/restaurants/", {
                                method: "POST",
                                csrf: true,
                                body: { name: restaurantName.trim() }
                            });

                            await loadRestaurants();
                            toast("Account and restaurant created successfully.");
                        } else {
                            toast("Account created. You can add your restaurant from the sidebar.");
                        }
                    }
                } catch (exception) {
                    error.textContent = exception.message;
                    if (!backdrop.isConnected) {
                        showLogin(exception.message);
                    }
                } finally {
                    if (button.isConnected) {
                        button.disabled = false;
                        button.textContent = mode === "register"
                            ? "Create account"
                            : "Sign in";
                    }
                }
            });
        }

        $("#qmfLoginError").textContent = message;
        backdrop.hidden = false;
    }

    function hideLogin() {
        const backdrop = $("#qmfLogin");
        if (backdrop) backdrop.hidden = true;
    }

    async function initializeSession() {
        await request("/auth/csrf.php").then(data => {
            state.csrf = data.csrf_token || "";
        });

        try {
            const data = await request("/auth/me.php");
            state.user = data.user;
            state.csrf = data.csrf_token || state.csrf;
            return true;
        } catch (error) {
            if (error.message.includes("Authentication required")) return false;
            throw error;
        }
    }

    async function loadRestaurants() {
        const data = await request("/restaurants/");
        state.restaurants = data.restaurants || [];

        const available = state.restaurants.filter(item => item.status === "active");

        if (!available.length) {
            state.restaurant = null;
            state.categories = [];
            state.products = [];
            renderAll();
            toast("No active restaurant is assigned to this account.");
            return;
        }

        const previousId = state.restaurant?.id;
        state.restaurant = available.find(item => Number(item.id) === Number(previousId))
            || available[0];

        await loadRestaurantData();
        renderRestaurantSwitcher();
    }

    async function loadRestaurantData() {
        if (!state.restaurant) return;

        const id = Number(state.restaurant.id);

        const [restaurantData, categoryData, productData] = await Promise.all([
            request(`/restaurants/item.php?id=${id}`),
            request(`/categories/?restaurant_id=${id}`),
            request(`/products/?restaurant_id=${id}`)
        ]);

        state.restaurant = restaurantData.restaurant;
        state.categories = categoryData.categories || [];
        state.products = productData.products || [];

        renderAll();
        renderRestaurantSwitcher();
    }

    function mapProduct(product) {
        return {
            id: String(product.id),
            name: product.name,
            category: String(product.category_id),
            price: Number(product.price),
            description: product.translations || {
                sq: product.description || "",
                en: "",
                tr: "",
                de: ""
            },
            image: product.image_url || "",
            active: Boolean(product.is_available),
            createdAt: Date.parse(product.created_at || "") || 0
        };
    }

    function categoryName(id) {
        return state.categories.find(item => String(item.id) === String(id))?.name
            || "Uncategorized";
    }

    function renderStats() {
        const active = state.products.filter(item => item.is_available).length;
        $("#statProducts").textContent = state.products.length;
        $("#statCategories").textContent = state.categories.length;
        $("#statActive").textContent = active;
        $("#statInactive").textContent = state.products.length - active;
        $("#navProductCount").textContent = state.products.length;
    }

    function renderCategoryOptions() {
        const options = state.categories.map(category =>
            `<option value="${category.id}">${escapeHTML(category.name)}</option>`
        ).join("");

        $("#productCategory").innerHTML = options || '<option value="">Create a category first</option>';

        const filter = $("#categoryFilter");
        const current = filter.value;
        filter.innerHTML = '<option value="all">All categories</option>' + options;
        if ([...filter.options].some(option => option.value === current)) {
            filter.value = current;
        }
    }

    function productThumb(product) {
        const image = safeImage(product.image_url);
        return `<div class="product-thumb">${image
            ? `<img src="${escapeHTML(image)}" alt="" loading="lazy">`
            : '<span>🍽️</span>'}</div>`;
    }

    function safeImage(value) {
        if (!value || typeof value !== "string") return "";

        try {
            const url = new URL(value, window.location.origin);

            if (!["http:", "https:"].includes(url.protocol)) return "";

            if (value.startsWith("/") && url.origin !== window.location.origin) {
                return "";
            }

            return url.href;
        } catch {
            return "";
        }
    }

    function renderProducts() {
        const search = $("#productSearch").value.trim().toLowerCase();
        const category = $("#categoryFilter").value;
        const status = $("#statusFilter").value;

        const ordered = [...state.products].sort((a, b) =>
            Number(a.sort_order) - Number(b.sort_order) || Number(a.id) - Number(b.id)
        );

        const filtered = ordered.filter(product => {
            const matchesSearch = `${product.name} ${product.description || ""} ${JSON.stringify(product.translations || {})}`
                .toLowerCase().includes(search);
            const matchesCategory = category === "all" || String(product.category_id) === category;
            const matchesStatus = status === "all"
                || (status === "active" ? Boolean(product.is_available) : !product.is_available);
            return matchesSearch && matchesCategory && matchesStatus;
        });

        $("#productResultCount").textContent = `${filtered.length} ${filtered.length === 1 ? "item" : "items"}`;
        $("#productsEmpty").hidden = filtered.length !== 0;

        $("#productsTable").innerHTML = filtered.map(product => {
            const position = ordered.findIndex(item => Number(item.id) === Number(product.id));
            const description = product.description
                || Object.values(product.translations || {}).find(Boolean)
                || "No description";

            return `
                <tr>
                    <td><div class="table-product">
                        ${productThumb(product)}
                        <div><strong>${escapeHTML(product.name)}</strong>
                        <small>${escapeHTML(description)}</small></div>
                    </div></td>
                    <td>${escapeHTML(categoryName(product.category_id))}</td>
                    <td><strong>${new Intl.NumberFormat("en-IE", {
                        style: "currency", currency: "EUR"
                    }).format(Number(product.price) || 0)}</strong></td>
                    <td><span class="status-pill ${product.is_available ? "active" : "inactive"}">
                        ${product.is_available ? "Active" : "Unavailable"}
                    </span></td>
                    <td><div class="row-actions">
                        <button class="row-action" data-move-product="${product.id}" data-direction="up"
                            title="Move up" ${position === 0 ? "disabled" : ""}>↑</button>
                        <button class="row-action" data-move-product="${product.id}" data-direction="down"
                            title="Move down" ${position === ordered.length - 1 ? "disabled" : ""}>↓</button>
                        <button class="row-action" data-edit-product="${product.id}" title="Edit item"><i data-lucide="pencil"></i></button>
                        <button class="row-action" data-duplicate-product="${product.id}" title="Duplicate item"><i data-lucide="copy"></i></button>
                        <button class="row-action" data-toggle-product="${product.id}" title="Toggle availability"><i data-lucide="${product.is_available ? "eye-off" : "eye"}"></i></button>
                        <button class="row-action delete" data-delete-product="${product.id}" title="Delete item"><i data-lucide="trash-2"></i></button>
                    </div></td>
                </tr>
            `;
        }).join("");

        if (window.lucide) window.lucide.createIcons();
    }

    function renderRecent() {
        const recent = [...state.products]
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .slice(0, 4);

        $("#recentProducts").innerHTML = recent.length ? recent.map(product => `
            <div class="recent-row">
                ${productThumb(product)}
                <div class="recent-meta">
                    <strong>${escapeHTML(product.name)}</strong>
                    <span>${escapeHTML(categoryName(product.category_id))}</span>
                </div>
                <span class="recent-price">${Number(product.price).toFixed(2)} €</span>
            </div>
        `).join("") : '<div class="empty-state"><strong>No items yet</strong><p>Add your first menu item.</p></div>';
    }

    function renderCategories() {
        $("#categoryGrid").innerHTML = state.categories.length
            ? state.categories.map((category, index) => {
                const count = state.products.filter(product =>
                    Number(product.category_id) === Number(category.id)).length;

                return `
                    <article class="category-card">
                        <div class="category-card-top">
                            <span class="category-symbol"><i data-lucide="folder"></i></span>
                            <span class="nav-count">${count} ${count === 1 ? "item" : "items"}</span>
                        </div>
                        <h3>${escapeHTML(category.name)}</h3>
                        <p>${category.is_active ? "Visible on public menu" : "Hidden from public menu"}</p>
                        <div class="category-card-actions">
                            <button type="button" data-move-category="${category.id}" data-direction="up"
                                ${index === 0 ? "disabled" : ""}>↑</button>
                            <button type="button" data-move-category="${category.id}" data-direction="down"
                                ${index === state.categories.length - 1 ? "disabled" : ""}>↓</button>
                            <button type="button" data-toggle-category="${category.id}">
                                ${category.is_active ? "Hide" : "Show"}
                            </button>
                            <button type="button" data-edit-category="${category.id}">
                                <i data-lucide="pencil"></i> Rename
                            </button>
                            <button type="button" data-delete-category="${category.id}">
                                <i data-lucide="trash-2"></i> Delete
                            </button>
                        </div>
                    </article>`;
            }).join("")
            : '<div class="panel empty-state"><strong>No categories yet</strong><p>Create your first category.</p></div>';

        if (window.lucide) window.lucide.createIcons();
    }

    function renderSettings() {
        const restaurant = state.restaurant || {};
        $("#settingName").value = restaurant.name || "";
        $("#settingEmail").value = restaurant.email || "";
        $("#settingPhone").value = restaurant.phone || "";
        $("#settingDescription").value = restaurant.description || "";
        $("#settingAddress").value = restaurant.address || "";
        $("#settingWebsite").value = restaurant.website || "";
        $("#sidebarRestaurantName").textContent = restaurant.name || "Your Restaurant";
        $(".restaurant-avatar").textContent = (restaurant.name || "R").trim().charAt(0).toUpperCase();
    }

    function renderRestaurantSwitcher() {
        const holder = $(".restaurant-switch");
        if (!holder) return;

        if (state.restaurants.length <= 1) {
            holder.innerHTML = `
                <div class="restaurant-avatar">${escapeHTML((state.restaurant?.name || "R").charAt(0))}</div>
                <div class="restaurant-info">
                    <strong>${escapeHTML(state.restaurant?.name || "No restaurant")}</strong>
                    <span>${escapeHTML(state.user?.email || "Restaurant account")}</span>
                </div>`;
        } else {
            holder.innerHTML = `
                <div class="restaurant-avatar">R</div>
                <div class="restaurant-info">
                    <strong>Choose restaurant</strong>
                    <select class="qmf-restaurant-select" id="qmfRestaurantSelect">
                        ${state.restaurants.filter(item => item.status === "active").map(item =>
                            `<option value="${item.id}" ${Number(item.id) === Number(state.restaurant?.id) ? "selected" : ""}>
                                ${escapeHTML(item.name)}
                            </option>`
                        ).join("")}
                    </select>
                </div>`;

            $("#qmfRestaurantSelect").addEventListener("change", async event => {
                try {
                    state.restaurant = state.restaurants.find(item =>
                        Number(item.id) === Number(event.target.value));
                    await loadRestaurantData();
                } catch (error) {
                    toast(error.message);
                }
            });
        }

        holder.insertAdjacentHTML("beforeend", `
            <div class="qmf-restaurant-actions">
                <button type="button" id="qmfAddRestaurant">+ Add restaurant</button>
                ${state.restaurant ? `
                    <button type="button" class="danger" id="qmfArchiveRestaurant">
                        Archive current
                    </button>` : ""}
            </div>
        `);

        $("#qmfAddRestaurant").addEventListener("click", createRestaurant);

        const archiveButton = $("#qmfArchiveRestaurant");
        if (archiveButton) {
            archiveButton.addEventListener("click", archiveRestaurant);
        }

        const account = $(".account-row");
        if (account) {
            account.innerHTML = `
                <div class="account-avatar">${escapeHTML((state.user?.name || "U").charAt(0).toUpperCase())}</div>
                <div><strong>${escapeHTML(state.user?.name || "User")}</strong>
                <span>${escapeHTML(state.user?.email || "")}</span></div>
                <div class="qmf-account-actions-inline">
                    <button type="button" class="qmf-account-button" id="qmfAccountSettings">Account</button>
                    <button type="button" class="qmf-account-button" id="qmfLogout">Sign out</button>
                </div>`;
            $("#qmfLogout").addEventListener("click", logout);
            $("#qmfAccountSettings").addEventListener("click", openAccountSettings);
        }

        const status = $(".demo-status");
        if (status) {
            status.innerHTML = "<span></span> CONNECTED";
            status.title = "Connected to QMenuFy API";
        }

        const notice = $(".notice-banner");
        if (notice) {
            notice.innerHTML = `
                <span class="notice-icon"><i data-lucide="cloud-check"></i></span>
                <div><strong>Live database connection</strong>
                <p>Your menu changes are synchronized with the QMenuFy backend.</p></div>`;
        }

        const publicLink = $(".sidebar-public-link");
        if (publicLink && state.restaurant?.slug) {
            publicLink.href = `../${encodeURIComponent(state.restaurant.slug)}`;
        }

        if (window.lucide) window.lucide.createIcons();
    }

    function closeAccountSettings() {
        const modal = $("#qmfAccountModal");
        if (modal) modal.remove();
    }

    function openAccountSettings() {
        closeAccountSettings();

        const modal = document.createElement("div");
        modal.id = "qmfAccountModal";
        modal.className = "qmf-account-modal";
        modal.innerHTML = `
            <section class="qmf-account-card" role="dialog"
                aria-modal="true" aria-labelledby="qmfAccountTitle">
                <h2 id="qmfAccountTitle">Account settings</h2>
                <p>Manage your QMenuFy account details and password.</p>

                <form id="qmfProfileForm">
                    <label for="qmfProfileName">Your name</label>
                    <input id="qmfProfileName" name="name" type="text"
                        minlength="2" maxlength="120" required
                        value="${escapeHTML(state.user?.name || "")}">
                    <label for="qmfProfileEmail">Email address</label>
                    <input id="qmfProfileEmail" type="email"
                        value="${escapeHTML(state.user?.email || "")}" disabled>
                    <label for="qmfProfileCurrentPassword">Current password</label>
                    <input id="qmfProfileCurrentPassword" name="current_password"
                        type="password" autocomplete="current-password"
                        maxlength="72" required>
                    <div class="qmf-account-actions">
                        <button type="button" class="qmf-account-secondary"
                            id="qmfAccountClose">Close</button>
                        <button type="submit" id="qmfProfileSave">Save profile</button>
                    </div>
                </form>

                <form id="qmfPasswordForm" class="qmf-account-section">
                    <h3>Change password</h3>
                    <label for="qmfPasswordCurrent">Current password</label>
                    <input id="qmfPasswordCurrent" name="current_password"
                        type="password" autocomplete="current-password"
                        maxlength="72" required>
                    <label for="qmfPasswordNew">New password</label>
                    <input id="qmfPasswordNew" name="new_password"
                        type="password" autocomplete="new-password"
                        minlength="12" maxlength="72" required>
                    <label for="qmfPasswordConfirm">Confirm new password</label>
                    <input id="qmfPasswordConfirm" type="password"
                        autocomplete="new-password" minlength="12"
                        maxlength="72" required>
                    <div class="qmf-account-actions">
                        <button type="submit" id="qmfPasswordSave">Change password</button>
                    </div>
                </form>
                <div class="qmf-login-error" id="qmfAccountError"
                    role="status" aria-live="polite"></div>
            </section>
        `;

        document.body.appendChild(modal);

        $("#qmfAccountClose").addEventListener("click", closeAccountSettings);
        modal.addEventListener("click", event => {
            if (event.target === modal) closeAccountSettings();
        });

        $("#qmfProfileForm").addEventListener("submit", saveAccountProfile);
        $("#qmfPasswordForm").addEventListener("submit", changeAccountPassword);

        $("#qmfProfileName").focus();
    }

    async function saveAccountProfile(event) {
        event.preventDefault();

        const form = event.currentTarget;
        const button = $("#qmfProfileSave");
        const error = $("#qmfAccountError");
        const name = $("#qmfProfileName").value.trim();
        const currentPassword = $("#qmfProfileCurrentPassword").value;

        button.disabled = true;
        error.textContent = "";

        try {
            const result = await request("/auth/profile.php", {
                method: "PATCH",
                csrf: true,
                body: {
                    name,
                    current_password: currentPassword
                }
            });

            state.user = { ...state.user, ...result.user };

            const account = $(".account-row");
            if (account) {
                const avatar = $(".account-avatar", account);
                const strong = $("strong", account);
                if (avatar) avatar.textContent = name.charAt(0).toUpperCase();
                if (strong) strong.textContent = name;
            }

            $("#qmfProfileCurrentPassword").value = "";
            toast("Account profile updated.");
            closeAccountSettings();
        } catch (exception) {
            error.textContent = exception.message;
        } finally {
            if (button.isConnected) button.disabled = false;
        }
    }

    async function changeAccountPassword(event) {
        event.preventDefault();

        const button = $("#qmfPasswordSave");
        const error = $("#qmfAccountError");
        const currentPassword = $("#qmfPasswordCurrent").value;
        const newPassword = $("#qmfPasswordNew").value;
        const confirmation = $("#qmfPasswordConfirm").value;

        error.textContent = "";

        if (newPassword !== confirmation) {
            error.textContent = "New passwords do not match.";
            return;
        }

        if (newPassword.length < 12) {
            error.textContent = "New password must contain at least 12 characters.";
            return;
        }

        button.disabled = true;

        try {
            const result = await request("/auth/password.php", {
                method: "POST",
                csrf: true,
                body: {
                    current_password: currentPassword,
                    new_password: newPassword
                }
            });

            if (result.csrf_token) state.csrf = result.csrf_token;

            closeAccountSettings();
            toast("Password changed successfully.");
        } catch (exception) {
            error.textContent = exception.message;
        } finally {
            if (button.isConnected) button.disabled = false;
        }
    }

    async function createRestaurant() {
        const name = prompt("Enter the new restaurant name:");
        if (name === null || !name.trim()) return;

        try {
            const result = await request("/restaurants/", {
                method: "POST",
                csrf: true,
                body: { name: name.trim() }
            });

            state.restaurant = result.restaurant;
            await loadRestaurants();
            toast("Restaurant created successfully.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function archiveRestaurant() {
        const restaurant = state.restaurant;
        if (!restaurant) return;

        const confirmed = confirm(
            `Archive "${restaurant.name}"? Its data will be preserved, but its public menu will become unavailable.`
        );

        if (!confirmed) return;

        try {
            await request(
                `/restaurants/item.php?id=${encodeURIComponent(restaurant.id)}`,
                { method: "DELETE", csrf: true }
            );

            state.restaurant = null;
            await loadRestaurants();
            toast("Restaurant archived.");
        } catch (error) {
            toast(error.message);
        }
    }

    function renderSetupGuide() {
        const dashboard = $("#view-dashboard");
        if (!dashboard || !state.restaurant) return;

        let guide = $("#qmfSetupGuide");

        if (!guide) {
            guide = document.createElement("section");
            guide.id = "qmfSetupGuide";
            guide.className = "qmf-setup-guide";
            guide.setAttribute("aria-labelledby", "qmfSetupTitle");

            const heading = dashboard.querySelector(".page-heading");
            if (heading) {
                heading.insertAdjacentElement("afterend", guide);
            } else {
                dashboard.prepend(guide);
            }
        }

        const restaurant = state.restaurant;
        const activeCategories = state.categories.filter(item =>
            Boolean(item.is_active)
        );
        const activeProducts = state.products.filter(item =>
            Boolean(item.is_available)
        );
        const productsWithImages = state.products.filter(item =>
            typeof item.image_url === "string" && item.image_url.trim() !== ""
        );

        const checks = [
            {
                label: "Restaurant name",
                detail: "Your restaurant has a public identity.",
                done: Boolean(restaurant.name && restaurant.name.trim().length >= 2),
                view: "settings",
                action: "Edit profile"
            },
            {
                label: "Restaurant description",
                detail: "Tell customers about your restaurant.",
                done: Boolean(restaurant.description && restaurant.description.trim()),
                view: "settings",
                action: "Add description"
            },
            {
                label: "Contact information",
                detail: "Add an email address or phone number.",
                done: Boolean(
                    (restaurant.email && restaurant.email.trim())
                    || (restaurant.phone && restaurant.phone.trim())
                ),
                view: "settings",
                action: "Add contact"
            },
            {
                label: "Menu category",
                detail: "At least one visible category is needed.",
                done: activeCategories.length > 0,
                view: "categories",
                action: "Manage categories"
            },
            {
                label: "Available menu item",
                detail: "Add at least one item customers can order.",
                done: activeProducts.length > 0,
                view: "products",
                action: "Manage menu"
            },
            {
                label: "Product photography",
                detail: "Add an image to at least one menu item.",
                done: productsWithImages.length > 0,
                view: "products",
                action: "Add images"
            }
        ];

        const completed = checks.filter(item => item.done).length;
        const percentage = Math.round((completed / checks.length) * 100);

        guide.innerHTML = `
            <div class="qmf-setup-head">
                <div>
                    <h2 id="qmfSetupTitle">Restaurant setup</h2>
                    <p>Complete these steps to improve your public menu.</p>
                </div>
                <div class="qmf-setup-score" aria-label="${percentage}% complete">
                    ${percentage}%
                    <small>${completed} of ${checks.length} completed</small>
                </div>
            </div>
            <div class="qmf-setup-track"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="${checks.length}"
                aria-valuenow="${completed}"
                aria-label="Restaurant setup progress">
                <div class="qmf-setup-fill" style="width:${percentage}%"></div>
            </div>
            <div class="qmf-setup-list">
                ${checks.map(item => `
                    <div class="qmf-setup-item ${item.done ? "done" : ""}">
                        <span class="qmf-setup-mark" aria-hidden="true">
                            ${item.done ? "✓" : "○"}
                        </span>
                        <span class="qmf-setup-copy">
                            <strong>${escapeHTML(item.label)}</strong>
                            <small>${escapeHTML(item.detail)}</small>
                        </span>
                        ${item.done
                            ? '<span class="qmf-setup-action">Completed</span>'
                            : `<button type="button" class="qmf-setup-action"
                                data-setup-view="${escapeHTML(item.view)}">
                                ${escapeHTML(item.action)}
                              </button>`}
                    </div>
                `).join("")}
            </div>
            ${completed === checks.length
                ? '<p class="qmf-setup-complete">✓ Your restaurant setup checklist is complete.</p>'
                : ""}
        `;
    }

    function renderAll() {
        renderStats();
        renderRecent();
        renderCategoryOptions();
        renderProducts();
        renderCategories();
        renderSettings();
        renderSetupGuide();
        renderRestaurantSwitcher();
    }

    function openProductModal(product = null) {
        if (!state.categories.length) {
            showView("categories");
            toast("Create a category before adding menu items.");
            return;
        }

        $("#productForm").reset();
        $("#productId").value = product?.id || "";
        $("#modalTitle").textContent = product ? "Edit menu item" : "Add menu item";
        $("#productName").value = product?.name || "";
        $("#productCategory").value = product?.category_id || state.categories[0].id;
        $("#productPrice").value = product?.price ?? "";
        const currentImage = product?.image_url || "";
        $("#productImage").value = currentImage.startsWith("/")
            ? ""
            : currentImage;
        $("#productImageFile").value = "";

        const preview = $("#productImagePreview");
        const previewImage = $("#productImagePreviewImg");
        const previewStatus = $("#productImagePreviewStatus");
        const previewUrl = safeImage(currentImage);

        preview.hidden = !previewUrl;
        previewImage.hidden = !previewUrl;
        previewImage.src = previewUrl;
        previewStatus.textContent = previewUrl ? "Current product image" : "";

        const translations = product?.translations || {};
        for (const locale of ["sq", "en", "tr", "de"]) {
            const suffix = locale[0].toUpperCase() + locale.slice(1);
            $(`#productDescription${suffix}`).value = translations[locale] || "";
        }

        $("#productAvailable").checked = product ? Boolean(product.is_available) : true;
        $("#productModal").hidden = false;
        document.body.style.overflow = "hidden";
        $("#productName").focus();
    }

    function closeProductModal() {
        $("#productModal").hidden = true;
        document.body.style.overflow = "";
    }

    async function uploadProductImage(productId, file) {
        const formData = new FormData();
        formData.append("product_id", String(productId));
        formData.append("image", file);

        const response = await fetch(`${API}/products/upload-image.php`, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Accept": "application/json",
                "X-CSRF-Token": state.csrf
            },
            body: formData
        });

        let result;
        try {
            result = await response.json();
        } catch {
            throw new Error(`Image upload returned an invalid response (${response.status}).`);
        }

        if (!response.ok || result.success !== true) {
            throw new Error(result.error?.message || `Image upload failed (${response.status}).`);
        }

        return result.data || {};
    }

    async function removeProductImage() {
        const id = $("#productId").value;

        if (!id) {
            $("#productImage").value = "";
            $("#productImageFile").value = "";
            $("#productImagePreview").hidden = true;
            $("#productImagePreviewImg").hidden = true;
            return;
        }

        if (!confirm("Remove this product image?")) return;

        try {
            const formData = new FormData();
            formData.append("product_id", id);
            formData.append("remove", "1");

            const response = await fetch(`${API}/products/upload-image.php`, {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json",
                    "X-CSRF-Token": state.csrf
                },
                body: formData
            });

            const result = await response.json();

            if (!response.ok || result.success !== true) {
                throw new Error(result.error?.message || "Could not remove product image.");
            }

            $("#productImage").value = "";
            $("#productImageFile").value = "";
            $("#productImagePreview").hidden = true;
            $("#productImagePreviewImg").hidden = true;

            await loadRestaurantData();
            toast("Product image removed.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function saveProduct(event) {
        event.preventDefault();

        const id = $("#productId").value;
        const existing = id
            ? state.products.find(item => Number(item.id) === Number(id))
            : null;

        const translations = {};

        for (const locale of ["sq", "en", "tr", "de"]) {
            const suffix = locale[0].toUpperCase() + locale.slice(1);
            const value = $(`#productDescription${suffix}`).value.trim();
            if (value) translations[locale] = value;
        }

        const payload = {
            category_id: Number($("#productCategory").value),
            name: $("#productName").value.trim(),
            description: translations.sq || translations.en || null,
            price: $("#productPrice").value,
            image_url: $("#productImage").value.trim() || existing?.image_url || null,
            is_available: $("#productAvailable").checked,
            translations
        };

        if (!payload.name || !payload.category_id) {
            toast("Enter a product name and select a category.");
            return;
        }

        const imageFile = $("#productImageFile").files[0] || null;

        try {
            let productId = id;

            if (id) {
                await request(`/products/item.php?id=${encodeURIComponent(id)}`, {
                    method: "PATCH", csrf: true, body: payload
                });
            } else {
                const result = await request("/products/", {
                    method: "POST", csrf: true,
                    body: { restaurant_id: Number(state.restaurant.id), ...payload }
                });
                productId = result.product.id;
            }

            if (imageFile) {
                await uploadProductImage(productId, imageFile);
            }

            closeProductModal();
            await loadRestaurantData();
            toast(id ? "Menu item updated." : "Menu item added.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function moveProduct(id, direction) {
        const ordered = [...state.products].sort((a, b) =>
            Number(a.sort_order) - Number(b.sort_order) || Number(a.id) - Number(b.id)
        );

        const index = ordered.findIndex(item => Number(item.id) === Number(id));
        const target = direction === "up" ? index - 1 : index + 1;

        if (index < 0 || target < 0 || target >= ordered.length) return;

        [ordered[index], ordered[target]] = [ordered[target], ordered[index]];

        try {
            await request("/products/reorder.php", {
                method: "POST",
                csrf: true,
                body: {
                    restaurant_id: Number(state.restaurant.id),
                    product_ids: ordered.map(item => Number(item.id))
                }
            });

            await loadRestaurantData();
            toast("Product order updated.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function deleteProduct(id) {
        const product = state.products.find(item => Number(item.id) === Number(id));
        if (!product || !confirm(`Delete "${product.name}"? This cannot be undone.`)) return;

        try {
            await request(`/products/item.php?id=${id}`, { method: "DELETE", csrf: true });
            await loadRestaurantData();
            toast("Product deleted.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function toggleProduct(id) {
        const product = state.products.find(item => Number(item.id) === Number(id));
        if (!product) return;

        try {
            await request(`/products/item.php?id=${id}`, {
                method: "PATCH",
                csrf: true,
                body: { is_available: !product.is_available }
            });
            await loadRestaurantData();
            toast("Product availability updated.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function duplicateProduct(id) {
        const product = state.products.find(item => Number(item.id) === Number(id));
        if (!product) return;

        try {
            await request("/products/", {
                method: "POST",
                csrf: true,
                body: {
                    restaurant_id: Number(state.restaurant.id),
                    category_id: Number(product.category_id),
                    name: `${product.name} (Copy)`,
                    description: product.description,
                    price: product.price,
                    image_url: product.image_url,
                    is_available: product.is_available,
                    translations: product.translations || {}
                }
            });
            await loadRestaurantData();
            toast("Product duplicated.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function addCategory(event) {
        event.preventDefault();
        const name = $("#newCategoryName").value.trim();
        if (!name) return;

        try {
            await request("/categories/", {
                method: "POST",
                csrf: true,
                body: { restaurant_id: Number(state.restaurant.id), name }
            });
            $("#newCategoryName").value = "";
            await loadRestaurantData();
            toast("Category created.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function moveCategory(id, direction) {
        const ordered = [...state.categories].sort((a, b) =>
            Number(a.sort_order) - Number(b.sort_order) || Number(a.id) - Number(b.id)
        );

        const index = ordered.findIndex(item => Number(item.id) === Number(id));
        const target = direction === "up" ? index - 1 : index + 1;

        if (index < 0 || target < 0 || target >= ordered.length) return;

        [ordered[index], ordered[target]] = [ordered[target], ordered[index]];

        try {
            await request("/categories/reorder.php", {
                method: "POST",
                csrf: true,
                body: {
                    restaurant_id: Number(state.restaurant.id),
                    category_ids: ordered.map(item => Number(item.id))
                }
            });

            await loadRestaurantData();
            toast("Category order updated.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function toggleCategory(id) {
        const category = state.categories.find(item => Number(item.id) === Number(id));
        if (!category) return;

        try {
            await request(`/categories/item.php?id=${encodeURIComponent(id)}`, {
                method: "PATCH",
                csrf: true,
                body: { is_active: !category.is_active }
            });

            await loadRestaurantData();
            toast(category.is_active ? "Category hidden from public menu." : "Category is visible on public menu.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function renameCategory(id) {
        const category = state.categories.find(item => Number(item.id) === Number(id));
        if (!category) return;

        const name = prompt("Enter the new category name:", category.name);
        if (name === null) return;
        if (!name.trim()) return toast("Category name cannot be empty.");

        try {
            await request(`/categories/item.php?id=${id}`, {
                method: "PATCH", csrf: true, body: { name: name.trim() }
            });
            await loadRestaurantData();
            toast("Category renamed.");
        } catch (error) {
            toast(error.message);
        }
    }

    async function deleteCategory(id) {
        const category = state.categories.find(item => Number(item.id) === Number(id));
        if (!category || !confirm(`Delete the "${category.name}" category?`)) return;

        try {
            await request(`/categories/item.php?id=${id}`, {
                method: "DELETE", csrf: true
            });
            await loadRestaurantData();
            toast("Category deleted.");
        } catch (error) {
            toast(error.message);
        }
    }

    function getRestaurantMenuUrl() {
        const slug = state.restaurant?.slug;

        if (!slug) {
            throw new Error("This restaurant does not have a public URL yet.");
        }

        return new URL(`/${encodeURIComponent(slug)}`, window.location.origin).href;
    }

    function renderQR() {
        const preview = $("#qrPreview");
        const menuUrl = $("#menuUrl");

        if (!preview || !menuUrl) return;

        if (!state.restaurant?.slug) {
            preview.innerHTML = '<div class="qr-placeholder"><i data-lucide="alert-circle"></i><span>Restaurant URL unavailable</span></div>';
            menuUrl.value = "";
            toast("A public restaurant URL is not available.");
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        if (!window.QRCode) {
            preview.innerHTML = '<div class="qr-placeholder"><i data-lucide="alert-circle"></i><span>QR library could not load</span></div>';
            toast("QR code library is unavailable. Check your internet connection.");
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        const url = getRestaurantMenuUrl();
        menuUrl.value = url;
        preview.innerHTML = "";

        new QRCode(preview, {
            text: url,
            width: 220,
            height: 220,
            colorDark: "#111111",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
    }

    function getQRImageData() {
        const preview = $("#qrPreview");
        const canvas = preview?.querySelector("canvas");

        if (canvas) {
            return canvas.toDataURL("image/png");
        }

        const image = preview?.querySelector("img");

        if (image?.src?.startsWith("data:image/")) {
            return image.src;
        }

        throw new Error("QR code is not ready yet. Open the QR code page again.");
    }

    async function copyMenuUrl() {
        const url = $("#menuUrl")?.value;

        if (!url) {
            toast("There is no restaurant URL to copy.");
            return;
        }

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(url);
            } else {
                const input = $("#menuUrl");
                input.focus();
                input.select();

                if (!document.execCommand("copy")) {
                    throw new Error("Copy command was rejected.");
                }

                input.setSelectionRange(0, 0);
            }

            toast("Restaurant URL copied.");
        } catch (error) {
            toast("Could not copy the URL. Select and copy it manually.");
        }
    }

    function downloadRestaurantQR() {
        try {
            const imageData = getQRImageData();
            const link = document.createElement("a");
            const slug = state.restaurant?.slug || "restaurant";

            link.href = imageData;
            link.download = `${slug}-qrcode.png`;
            document.body.appendChild(link);
            link.click();
            link.remove();

            toast("QR code PNG downloaded.");
        } catch (error) {
            toast(error.message);
        }
    }

    function printRestaurantQR() {
        let imageData;

        try {
            imageData = getQRImageData();
        } catch (error) {
            toast(error.message);
            return;
        }

        const restaurantName = escapeHTML(state.restaurant?.name || "Restaurant");
        const url = escapeHTML($("#menuUrl")?.value || "");

        const printWindow = window.open("", "_blank", "width=600,height=700");

        if (!printWindow) {
            toast("Allow pop-ups to print the QR code.");
            return;
        }

        printWindow.document.open();
        printWindow.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${restaurantName} — QR Menu</title>
<style>
    * { box-sizing: border-box; }
    body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: Arial, sans-serif;
        color: #111;
        text-align: center;
    }
    main { width: 100%; padding: 35px; }
    h1 { font-size: 28px; margin: 0 0 12px; }
    p { font-size: 14px; overflow-wrap: anywhere; }
    img { width: 280px; height: 280px; max-width: 80vw; object-fit: contain; }
    @media print {
        body { min-height: auto; }
        main { padding: 15mm; }
    }
</style>
</head>
<body>
<main>
    <h1>${restaurantName}</h1>
    <img src="${imageData}" alt="Restaurant menu QR code">
    <p>Scan to view our menu</p>
    <p>${url}</p>
</main>
</body>
</html>`);
        printWindow.document.close();

        // The QR image is embedded as a data URL.
        // Trigger printing only once after the document has rendered.
        setTimeout(() => {
            if (!printWindow.closed) {
                printWindow.focus();
                printWindow.print();
            }
        }, 500);
    }

    async function saveSettings(event) {
        event.preventDefault();

        if (!state.restaurant?.id) {
            toast("Select a restaurant before saving its profile.");
            return;
        }

        const payload = {
            name: $("#settingName").value.trim(),
            email: $("#settingEmail").value.trim() || null,
            phone: $("#settingPhone").value.trim() || null,
            description: $("#settingDescription").value.trim() || null,
            address: $("#settingAddress").value.trim() || null,
            website: $("#settingWebsite").value.trim() || null
        };

        if (payload.name.length < 2) {
            toast("Restaurant name must contain at least 2 characters.");
            return;
        }

        if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
            toast("Enter a valid contact email address.");
            return;
        }

        if (payload.website) {
            try {
                const website = new URL(payload.website);
                if (!["http:", "https:"].includes(website.protocol)) {
                    throw new Error("Invalid protocol");
                }
            } catch {
                toast("Website must be a valid HTTP or HTTPS URL.");
                return;
            }
        }

        const submitButton = $("#settingsForm button[type='submit']");
        submitButton.disabled = true;

        try {
            await request(`/restaurants/item.php?id=${encodeURIComponent(state.restaurant.id)}`, {
                method: "PATCH",
                csrf: true,
                body: payload
            });

            await loadRestaurants();

            $("#settingsMessage").textContent = "Changes saved successfully.";
            toast("Restaurant profile saved.");
        } catch (error) {
            $("#settingsMessage").textContent = error.message;
            toast(error.message);
        } finally {
            submitButton.disabled = false;
        }
    }

    async function logout() {
        try {
            await request("/auth/logout.php", { method: "POST", csrf: true });
        } catch (error) {
            console.warn("Logout request:", error.message);
        }

        state.user = null;
        state.restaurant = null;
        state.csrf = "";
        state.products = [];
        state.categories = [];
        showLogin("You have signed out.");
    }

    function showView(name) {
        const target = $(`#view-${name}`);
        if (!target) return;

        $$(".view").forEach(view => view.classList.toggle("active", view === target));
        $$(".nav-item").forEach(button =>
            button.classList.toggle("active", button.dataset.view === name));

        const activeButton = $(`.nav-item[data-view="${name}"]`);
        $("#breadcrumbTitle").textContent =
            activeButton?.querySelector("span")?.textContent || "Overview";

        $("#sidebar").classList.remove("open");
        if (name === "qr") {
            renderQR();
        }
    }

    function bindEvents() {
        // Capture handlers prevent the old localStorage demo handlers from running.
        $("#productForm").addEventListener("submit", event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            saveProduct(event);
        }, true);

        $("#categoryForm").addEventListener("submit", event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            addCategory(event);
        }, true);

        $("#settingsForm").addEventListener("submit", event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            saveSettings(event);
        }, true);

        $("#productsTable").addEventListener("click", event => {
            const edit = event.target.closest("[data-edit-product]");
            const duplicate = event.target.closest("[data-duplicate-product]");
            const remove = event.target.closest("[data-delete-product]");
            const toggle = event.target.closest("[data-toggle-product]");
            const move = event.target.closest("[data-move-product]");

            if (!edit && !duplicate && !remove && !toggle && !move) return;
            event.preventDefault();
            event.stopImmediatePropagation();

            if (edit) {
                const product = state.products.find(item =>
                    Number(item.id) === Number(edit.dataset.editProduct));
                openProductModal(product);
            }
            if (duplicate) duplicateProduct(duplicate.dataset.duplicateProduct);
            if (remove) deleteProduct(remove.dataset.deleteProduct);
            if (toggle) toggleProduct(toggle.dataset.toggleProduct);
            if (move) moveProduct(move.dataset.moveProduct, move.dataset.direction);
        }, true);

        $("#categoryGrid").addEventListener("click", event => {
            const edit = event.target.closest("[data-edit-category]");
            const remove = event.target.closest("[data-delete-category]");
            const move = event.target.closest("[data-move-category]");
            const toggle = event.target.closest("[data-toggle-category]");
            if (!edit && !remove && !move && !toggle) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (edit) renameCategory(edit.dataset.editCategory);
            if (remove) deleteCategory(remove.dataset.deleteCategory);
            if (move) moveCategory(move.dataset.moveCategory, move.dataset.direction);
            if (toggle) toggleCategory(toggle.dataset.toggleCategory);
        }, true);

        $("#productSearch").addEventListener("input", renderProducts);
        $("#categoryFilter").addEventListener("change", renderProducts);
        $("#statusFilter").addEventListener("change", renderProducts);

        $("#closeModal").addEventListener("click", closeProductModal, true);
        $("#cancelModal").addEventListener("click", closeProductModal, true);

        $("#productImageFile").addEventListener("change", event => {
            const file = event.target.files[0];
            if (!file) return;

            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                event.target.value = "";
                toast("Only JPEG, PNG and WebP images are allowed.");
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                event.target.value = "";
                toast("Image must be smaller than 5 MB.");
                return;
            }

            const preview = $("#productImagePreview");
            const image = $("#productImagePreviewImg");

            image.src = URL.createObjectURL(file);
            image.hidden = false;
            preview.hidden = false;
            $("#productImagePreviewStatus").textContent = "Selected image — upload will start when you save.";
        });

        $("#productImageRemove").addEventListener("click", removeProductImage);

        $("#copyUrlButton").addEventListener("click", event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            copyMenuUrl();
        }, true);

        $("#downloadQRButton").addEventListener("click", event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            downloadRestaurantQR();
        }, true);

        $("#printQRButton").addEventListener("click", event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            printRestaurantQR();
        }, true);

        $("#productModal").addEventListener("click", event => {
            if (event.target === $("#productModal")) closeProductModal();
        }, true);

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !$("#productModal").hidden) closeProductModal();
        });

        $$(".nav-item").forEach(button => {
            button.addEventListener("click", event => {
                event.stopImmediatePropagation();
                showView(button.dataset.view);
            }, true);
        });

        $$("[data-view-link]").forEach(button => {
            button.addEventListener("click", event => {
                event.stopImmediatePropagation();
                showView(button.dataset.viewLink);
            }, true);
        });

        $$("[data-action='add-product']").forEach(button => {
            button.addEventListener("click", event => {
                event.stopImmediatePropagation();
                openProductModal();
            }, true);
        });

        $("#view-dashboard").addEventListener("click", event => {
            const action = event.target.closest("[data-setup-view]");
            if (!action) return;

            event.preventDefault();
            showView(action.dataset.setupView);
        });

        $("#sidebarToggle").addEventListener("click", () =>
            $("#sidebar").classList.toggle("open"));

        $("#previewButton").addEventListener("click", event => {
            event.stopImmediatePropagation();
            const url = state.restaurant?.slug
                ? `../${encodeURIComponent(state.restaurant.slug)}`
                : "../menu.html";
            window.open(url, "_blank", "noopener");
        }, true);
    }

    async function initializeAuthenticatedPanel() {
        hideLogin();

        try {
            await loadRestaurants();
            if (!state.restaurant) {
                toast("This account has no active restaurant.");
            }
        } catch (error) {
            toast(error.message);
            if (error.message.includes("Authentication required")) {
                showLogin("Please sign in to continue.");
            }
        }
    }

    async function start() {
        injectStyles();
        bindEvents();

        // Never show demo records as if they were live server data.
        document.querySelector(".content-area").classList.add("qmf-loading");

        try {
            const authenticated = await initializeSession();

            if (!authenticated) {
                showLogin();
                return;
            }

            await initializeAuthenticatedPanel();
        } catch (error) {
            showLogin(error.message);
        } finally {
            document.querySelector(".content-area").classList.remove("qmf-loading");
        }
    }

    start();
})();
