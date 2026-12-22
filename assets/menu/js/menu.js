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

    let products = [
        {
            id: 1,
            category: "pizza",
            price: 9.50,
            image: "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Margherita",
                sq: "Margherita",
                de: "Margherita",
                tr: "Margherita"
            },
            description: {
                en: "Tomato sauce, mozzarella, fresh basil.",
                sq: "Salcë domatesh, mozzarella dhe borzilok i freskët.",
                de: "Tomatensauce, Mozzarella und frisches Basilikum.",
                tr: "Domates sosu, mozzarella ve taze fesleğen."
            }
        },
        {
            id: 2,
            category: "pizza",
            price: 12.00,
            image: "https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?auto=format&fit=crop&w=500&q=80",
            vegetarian: false,
            name: {
                en: "Pepperoni",
                sq: "Pepperoni",
                de: "Pepperoni",
                tr: "Pepperoni"
            },
            description: {
                en: "Mozzarella, tomato sauce and spicy pepperoni.",
                sq: "Mozzarella, salcë domatesh dhe pepperoni pikant.",
                de: "Mozzarella, Tomatensauce und würzige Pepperoni.",
                tr: "Mozzarella, domates sosu ve acılı pepperoni."
            }
        },
        {
            id: 3,
            category: "pizza",
            price: 11.50,
            image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Four Cheese",
                sq: "Katër Djathërat",
                de: "Vier Käse",
                tr: "Dört Peynirli"
            },
            description: {
                en: "Mozzarella, parmesan, gorgonzola and ricotta.",
                sq: "Mozzarella, parmesan, gorgonzola dhe ricotta.",
                de: "Mozzarella, Parmesan, Gorgonzola und Ricotta.",
                tr: "Mozzarella, parmesan, gorgonzola ve ricotta."
            }
        },
        {
            id: 4,
            category: "pasta",
            price: 10.50,
            image: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=500&q=80",
            vegetarian: false,
            name: {
                en: "Carbonara",
                sq: "Carbonara",
                de: "Carbonara",
                tr: "Carbonara"
            },
            description: {
                en: "Creamy sauce, parmesan, egg and crispy pancetta.",
                sq: "Salcë kremoze, parmesan, vezë dhe pancetta.",
                de: "Cremige Sauce, Parmesan, Ei und knusprige Pancetta.",
                tr: "Kremalı sos, parmesan, yumurta ve çıtır pancetta."
            }
        },
        {
            id: 5,
            category: "pasta",
            price: 9.00,
            image: "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Pesto Pasta",
                sq: "Makarona Pesto",
                de: "Pesto Pasta",
                tr: "Pesto Makarna"
            },
            description: {
                en: "Fresh basil pesto, parmesan and olive oil.",
                sq: "Pesto me borzilok të freskët, parmesan dhe vaj ulliri.",
                de: "Frisches Basilikumpesto, Parmesan und Olivenöl.",
                tr: "Taze fesleğenli pesto, parmesan ve zeytinyağı."
            }
        },
        {
            id: 6,
            category: "salads",
            price: 7.50,
            image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Garden Salad",
                sq: "Sallatë Kopshti",
                de: "Gartensalat",
                tr: "Bahçe Salatası"
            },
            description: {
                en: "Fresh greens, cherry tomatoes, cucumber and feta.",
                sq: "Sallatë e freskët, domate qershi, kastravec dhe feta.",
                de: "Frisches Blattgemüse, Kirschtomaten, Gurke und Feta.",
                tr: "Taze yeşillikler, cherry domates, salatalık ve feta."
            }
        },
        {
            id: 7,
            category: "desserts",
            price: 5.50,
            image: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Tiramisu",
                sq: "Tiramisu",
                de: "Tiramisu",
                tr: "Tiramisu"
            },
            description: {
                en: "Classic Italian dessert with coffee and mascarpone.",
                sq: "Ëmbëlsirë italiane me kafe dhe mascarpone.",
                de: "Klassisches italienisches Dessert mit Kaffee und Mascarpone.",
                tr: "Kahve ve mascarpone ile klasik İtalyan tatlısı."
            }
        },
        {
            id: 8,
            category: "desserts",
            price: 6.00,
            image: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Gelato",
                sq: "Gelato",
                de: "Gelato",
                tr: "Gelato"
            },
            description: {
                en: "Italian-style ice cream. Ask for today's flavors.",
                sq: "Akullore italiane. Pyesni për shijet e ditës.",
                de: "Italienisches Eis. Fragen Sie nach den heutigen Sorten.",
                tr: "İtalyan usulü dondurma. Günün çeşitlerini sorabilirsiniz."
            }
        },
        {
            id: 9,
            category: "drinks",
            price: 2.50,
            image: "https://images.unsplash.com/photo-1513558161293-cdaf765edfd4?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Fresh Lemonade",
                sq: "Limonadë e Freskët",
                de: "Frische Limonade",
                tr: "Taze Limonata"
            },
            description: {
                en: "Freshly squeezed lemons, mint and sparkling water.",
                sq: "Limon i freskët, nenexhik dhe ujë mineral.",
                de: "Frisch gepresste Zitronen, Minze und Mineralwasser.",
                tr: "Taze sıkılmış limon, nane ve soda."
            }
        },
        {
            id: 10,
            category: "drinks",
            price: 2.00,
            image: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=500&q=80",
            vegetarian: true,
            name: {
                en: "Iced Tea",
                sq: "Çaj i Ftohtë",
                de: "Eistee",
                tr: "Soğuk Çay"
            },
            description: {
                en: "Refreshing homemade iced tea.",
                sq: "Çaj i ftohtë freskues i përgatitur në shtëpi.",
                de: "Erfrischender hausgemachter Eistee.",
                tr: "Ferahlatıcı ev yapımı soğuk çay."
            }
        }
    ];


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
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return false;

            const data = JSON.parse(raw);

            if (!data || !Array.isArray(data.categories) ||
                !Array.isArray(data.products) || !data.restaurant) {
                return false;
            }

            adminCategories = data.categories;
            adminRestaurant = data.restaurant;

            categoryKeys = [
                "all",
                ...adminCategories.map(category => category.id)
            ];

            products = data.products
                .filter(product => product.active)
                .map(product => ({
                    id: product.id,
                    category: product.category,
                    price: Number(product.price) || 0,
                    image: product.image || "",
                    vegetarian: false,
                    name: product.name || "",
                    description: product.description || ""
                }));

            return true;
        } catch (error) {
            console.warn("Could not load admin menu data:", error);
            return false;
        }
    }

    function getCategoryLabel(id) {
        if (id === "all") return translations[currentLanguage].all;

        const custom = adminCategories.find(category => category.id === id);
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

            const searchableText = [
                localized(product.name),
                localized(product.description),
                getCategoryLabel(product.category)
            ].join(" ").toLocaleLowerCase(currentLanguage);

            return matchesCategory && searchableText.includes(searchQuery);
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
                                loading="lazy"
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
        searchQuery = menuSearch.value.trim().toLocaleLowerCase(currentLanguage);
        renderProducts();
    });

    menuSort.addEventListener("change", () => {
        sortMode = menuSort.value;
        renderProducts();
    });

    window.addEventListener("storage", event => {
        if (event.key !== STORAGE_KEY && event.key !== null) return;

        if (loadAdminMenuData()) {
            applyRestaurantSettings();

            if (!categoryKeys.includes(activeCategory)) {
                activeCategory = "all";
            }

            renderCategories();
            renderProducts();
        }
    });

    document.addEventListener("qmenufy:languagechange", event => {
        currentLanguage = event.detail.language;
        translatePage();
    });

    document.getElementById("currentYear").textContent =
        new Date().getFullYear();

    loadAdminMenuData();
    applyRestaurantSettings();
    translatePage();

    if (window.lucide) {
        window.lucide.createIcons();
    }

    console.info("QMenuFy v0.6.0 Public Menu initialized.");
})();
