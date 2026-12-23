(() => {
    "use strict";

    const translations = {
        en: {
            kicker: "AUTHENTIC ITALIAN KITCHEN",
            restaurantDescription: "Fresh ingredients. Traditional recipes. Unforgettable taste.",
            heroBottom: "MADE WITH LOVE, SERVED WITH PASSION",
            menuEyebrow: "DISCOVER OUR SELECTION",
            menuTitle: "Our Menu",
            menuSubtitle: "Take your time. Find your favorite.",
            availableNow: "FRESHLY PREPARED",
            noteEyebrow: "A LITTLE NOTE FROM OUR KITCHEN",
            noteTitle: "Good food brings people together.",
            noteDescription: "Every dish is prepared with carefully selected ingredients and a little bit of Italian passion.",
            poweredBy: "DIGITAL MENU POWERED BY",
            empty: "No products in this category.",
            searchPlaceholder: "Search menu...",
            sortLabel: "Sort by",
            sortFeatured: "Featured",
            sortPriceAsc: "Price: low to high",
            sortPriceDesc: "Price: high to low",
            sortNameAsc: "Name: A–Z",
            noSearchResults: "No products match your search.",
            all: "All items",
            items: "items",
            categories: {
                all: "All",
                pizza: "Pizza",
                pasta: "Pasta",
                salads: "Salads",
                desserts: "Desserts",
                drinks: "Drinks"
            }
        },
        sq: {
            kicker: "KUZHINË AUTENTIKE ITALIANE",
            restaurantDescription: "Përbërës të freskët. Receta tradicionale. Shije e paharrueshme.",
            heroBottom: "PËRGATITUR ME DASHURI, SHËRBYER ME PASION",
            menuEyebrow: "ZBULONI PËRZGJEDHJEN TONË",
            menuTitle: "Menuja Jonë",
            menuSubtitle: "Merrni kohën tuaj. Gjeni të preferuarën.",
            availableNow: "PËRGATITUR TË FRESKËTA",
            noteEyebrow: "NJË MESAZH NGA KUZHINA JONË",
            noteTitle: "Ushqimi i mirë i bashkon njerëzit.",
            noteDescription: "Çdo pjatë përgatitet me përbërës të zgjedhur me kujdes dhe pak pasion italian.",
            poweredBy: "MENU DIGJITALE NGA",
            empty: "Nuk ka produkte në këtë kategori.",
            searchPlaceholder: "Kërko në menu...",
            sortLabel: "Renditja",
            sortFeatured: "Të veçuara",
            sortPriceAsc: "Çmimi: nga më i ulëti",
            sortPriceDesc: "Çmimi: nga më i larti",
            sortNameAsc: "Emri: A–Z",
            noSearchResults: "Nuk u gjet asnjë produkt.",
            all: "Të gjitha",
            items: "produkte",
            categories: {
                all: "Të gjitha",
                pizza: "Pizza",
                pasta: "Makarona",
                salads: "Sallata",
                desserts: "Ëmbëlsira",
                drinks: "Pije"
            }
        },
        de: {
            kicker: "AUTHENTISCHE ITALIENISCHE KÜCHE",
            restaurantDescription: "Frische Zutaten. Traditionelle Rezepte. Unvergesslicher Geschmack.",
            heroBottom: "MIT LIEBE ZUBEREITET, MIT LEIDENSCHAFT SERVIERT",
            menuEyebrow: "ENTDECKEN SIE UNSERE AUSWAHL",
            menuTitle: "Unsere Speisekarte",
            menuSubtitle: "Nehmen Sie sich Zeit und finden Sie Ihren Favoriten.",
            availableNow: "FRISCH ZUBEREITET",
            noteEyebrow: "EINE NACHRICHT AUS UNSERER KÜCHE",
            noteTitle: "Gutes Essen bringt Menschen zusammen.",
            noteDescription: "Jedes Gericht wird mit sorgfältig ausgewählten Zutaten und italienischer Leidenschaft zubereitet.",
            poweredBy: "DIGITALES MENÜ VON",
            empty: "Keine Produkte in dieser Kategorie.",
            searchPlaceholder: "Menü durchsuchen...",
            sortLabel: "Sortieren nach",
            sortFeatured: "Empfohlen",
            sortPriceAsc: "Preis: aufsteigend",
            sortPriceDesc: "Preis: absteigend",
            sortNameAsc: "Name: A–Z",
            noSearchResults: "Keine passenden Produkte gefunden.",
            all: "Alle",
            items: "Artikel",
            categories: {
                all: "Alle",
                pizza: "Pizza",
                pasta: "Pasta",
                salads: "Salate",
                desserts: "Desserts",
                drinks: "Getränke"
            }
        },
        tr: {
            kicker: "OTANTİK İTALYAN MUTFAĞI",
            restaurantDescription: "Taze malzemeler. Geleneksel tarifler. Unutulmaz lezzet.",
            heroBottom: "SEVGİYLE HAZIRLANDI, TUTKUYLA SUNULDU",
            menuEyebrow: "SEÇKİMİZİ KEŞFEDİN",
            menuTitle: "Menümüz",
            menuSubtitle: "Acele etmeyin. Favorinizi keşfedin.",
            availableNow: "TAPTaze HAZIRLANIR",
            noteEyebrow: "MUTFAĞIMIZDAN KÜÇÜK BİR NOT",
            noteTitle: "Güzel yemek insanları bir araya getirir.",
            noteDescription: "Her yemek özenle seçilmiş malzemeler ve biraz İtalyan tutkusuyla hazırlanır.",
            poweredBy: "DİJİTAL MENÜ ALTYAPISI",
            empty: "Bu kategoride ürün bulunamadı.",
            searchPlaceholder: "Menüde ara...",
            sortLabel: "Sıralama",
            sortFeatured: "Öne çıkanlar",
            sortPriceAsc: "Fiyat: düşükten yükseğe",
            sortPriceDesc: "Fiyat: yüksekten düşüğe",
            sortNameAsc: "İsim: A–Z",
            noSearchResults: "Aramanızla eşleşen ürün bulunamadı.",
            all: "Tümü",
            items: "ürün",
            categories: {
                all: "Tümü",
                pizza: "Pizza",
                pasta: "Makarna",
                salads: "Salatalar",
                desserts: "Tatlılar",
                drinks: "İçecekler"
            }
        }
    };

    let products = [];

    let categoryKeys = ["all", "pizza", "pasta", "salads", "desserts", "drinks"];
    let adminCategories = [];
    let adminRestaurant = null;

    const STORAGE_KEY = "qmenufy-menu-data-v1";

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function localized(value) {
        if (typeof value === "string") return value;
        if (!value || typeof value !== "object") return "";

        return value[currentLanguage] || value.en || "";
    }

    function loadAdminMenuData() {
        return false;
    }


    function getCategoryLabel(id) {
        if (id === "all") return translations[currentLanguage].all;

        const custom = adminCategories.find(category => String(category.id) === String(id));
        if (custom) return custom.name;

        return translations[currentLanguage].categories[id] || id;
    }

    function applyRestaurantSettings() {
        if (!adminRestaurant) return;

        const name = adminRestaurant.name || "Bella Restaurant";
        const description = adminRestaurant.description || "";

        const title = document.querySelector('[data-i18n="restaurantName"]');
        const footerName = document.getElementById("footerRestaurantName");
        const descriptionElement = document.querySelector(".restaurant-description");

        if (title) title.textContent = name;
        if (footerName) footerName.textContent = name;
        if (descriptionElement && description) {
            descriptionElement.textContent = description;
        }

        document.title = `${name} — Digital Menu | QMenuFy`;
    }


    const grid = document.getElementById("productGrid");
    const categoryNav = document.getElementById("categoryNav");
    const categoryTitle = document.getElementById("categoryTitle");
    const productCount = document.getElementById("productCount");
    const menuEmpty = document.getElementById("menuEmpty");
    const menuSearch = document.getElementById("menuSearch");
    const menuSort = document.getElementById("menuSort");

    let currentLanguage = window.QMenuFyLanguage?.get() || "en";
    let activeCategory = "all";
    let searchQuery = "";
    let sortMode = "featured";
    let searchTimer = null;

    const productSearchIndex = new WeakMap();

    function rebuildProductSearchIndex() {
        products.forEach(product => {
            const searchableText = [
                localized(product.name),
                localized(product.description),
                getCategoryLabel(product.category)
            ].join(" ").toLocaleLowerCase(currentLanguage);

            productSearchIndex.set(product, searchableText);
        });
    }

    function translatePage() {
        const dictionary = translations[currentLanguage];

        document.documentElement.lang = currentLanguage;

        document.querySelectorAll("[data-i18n]").forEach(element => {
            const key = element.dataset.i18n;
            if (dictionary[key]) {
                element.textContent = dictionary[key];
            }
        });

        document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
            const key = element.dataset.i18nPlaceholder;
            if (dictionary[key]) element.placeholder = dictionary[key];
        });

        renderCategories();
        renderProducts();
    }

    function renderCategories() {
        categoryNav.innerHTML = categoryKeys.map(category => `
            <button
                class="category-button ${activeCategory === category ? "active" : ""}"
                type="button"
                data-category="${escapeHTML(category)}"
                aria-pressed="${activeCategory === category}">
                ${escapeHTML(getCategoryLabel(category))}
            </button>
        `).join("");

        categoryNav.querySelectorAll("button").forEach(button => {
            button.addEventListener("click", () => {
                activeCategory = button.dataset.category;
                renderCategories();
                renderProducts();
            });
        });
    }

    function renderProducts() {
        let filtered = products.filter(product => {
            const matchesCategory =
                activeCategory === "all" || product.category === activeCategory;

            return matchesCategory
                && (productSearchIndex.get(product) || "").includes(searchQuery);
        });

        if (sortMode === "price-asc") {
            filtered.sort((a, b) => Number(a.price) - Number(b.price));
        } else if (sortMode === "price-desc") {
            filtered.sort((a, b) => Number(b.price) - Number(a.price));
        } else if (sortMode === "name-asc") {
            filtered.sort((a, b) =>
                localized(a.name).localeCompare(localized(b.name), currentLanguage)
            );
        }

        categoryTitle.textContent = getCategoryLabel(activeCategory);
        productCount.textContent = `${filtered.length} ${translations[currentLanguage].items}`;
        menuEmpty.hidden = filtered.length !== 0;

        const emptyText = menuEmpty.querySelector("[data-i18n='empty']");
        if (emptyText) {
            emptyText.textContent = searchQuery
                ? translations[currentLanguage].noSearchResults
                : translations[currentLanguage].empty;
        }

        grid.innerHTML = filtered.map(product => {
            const name = localized(product.name);
            const description = localized(product.description);
            const image = product.image || "";

            return `
                <article class="product-card">
                    ${image ? `
                        <div class="product-image">
                            <img
                                src="${escapeHTML(image)}"
                                alt="${escapeHTML(name)}"
                                width="132"
                                height="132"
                                loading="lazy"
                                decoding="async"
                                fetchpriority="low"
                                onerror="this.style.opacity='.2'">
                        </div>
                    ` : `
                        <div class="product-image product-image-placeholder">
                            <i data-lucide="utensils"></i>
                        </div>
                    `}

                    <div class="product-details">
                        <span class="product-category">
                            ${escapeHTML(getCategoryLabel(product.category))}
                        </span>
                        <h4>${escapeHTML(name)}</h4>
                        <p class="product-description">${escapeHTML(description)}</p>
                        <div class="product-bottom">
                            <span class="product-price">€${Number(product.price).toFixed(2)}</span>
                            ${product.vegetarian
                                ? '<span class="dietary-tag">VEGETARIAN</span>'
                                : ""}
                        </div>
                    </div>
                </article>
            `;
        }).join("");

        if (window.lucide) window.lucide.createIcons();
    }

    menuSearch.addEventListener("input", () => {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
            searchQuery = menuSearch.value.trim().toLocaleLowerCase(currentLanguage);
            renderProducts();
        }, 120);
    });

    menuSort.addEventListener("change", () => {
        sortMode = menuSort.value;
        renderProducts();
    });


    document.addEventListener("qmenufy:languagechange", event => {
        currentLanguage = event.detail.language;
        searchQuery = menuSearch.value.trim().toLocaleLowerCase(currentLanguage);
        rebuildProductSearchIndex();
        translatePage();
    });

    window.QMenuFySetPublicMenu = function (data) {
        adminRestaurant = data.restaurant || null;
        adminCategories = Array.isArray(data.categories) ? data.categories : [];
        products = Array.isArray(data.products) ? data.products : [];
        rebuildProductSearchIndex();

        categoryKeys = ["all", ...adminCategories.map(category => String(category.id))];

        if (!categoryKeys.includes(activeCategory)) {
            activeCategory = "all";
        }

        applyRestaurantSettings();
        renderCategories();
        renderProducts();
    };

    document.getElementById("currentYear").textContent =
        new Date().getFullYear();

    translatePage();

    if (window.lucide) {
        window.lucide.createIcons();
    }

    console.info("QMenuFy v0.9.6 Public Menu initialized.");
})();
