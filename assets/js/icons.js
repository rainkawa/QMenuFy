(() => {
    "use strict";

    function renderIcons() {
        if (!window.lucide || typeof window.lucide.createIcons !== "function") {
            console.warn("QMenuFy: Lucide Icons could not be loaded.");
            return;
        }

        window.lucide.createIcons({
            attrs: {
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", renderIcons);
    } else {
        renderIcons();
    }
})();
