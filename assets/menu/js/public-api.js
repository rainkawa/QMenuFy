(() => {
    "use strict";

    const API_URL = new URL("/api/public/menu.php", window.location.origin).toString();

    function showError(message) {
        const grid = document.getElementById("productGrid");
        const empty = document.getElementById("menuEmpty");

        if (grid) grid.innerHTML = "";
        if (empty) {
            empty.hidden = false;
            empty.innerHTML = `
                <i data-lucide="alert-circle"></i>
                <p>${escapeHTML(message)}</p>
            `;
        }

        if (window.lucide) window.lucide.createIcons();
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function getSlug() {
        const params = new URLSearchParams(window.location.search);
        const querySlug = params.get("slug");

        if (querySlug) return querySlug;

        const path = window.location.pathname
            .replace(/\/+$/, "")
            .split("/")
            .filter(Boolean);

        const last = path[path.length - 1] || "";

        if (last === "menu.html" || last === "index.html") return "";

        return last;
    }

    function updateRestaurant(restaurant) {
        const name = restaurant.name || "Restaurant";
        const description = restaurant.description || "";

        document.title = `${name} — Digital Menu | QMenuFy`;

        const heading = document.querySelector('[data-i18n="restaurantName"]');
        const footer = document.getElementById("footerRestaurantName");
        const descriptionElement = document.querySelector(".restaurant-description");
        const logo = document.querySelector(".restaurant-logo");
        const footerLogo = document.querySelector(".footer-logo");
        const footerCopy = document.querySelector(".footer-copy");

        if (heading) heading.textContent = name;
        if (footer) footer.textContent = name;
        if (descriptionElement) descriptionElement.textContent = description;
        if (logo) logo.textContent = name.trim().charAt(0).toUpperCase();
        if (footerLogo) footerLogo.textContent = name.trim().charAt(0).toUpperCase();
        if (footerCopy) footerCopy.innerHTML =
            `© <span id="currentYear">${new Date().getFullYear()}</span> ${escapeHTML(name)}`;

        const addressElement = document.querySelector(".restaurant-meta span:first-child");

        if (addressElement) {
            if (restaurant.address) {
                addressElement.textContent = restaurant.address;
            } else {
                addressElement.hidden = true;
            }
        }

        const demoLabel = document.querySelector(".demo-label");
        if (demoLabel) demoLabel.hidden = true;

        const publicLink = document.querySelector(".brand");
        if (publicLink) publicLink.href = "/";
    }

    async function loadMenu() {
        const slug = getSlug();

        if (!slug) {
            showError("No restaurant was specified. Please scan a restaurant QR code.");
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}?slug=${encodeURIComponent(slug)}`,
                {
                    method: "GET",
                    headers: { "Accept": "application/json" },
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            let result;

            try {
                result = await response.json();
            } catch {
                throw new Error("The server returned an invalid response.");
            }

            if (!response.ok || result.success !== true) {
                throw new Error(
                    result.error?.message || "Restaurant menu could not be loaded."
                );
            }

            const data = result.data || {};

            if (!data.restaurant || !Array.isArray(data.categories) ||
                !Array.isArray(data.products)) {
                throw new Error("The restaurant menu data is incomplete.");
            }

            const categories = data.categories.map(category => ({
                id: String(category.id),
                name: category.name,
                sort_order: Number(category.sort_order) || 0
            }));

            const products = data.products.map(product => ({
                id: Number(product.id),
                category: String(product.category_id),
                price: Number(product.price) || 0,
                image: safeImage(product.image_url),
                vegetarian: false,
                name: product.name || "",
                description: product.translations || {
                    en: product.description || ""
                }
            }));

            if (typeof window.QMenuFySetPublicMenu !== "function") {
                throw new Error("Public menu interface could not be initialized.");
            }

            window.QMenuFySetPublicMenu({
                restaurant: data.restaurant,
                categories,
                products
            });

        } catch (error) {
            console.error("QMenuFy public menu:", error);
            showError(error.message || "Unable to load the menu.");
        }
    }

    function safeImage(value) {
        if (!value) return "";

        try {
            const url = new URL(value, window.location.origin);

            return ["http:", "https:"].includes(url.protocol)
                ? url.href
                : "";
        } catch {
            return "";
        }
    }

    document.addEventListener("DOMContentLoaded", loadMenu);
})();
