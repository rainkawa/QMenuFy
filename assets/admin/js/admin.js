(() => {
    "use strict";

    const STORAGE_KEY = "qmenufy-menu-data-v1";
    const LEGACY_STORAGE_KEY = "qmenufy-admin-demo-v1";

    const defaultData = {
        restaurant: {
            name: "Bella Restaurant",
            phone: "",
            description: "Fresh ingredients. Traditional recipes. Unforgettable taste.",
            address: "",
            website: "",
            language1: "sq",
            language2: "en"
        },
        categories: [
            { id: "cat-pizza", name: "Pizza" },
            { id: "cat-pasta", name: "Pasta" },
            { id: "cat-salads", name: "Salads" },
            { id: "cat-desserts", name: "Desserts" },
            { id: "cat-drinks", name: "Drinks" }
        ],
        products: [
            { id: "p-1", name: "Margherita Pizza", category: "cat-pizza", price: 10.50, description: "Tomato sauce, mozzarella, fresh basil and extra virgin olive oil.", image: "", active: true, createdAt: 5 },
            { id: "p-2", name: "Pasta Carbonara", category: "cat-pasta", price: 12.00, description: "Creamy sauce, parmesan, egg and crispy pancetta.", image: "", active: true, createdAt: 4 },
            { id: "p-3", name: "Caesar Salad", category: "cat-salads", price: 8.50, description: "Fresh romaine lettuce, parmesan, croutons and Caesar dressing.", image: "", active: true, createdAt: 3 },
            { id: "p-4", name: "Tiramisu", category: "cat-desserts", price: 6.00, description: "Classic Italian dessert with coffee-soaked ladyfingers.", image: "", active: false, createdAt: 2 },
            { id: "p-5", name: "Fresh Lemonade", category: "cat-drinks", price: 3.50, description: "Freshly squeezed lemons, mint and a touch of sweetness.", image: "", active: true, createdAt: 1 }
        ]
    };

    let data = loadData();
    let toastTimeout;
    let imagePreviewRequest = 0;

    const $ = (selector, parent = document) => parent.querySelector(selector);
    const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function loadData() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY)
                || localStorage.getItem(LEGACY_STORAGE_KEY);

            if (!saved) return clone(defaultData);

            const parsed = JSON.parse(saved);
            if (!parsed || !Array.isArray(parsed.products) ||
                !Array.isArray(parsed.categories) || !parsed.restaurant) {
                return clone(defaultData);
            }

            return parsed;
        } catch {
            return clone(defaultData);
        }
    }

    function saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            return true;
        } catch {
            showToast("Could not save. Browser storage may be full.");
            return false;
        }
    }

    function primaryText(value) {
        if (typeof value === "string") return value;
        if (!value || typeof value !== "object") return "";
        return value.en || value.sq || Object.values(value)[0] || "";
    }

    function escapeHTML(value) {
        return String(primaryText(value) ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[char]);
    }

    function translationValues(value) {
        if (typeof value === "string") return { sq: "", en: value, tr: "", de: "" };
        return {
            sq: value?.sq || "",
            en: value?.en || "",
            tr: value?.tr || "",
            de: value?.de || ""
        };
    }

    function safeImageUrl(value) {
        try {
            const url = new URL(value);
            return ["http:", "https:"].includes(url.protocol) ? url.href : "";
        } catch {
            return "";
        }
    }

    function formatPrice(value) {
        return new Intl.NumberFormat("en-IE", {
            style: "currency",
            currency: "EUR"
        }).format(Number(value) || 0);
    }

    function categoryName(id) {
        return data.categories.find(category => category.id === id)?.name || "Uncategorized";
    }

    function makeId(prefix = "item") {
        return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    }

    function showToast(message) {
        const toast = $("#toast");
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
    }

    function refreshIcons() {
        if (window.lucide) window.lucide.createIcons();
    }

    function showView(name) {
        const target = $(`#view-${name}`);
        if (!target) return;

        $$(".view").forEach(view => view.classList.toggle("active", view === target));
        $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === name));

        const activeButton = $(`.nav-item[data-view="${name}"]`);
        $("#breadcrumbTitle").textContent = activeButton?.querySelector("span")?.textContent || "Overview";

        $("#sidebar").classList.remove("open");
        if (name === "qr") renderQR();
        refreshIcons();
    }

    function renderStats() {
        const active = data.products.filter(product => product.active).length;
        $("#statProducts").textContent = data.products.length;
        $("#statCategories").textContent = data.categories.length;
        $("#statActive").textContent = active;
        $("#statInactive").textContent = data.products.length - active;
        $("#navProductCount").textContent = data.products.length;
    }

    function productThumb(product) {
        const image = safeImageUrl(product.image);
        return `<div class="product-thumb">${image ? `<img src="${escapeHTML(image)}" alt="" loading="lazy" onerror="this.remove()">` : '<i data-lucide="utensils"></i>'}</div>`;
    }

    function renderRecent() {
        const recent = [...data.products].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
        const container = $("#recentProducts");

        if (!recent.length) {
            container.innerHTML = '<div class="empty-state"><strong>No items yet</strong><p>Add your first menu item to get started.</p></div>';
            return;
        }

        container.innerHTML = recent.map(product => `
            <div class="recent-row">
                ${productThumb(product)}
                <div class="recent-meta">
                    <strong>${escapeHTML(product.name)}</strong>
                    <span>${escapeHTML(categoryName(product.category))}</span>
                </div>
                <span class="recent-price">${formatPrice(product.price)}</span>
            </div>
        `).join("");
    }

    function renderCategoryOptions() {
        const options = data.categories.map(category =>
            `<option value="${escapeHTML(category.id)}">${escapeHTML(category.name)}</option>`
        ).join("");

        $("#productCategory").innerHTML = options || '<option value="">Create a category first</option>';

        const filter = $("#categoryFilter");
        const current = filter.value;
        filter.innerHTML = '<option value="all">All categories</option>' + options;
        if ([...filter.options].some(option => option.value === current)) filter.value = current;
    }

    function renderProducts() {
        const search = $("#productSearch").value.trim().toLowerCase();
        const category = $("#categoryFilter").value;
        const status = $("#statusFilter").value;

        const filtered = data.products.filter(product => {
            const matchesSearch = `${primaryText(product.name)} ${JSON.stringify(product.name)} ${JSON.stringify(product.description)}`.toLowerCase().includes(search);
            const matchesCategory = category === "all" || product.category === category;
            const matchesStatus = status === "all" || (status === "active" ? product.active : !product.active);
            return matchesSearch && matchesCategory && matchesStatus;
        });

        $("#productResultCount").textContent = `${filtered.length} ${filtered.length === 1 ? "item" : "items"}`;
        $("#productsEmpty").hidden = filtered.length !== 0;
        $("#productsTable").innerHTML = filtered.map(product => `
            <tr>
                <td><div class="table-product">
                    ${productThumb(product)}
                    <div><strong>${escapeHTML(product.name)}</strong><small>${escapeHTML(product.description || "No description")}</small></div>
                </div></td>
                <td>${escapeHTML(categoryName(product.category))}</td>
                <td><strong>${formatPrice(product.price)}</strong></td>
                <td><span class="status-pill ${product.active ? "active" : "inactive"}">${product.active ? "Active" : "Unavailable"}</span></td>
                <td><div class="row-actions">
                    <button class="row-action" data-edit-product="${escapeHTML(product.id)}" title="Edit item" aria-label="Edit ${escapeHTML(product.name)}"><i data-lucide="pencil"></i></button>
                    <button class="row-action" data-duplicate-product="${escapeHTML(product.id)}" title="Duplicate item" aria-label="Duplicate ${escapeHTML(product.name)}"><i data-lucide="copy"></i></button>
                    <button class="row-action" data-toggle-product="${escapeHTML(product.id)}" title="${product.active ? "Make unavailable" : "Make available"}" aria-label="Toggle availability"><i data-lucide="${product.active ? "eye-off" : "eye"}"></i></button>
                    <button class="row-action delete" data-delete-product="${escapeHTML(product.id)}" title="Delete item" aria-label="Delete ${escapeHTML(product.name)}"><i data-lucide="trash-2"></i></button>
                </div></td>
            </tr>
        `).join("");

        refreshIcons();
    }

    function renderCategories() {
        const grid = $("#categoryGrid");

        if (!data.categories.length) {
            grid.innerHTML = '<div class="panel empty-state"><strong>No categories yet</strong><p>Create a category before adding menu items.</p></div>';
            return;
        }

        grid.innerHTML = data.categories.map(category => {
            const count = data.products.filter(product => product.category === category.id).length;
            return `
                <article class="category-card">
                    <div class="category-card-top">
                        <span class="category-symbol"><i data-lucide="folder"></i></span>
                        <span class="nav-count">${count} ${count === 1 ? "item" : "items"}</span>
                    </div>
                    <h3>${escapeHTML(category.name)}</h3>
                    <p>Menu category</p>
                    <div class="category-card-actions">
                        <button type="button" data-edit-category="${escapeHTML(category.id)}"><i data-lucide="pencil"></i> Rename</button>
                        <button type="button" data-delete-category="${escapeHTML(category.id)}"><i data-lucide="trash-2"></i> Delete</button>
                    </div>
                </article>
            `;
        }).join("");

        refreshIcons();
    }

    function renderSettings() {
        const restaurant = data.restaurant;
        $("#settingName").value = restaurant.name || "";
        $("#settingPhone").value = restaurant.phone || "";
        $("#settingDescription").value = restaurant.description || "";
        $("#settingAddress").value = restaurant.address || "";
        $("#settingWebsite").value = restaurant.website || "";
        $("#settingLanguage1").value = restaurant.language1 || "sq";
        $("#settingLanguage2").value = restaurant.language2 || "en";
        $("#sidebarRestaurantName").textContent = restaurant.name || "Your Restaurant";
        $(".restaurant-avatar").textContent = (restaurant.name || "R").trim().charAt(0).toUpperCase();
    }

    function renderQR() {
        const url = new URL("../menu.html", window.location.href).href;
        $("#menuUrl").value = url;

        const preview = $("#qrPreview");
        preview.innerHTML = "";

        if (window.QRCode) {
            new QRCode(preview, {
                text: url,
                width: 190,
                height: 190,
                colorDark: "#17131f",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.H
            });
        } else {
            preview.innerHTML = '<div class="qr-placeholder"><i data-lucide="qr-code"></i><span>QR library unavailable</span></div>';
            refreshIcons();
        }
    }

    function getQRDataURL() {
        const preview = $("#qrPreview");
        const canvas = preview.querySelector("canvas");

        if (canvas) return canvas.toDataURL("image/png");

        const image = preview.querySelector("img");
        if (image?.src) return image.src;

        return "";
    }

    function downloadQR() {
        const image = getQRDataURL();

        if (!image) {
            showToast("QR code is not ready yet.");
            return;
        }

        const link = document.createElement("a");
        link.href = image;
        link.download = "qmenufy-menu-qr.png";
        document.body.appendChild(link);
        link.click();
        link.remove();

        showToast("QR code downloaded.");
    }

    function printQR() {
        const image = getQRDataURL();

        if (!image) {
            showToast("QR code is not ready yet.");
            return;
        }

        const printWindow = window.open("", "_blank", "width=600,height=700");

        if (!printWindow) {
            showToast("Allow pop-ups to print the QR code.");
            return;
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <title>QMenuFy - Menu QR Code</title>
                <style>
                    body {
                        margin: 0;
                        min-height: 100vh;
                        display: grid;
                        place-items: center;
                        font-family: Arial, sans-serif;
                        text-align: center;
                    }
                    main { padding: 35px; }
                    img { width: 280px; height: 280px; }
                    h1 { font-size: 22px; margin-bottom: 8px; }
                    p { color: #555; font-size: 13px; }
                    @media print {
                        main { padding: 0; }
                    }
                </style>
            </head>
            <body>
                <main>
                    <h1>${escapeHTML(data.restaurant.name)}</h1>
                    <img src="${image}" alt="Restaurant menu QR code">
                    <p>Scan to view our digital menu.</p>
                </main>
                <script>
                    window.onload = () => {
                        const img = document.querySelector("img");
                        img.onload = () => window.print();
                        if (img.complete) window.print();
                    };
                <\/script>
            </body>
            </html>
        `);
        printWindow.document.close();
    }

    function renderAll() {
        renderStats();
        renderRecent();
        renderCategoryOptions();
        renderProducts();
        renderCategories();
        renderSettings();
        refreshIcons();
    }

    function updateProductImagePreview() {
        const requestId = ++imagePreviewRequest;
        const input = $("#productImage");
        const preview = $("#productImagePreview");
        const image = $("#productImagePreviewImg");
        const status = $("#productImagePreviewStatus");
        const raw = input.value.trim();
        const url = safeImageUrl(raw);

        if (!raw) {
            preview.hidden = true;
            image.onload = null;
            image.onerror = null;
            image.removeAttribute("src");
            return;
        }

        preview.hidden = false;
        image.hidden = true;
        image.onload = () => {
            if (requestId !== imagePreviewRequest) return;
            image.hidden = false;
            status.textContent = "Image preview ready.";
        };
        image.onerror = () => {
            if (requestId !== imagePreviewRequest) return;
            image.hidden = true;
            status.textContent = "Image could not be loaded. Check the URL.";
        };

        if (!url) {
            image.removeAttribute("src");
            status.textContent = "Enter a valid HTTP or HTTPS image URL.";
            return;
        }

        status.textContent = "Loading image preview...";
        image.src = url;
    }

    function openProductModal(product = null) {
        if (!data.categories.length) {
            showView("categories");
            showToast("Create a category before adding menu items.");
            return;
        }

        $("#productForm").reset();
        $("#productId").value = product?.id || "";
        $("#modalTitle").textContent = product ? "Edit menu item" : "Add menu item";
        const descriptions = translationValues(product?.description || "");

        $("#productName").value = primaryText(product?.name || "");

        ["sq", "en", "tr", "de"].forEach(language => {
            const suffix = language.charAt(0).toUpperCase() + language.slice(1);
            $(`#productDescription${suffix}`).value = descriptions[language];
        });

        $("#productCategory").value = product?.category || data.categories[0].id;
        $("#productPrice").value = product?.price ?? "";
        $("#productImage").value = product?.image || "";
        updateProductImagePreview();
        $("#productAvailable").checked = product ? Boolean(product.active) : true;
        $("#productModal").hidden = false;
        document.body.style.overflow = "hidden";
        refreshIcons();
        $("#productName").focus();
    }

    function closeProductModal() {
        $("#productModal").hidden = true;
        document.body.style.overflow = "";
    }

    function saveProduct(event) {
        event.preventDefault();

        const id = $("#productId").value;
        const name = $("#productName").value.trim();
        const description = {};

        ["sq", "en", "tr", "de"].forEach(language => {
            const suffix = language.charAt(0).toUpperCase() + language.slice(1);
            description[language] = $(`#productDescription${suffix}`).value.trim();
        });

        const category = $("#productCategory").value;
        const priceValue = $("#productPrice").value.trim();
        const price = Number(priceValue);
        const imageValue = $("#productImage").value.trim();
        const image = imageValue ? safeImageUrl(imageValue) : "";

        if (!name || !category || !data.categories.some(item => item.id === category)) {
            showToast("Enter a product name and select a valid category.");
            return;
        }

        if (!priceValue || !Number.isFinite(price) || price < 0 || price > 99999) {
            showToast("Enter a valid price between 0 and 99,999.");
            return;
        }

        if (imageValue && !image) {
            showToast("Image URL must use HTTP or HTTPS.");
            return;
        }

        const snapshot = clone(data);
        const existing = data.products.find(product => product.id === id);
        const product = {
            id: existing?.id || makeId("product"),
            name,
            category,
            price: Math.round(price * 100) / 100,
            description,
            image,
            active: $("#productAvailable").checked,
            createdAt: existing?.createdAt || Date.now()
        };

        if (existing) {
            data.products = data.products.map(item => item.id === id ? product : item);
        } else {
            data.products.unshift(product);
        }

        if (!saveData()) {
            data = snapshot;
            renderAll();
            return;
        }

        closeProductModal();
        renderAll();
        showToast(existing ? "Menu item updated." : "Menu item added.");
    }

    function deleteProduct(id) {
        const product = data.products.find(item => item.id === id);
        if (!product || !confirm(`Delete "${product.name}"? This cannot be undone.`)) return;

        const snapshot = clone(data);
        data.products = data.products.filter(item => item.id !== id);

        if (!saveData()) {
            data = snapshot;
            renderAll();
            return;
        }

        renderAll();
        showToast("Menu item deleted.");
    }

    function duplicateProduct(id) {
        const original = data.products.find(item => item.id === id);
        if (!original) return;

        const copy = clone(original);
        copy.id = makeId("product");
        copy.name = `${primaryText(original.name)} (Copy)`;
        copy.createdAt = Date.now();

        data.products.unshift(copy);

        if (!saveData()) {
            data.products = data.products.filter(item => item.id !== copy.id);
            return;
        }

        renderAll();
        showToast("Menu item duplicated.");
    }

    function toggleProduct(id) {
        const product = data.products.find(item => item.id === id);
        if (!product) return;

        const snapshot = clone(data);
        product.active = !product.active;

        if (!saveData()) {
            data = snapshot;
            renderAll();
            return;
        }

        renderAll();
        showToast(product.active ? "Item is now visible on the menu." : "Item is now unavailable.");
    }

    function addCategory(event) {
        event.preventDefault();
        const input = $("#newCategoryName");
        const name = input.value.trim();

        if (!name) return;
        if (data.categories.some(category => category.name.toLowerCase() === name.toLowerCase())) {
            showToast("This category already exists.");
            return;
        }

        const snapshot = clone(data);
        data.categories.push({ id: makeId("category"), name });

        if (!saveData()) {
            data = snapshot;
            renderAll();
            return;
        }

        input.value = "";
        renderAll();
        showToast("Category created.");
    }

    function renameCategory(id) {
        const category = data.categories.find(item => item.id === id);
        if (!category) return;

        const name = prompt("Enter the new category name:", category.name);
        if (name === null) return;

        const cleanName = name.trim();
        if (!cleanName) {
            showToast("Category name cannot be empty.");
            return;
        }
        if (data.categories.some(item => item.id !== id && item.name.toLowerCase() === cleanName.toLowerCase())) {
            showToast("A category with this name already exists.");
            return;
        }

        const snapshot = clone(data);
        category.name = cleanName;

        if (!saveData()) {
            data = snapshot;
            renderAll();
            return;
        }

        renderAll();
        showToast("Category renamed.");
    }

    function deleteCategory(id) {
        const category = data.categories.find(item => item.id === id);
        if (!category) return;

        const assigned = data.products.filter(product => product.category === id).length;
        if (assigned) {
            showToast(`Move or delete its ${assigned} menu item(s) before deleting this category.`);
            return;
        }

        if (!confirm(`Delete the "${category.name}" category?`)) return;

        const snapshot = clone(data);
        data.categories = data.categories.filter(item => item.id !== id);

        if (!saveData()) {
            data = snapshot;
            renderAll();
            return;
        }

        renderAll();
        showToast("Category deleted.");
    }

    function saveSettings(event) {
        event.preventDefault();

        const name = $("#settingName").value.trim();
        const websiteValue = $("#settingWebsite").value.trim();
        const website = websiteValue ? safeImageUrl(websiteValue) : "";

        if (!name) {
            showToast("Restaurant name is required.");
            return;
        }

        if (websiteValue && !website) {
            showToast("Website must use a valid HTTP or HTTPS address.");
            return;
        }

        const snapshot = clone(data);
        data.restaurant = {
            name,
            phone: $("#settingPhone").value.trim(),
            description: $("#settingDescription").value.trim(),
            address: $("#settingAddress").value.trim(),
            website,
            language1: $("#settingLanguage1").value,
            language2: $("#settingLanguage2").value
        };

        if (!saveData()) {
            data = snapshot;
            renderSettings();
            return;
        }

        renderSettings();
        $("#settingsMessage").textContent = "Changes saved successfully.";
        showToast("Restaurant settings saved.");
        setTimeout(() => { $("#settingsMessage").textContent = ""; }, 3000);
    }

    function bindEvents() {
        $$(".nav-item").forEach(button => {
            button.addEventListener("click", () => showView(button.dataset.view));
        });

        $$("[data-view-link]").forEach(button => {
            button.addEventListener("click", () => showView(button.dataset.viewLink));
        });

        $$("[data-action='add-product']").forEach(button => {
            button.addEventListener("click", () => openProductModal());
        });

        $("#productForm").addEventListener("submit", saveProduct);
        $("#productImage").addEventListener("input", updateProductImagePreview);
        $("#closeModal").addEventListener("click", closeProductModal);
        $("#cancelModal").addEventListener("click", closeProductModal);

        $("#productModal").addEventListener("click", event => {
            if (event.target === $("#productModal")) closeProductModal();
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !$("#productModal").hidden) closeProductModal();
        });

        $("#productsTable").addEventListener("click", event => {
            const edit = event.target.closest("[data-edit-product]");
            const duplicate = event.target.closest("[data-duplicate-product]");
            const remove = event.target.closest("[data-delete-product]");
            const toggle = event.target.closest("[data-toggle-product]");

            if (edit) openProductModal(data.products.find(item => item.id === edit.dataset.editProduct));
            if (duplicate) duplicateProduct(duplicate.dataset.duplicateProduct);
            if (remove) deleteProduct(remove.dataset.deleteProduct);
            if (toggle) toggleProduct(toggle.dataset.toggleProduct);
        });

        $("#productSearch").addEventListener("input", renderProducts);
        $("#categoryFilter").addEventListener("change", renderProducts);
        $("#statusFilter").addEventListener("change", renderProducts);

        $("#categoryForm").addEventListener("submit", addCategory);

        $("#categoryGrid").addEventListener("click", event => {
            const edit = event.target.closest("[data-edit-category]");
            const remove = event.target.closest("[data-delete-category]");
            if (edit) renameCategory(edit.dataset.editCategory);
            if (remove) deleteCategory(remove.dataset.deleteCategory);
        });

        $("#settingsForm").addEventListener("submit", saveSettings);

        $("#sidebarToggle").addEventListener("click", () => {
            $("#sidebar").classList.toggle("open");
        });

        $("#previewButton").addEventListener("click", () => {
            window.open("../menu.html", "_blank", "noopener");
        });

        $("#copyUrlButton").addEventListener("click", async () => {
            const value = $("#menuUrl").value;
            try {
                await navigator.clipboard.writeText(value);
                showToast("Menu address copied.");
            } catch {
                $("#menuUrl").select();
                showToast("Select and copy the menu address.");
            }
        });

        $("#downloadQRButton").addEventListener("click", downloadQR);
        $("#printQRButton").addEventListener("click", printQR);
    }

    // API integration owns persistence; do not seed demo data into localStorage.

    bindEvents();
    renderAll();
})();
