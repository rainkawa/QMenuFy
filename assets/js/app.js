(() => {
    "use strict";

    const yearElement = document.getElementById("currentYear");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }

    console.info("QMenuFy v0.1.0 initialized.");
})();
