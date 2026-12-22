(() => {
    "use strict";

    const LANGUAGES = {
        sq: { flag: "🇦🇱", name: "Shqip" },
        en: { flag: "🇬🇧", name: "English" },
        tr: { flag: "🇹🇷", name: "Türkçe" },
        de: { flag: "🇩🇪", name: "Deutsch" }
    };

    const STORAGE_KEY = "qmenufy-language";

    function getLanguage() {
        const saved = localStorage.getItem(STORAGE_KEY);
        return LANGUAGES[saved] ? saved : "en";
    }

    function setLanguage(language) {
        if (!LANGUAGES[language]) return;

        localStorage.setItem(STORAGE_KEY, language);
        document.documentElement.lang = language;

        document.dispatchEvent(new CustomEvent("qmenufy:languagechange", {
            detail: { language }
        }));

        document.querySelectorAll("[data-language-switcher]").forEach(createSwitcher);
    }

    function createSwitcher(root) {
        const current = getLanguage();
        const selected = LANGUAGES[current];

        root.classList.add("language-switcher");
        root.innerHTML = `
            <button class="language-trigger" type="button"
                aria-label="Select language" aria-expanded="false">
                <span class="flag">${selected.flag}</span>
                <svg class="chevron" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2">
                    <path d="m6 9 6 6 6-6"/>
                </svg>
            </button>
            <div class="language-dropdown" role="group" aria-label="Languages">
                ${Object.entries(LANGUAGES).map(([code, language]) => `
                    <button type="button" class="language-option"
                        data-language="${code}" role="radio"
                        aria-checked="${code === current}">
                        <span class="flag">${language.flag}</span>
                        <span>${language.name}</span>
                        <svg class="language-check" width="14" height="14"
                            viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" stroke-width="2.5">
                            <path d="m5 12 4 4L19 6"/>
                        </svg>
                    </button>
                `).join("")}
            </div>
        `;

        const trigger = root.querySelector(".language-trigger");

        trigger.addEventListener("click", () => {
            const open = root.classList.toggle("is-open");
            trigger.setAttribute("aria-expanded", String(open));
        });

        root.querySelectorAll("[data-language]").forEach(button => {
            button.addEventListener("click", () => {
                setLanguage(button.dataset.language);
                root.classList.remove("is-open");
            });
        });
    }

    document.addEventListener("click", event => {
        document.querySelectorAll("[data-language-switcher].is-open")
            .forEach(root => {
                if (!root.contains(event.target)) {
                    root.classList.remove("is-open");
                    root.querySelector(".language-trigger")
                        ?.setAttribute("aria-expanded", "false");
                }
            });
    });

    document.querySelectorAll("[data-language-switcher]")
        .forEach(createSwitcher);

    window.QMenuFyLanguage = {
        get: getLanguage,
        set: setLanguage,
        languages: LANGUAGES
    };

    document.documentElement.lang = getLanguage();
})();
