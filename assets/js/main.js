document.querySelectorAll("[data-year]").forEach(el => {
  el.textContent = new Date().getFullYear();
});

// Accessible mobile navigation.
const menuButton = document.getElementById("menu-toggle");
const navLinks = document.getElementById("nav-links");

if (menuButton && navLinks) {
  const setMenuOpen = open => {
    navLinks.classList.toggle("open", open);
    menuButton.setAttribute("aria-expanded", String(open));
  };

  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });

  navLinks.addEventListener("click", event => {
    if (event.target.closest("a")) setMenuOpen(false);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      setMenuOpen(false);
      menuButton.focus();
    }
  });

  document.addEventListener("click", event => {
    if (
      menuButton.getAttribute("aria-expanded") === "true" &&
      !navLinks.contains(event.target) &&
      !menuButton.contains(event.target)
    ) {
      setMenuOpen(false);
    }
  });
}

// Frontend-only domain syntax check. This does not query a registrar.
const domainForm = document.getElementById("domain-search");

if (domainForm) {
  domainForm.addEventListener("submit", event => {
    event.preventDefault();

    const field = document.getElementById("domain");
    const feedback = document.getElementById("search-feedback");
    if (!field || !feedback) return;

    const value = field.value.trim();
    const labels = value.split(".");
    const validLabels = labels.every(label =>
      label.length >= 1 &&
      label.length <= 63 &&
      /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label)
    );

    if (
      value.length > 253 ||
      labels.length < 2 ||
      !validLabels ||
      labels[labels.length - 1].length < 2
    ) {
      feedback.textContent = "Enter a valid domain-style name. Use at least two labels, with no spaces or labels beginning or ending with a hyphen.";
      return;
    }

    feedback.textContent =
      'Your search for "' + value +
      '" is ready for a live availability provider. Live checks are not connected yet.';
  });
}

// Kept as a guarded preview handler for any future enabled contact form.
const contactForm = document.getElementById("contact-form");
if (contactForm) {
  contactForm.addEventListener("submit", event => {
    event.preventDefault();
    const status = document.getElementById("contact-status");
    if (status) {
      status.textContent =
        "The contact form is a preview. Message delivery is not connected.";
    }
  });
}
