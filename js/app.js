(() => {
  const pages = [...document.querySelectorAll(".page")];
  const navLinks = [...document.querySelectorAll(".nav-link[data-page]")];
  const sidebar = document.getElementById("sidebar");
  const mobileMenu = document.getElementById("mobileMenu");
  const breadcrumb = document.getElementById("breadcrumbCurrent");

  const titles = {
    inicio: "Visão geral",
    clientes: "Clientes",
    orcamentos: "Orçamentos",
    calculadora: "Calculadora",
    carga: "Cubagem e carga",
    configuracoes: "Configurações"
  };

  function showPage(name) {
    const target = document.getElementById(`page-${name}`);
    if (!target) return;

    pages.forEach(page => page.classList.toggle("active", page === target));
    navLinks.forEach(link => link.classList.toggle("active", link.dataset.page === name));
    breadcrumb.textContent = titles[name] || "Visão geral";
    sidebar.classList.remove("open");
    mobileMenu.setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  navLinks.forEach(link => {
    link.addEventListener("click", () => showPage(link.dataset.page));
  });

  document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.go));
  });

  mobileMenu.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("open");
    mobileMenu.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      sidebar.classList.remove("open");
      mobileMenu.setAttribute("aria-expanded", "false");
    }
  });

  const now = new Date();
  const dateLabel = document.getElementById("todayLabel");
  const yearLabel = document.getElementById("yearLabel");
  dateLabel.textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "2-digit", month: "long"
  }).format(now);
  yearLabel.textContent = now.getFullYear();
})();