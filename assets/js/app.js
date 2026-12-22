(() => {
    "use strict";

    const yearElement = document.getElementById("currentYear");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }

    console.info("QMenuFy v0.2.0 initialized.");
})();
