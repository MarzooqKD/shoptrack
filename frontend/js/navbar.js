// navbar.js – builds the navigation bar on every page after login.
// It also sends visitors who aren't logged in to the login page.
// Needs api.js, auth.js and ui.js to be loaded first.

requireLogin();

const NAV_LINKS = [
  { href: 'dashboard.html', text: 'Dashboard' },
  { href: 'products.html', text: 'Products' },
  { href: 'categories.html', text: 'Categories' },
  { href: 'record-sale.html', text: 'Record Sale' },
  { href: 'sales.html', text: 'Sales' },
];

function buildNavbar() {
  const container = document.getElementById('navbar');
  if (!container) return;

  // Which page are we on? e.g. "products.html"
  const currentPage = window.location.pathname.split('/').pop();

  // Product form and product details count as part of "Products"
  const activePage = currentPage.startsWith('product-') ? 'products.html' : currentPage;

  const user = getCurrentUser();
  const shopName = escapeHtml(user?.shop_name || '');

  const links = NAV_LINKS.map((link) => {
    const isActive = link.href === activePage;
    return `
      <li class="nav-item">
        <a class="nav-link${isActive ? ' active' : ''}" href="${link.href}"${isActive ? ' aria-current="page"' : ''}>
          ${link.text}
        </a>
      </li>`;
  }).join('');

  container.innerHTML = `
    <nav class="navbar navbar-expand-lg navbar-dark mb-4" style="background-color: #0F4C45;">
      <div class="container">
        <a class="navbar-brand fw-bold" href="dashboard.html">ShopTrack</a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#main-nav"
                aria-controls="main-nav" aria-expanded="false" aria-label="Show menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="main-nav">
          <ul class="navbar-nav me-auto">${links}</ul>
          <span class="navbar-text me-3">${shopName}</span>
          <button id="logout-button" class="btn btn-outline-light btn-sm" type="button">Log out</button>
        </div>
      </div>
    </nav>`;

  document.getElementById('logout-button').addEventListener('click', () => logout());
}

buildNavbar();