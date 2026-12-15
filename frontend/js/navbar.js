// navbar.js – builds the sidebar and the top bar on every page after login.
// It also sends visitors who aren't logged in to the login page.
// Needs api.js, auth.js and ui.js to be loaded first, and Bootstrap's JS
// (for the slide-out menu on phones).
//
// HTML contract – every app page has:
//   <aside id="sidebar" class="sidebar offcanvas-lg offcanvas-start" ...></aside>
//   <header id="topbar" class="topbar"></header>

requireLogin();

const NAV_LINKS = [
  { href: 'dashboard.html', text: 'Dashboard', icon: 'bi-grid' },
  { href: 'products.html', text: 'Products', icon: 'bi-box-seam' },
  { href: 'categories.html', text: 'Categories', icon: 'bi-tags' },
  { href: 'record-sale.html', text: 'Record Sale', icon: 'bi-cart3' },
  { href: 'sales.html', text: 'Sales', icon: 'bi-receipt' },
];

// Which page are we on? e.g. "products.html"
const currentPage = window.location.pathname.split('/').pop() || 'dashboard.html';

// Product form and product details count as part of "Products"
const activePage = currentPage.startsWith('product-') ? 'products.html' : currentPage;

// "Marzooq Provisions" → "MP"
function getInitials(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => word[0].toUpperCase()).join('');
  return letters || '?';
}

// ---------- Sidebar ----------

function buildSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;

  const links = NAV_LINKS.map((link) => {
    const isActive = link.href === activePage;
    return `
      <li>
        <a class="sidebar-link${isActive ? ' active' : ''}" href="${link.href}"${isActive ? ' aria-current="page"' : ''}>
          <i class="bi ${link.icon}" aria-hidden="true"></i>${link.text}
        </a>
      </li>`;
  }).join('');

  sidebar.innerHTML = `
    <div class="offcanvas-header">
      <span class="visually-hidden" id="sidebar-title">Menu</span>
      <button type="button" class="btn-close ms-auto" data-bs-dismiss="offcanvas" data-bs-target="#sidebar" aria-label="Close menu"></button>
    </div>
    <div class="offcanvas-body">
      <a class="brand" href="dashboard.html" aria-label="ShopTrack, go to dashboard">
        <img src="img/logo-icon.svg" alt="">
        <span class="brand-name" aria-hidden="true">SHOPTRACK</span>
      </a>
      <nav aria-label="Main">
        <ul class="sidebar-nav">${links}</ul>
      </nav>
      <button id="logout-button" class="sidebar-link sidebar-logout" type="button">
        <i class="bi bi-box-arrow-left" aria-hidden="true"></i>Log out
      </button>
    </div>`;

  sidebar.setAttribute('aria-labelledby', 'sidebar-title');
  document.getElementById('logout-button').addEventListener('click', () => logout());
}

// ---------- Top bar ----------

function buildTopbar() {
  const topbar = document.getElementById('topbar');
  if (!topbar) return;

  const user = getCurrentUser();
  const shopName = escapeHtml(user?.shop_name || '');
  const fullName = escapeHtml(user?.full_name || '');
  const initials = escapeHtml(getInitials(user?.shop_name || user?.full_name));

  // The Products page has its own search box, so we don't show a second one there
  const showSearch = currentPage !== 'products.html';

  const search = showSearch
    ? `
      <form id="topbar-search" class="topbar-search" role="search" action="products.html">
        <label for="topbar-search-input" class="visually-hidden">Search products</label>
        <i class="bi bi-search" aria-hidden="true"></i>
        <input id="topbar-search-input" class="form-control" type="search" name="search"
               placeholder="Search products..." autocomplete="off">
      </form>`
    : '';

  topbar.innerHTML = `
    <button class="btn btn-icon menu-button" type="button" data-bs-toggle="offcanvas"
            data-bs-target="#sidebar" aria-controls="sidebar" aria-label="Open menu">
      <i class="bi bi-list" aria-hidden="true"></i>
    </button>
    ${search}
    <div class="topbar-right">
      <a id="bell-link" class="bell-link" href="products.html?low_stock=true" aria-label="Low stock products">
        <i class="bi bi-bell" aria-hidden="true"></i>
        <span id="bell-badge" class="bell-badge" hidden></span>
      </a>
      <div class="user-box">
        <span class="user-initials" aria-hidden="true">${initials}</span>
        <div class="user-text">
          <div class="user-shop">${shopName}</div>
          <div class="user-name">${fullName}</div>
        </div>
      </div>
    </div>`;

  // Empty search? Stay on this page instead of opening Products with nothing typed
  const form = document.getElementById('topbar-search');
  form?.addEventListener('submit', (event) => {
    const input = document.getElementById('topbar-search-input');
    if (!input.value.trim()) {
      event.preventDefault();
      input.focus();
    }
  });
}

// The red number on the bell: how many products are low or out of stock
async function updateBell() {
  const badge = document.getElementById('bell-badge');
  const bell = document.getElementById('bell-link');
  if (!badge || !bell) return;

  try {
    const { products } = await api.get('/products?low_stock=true');
    const count = products.length;

    badge.hidden = count === 0;
    badge.textContent = count > 99 ? '99+' : String(count);
    bell.setAttribute(
      'aria-label',
      count === 0
        ? 'No products low on stock'
        : `${count} ${count === 1 ? 'product' : 'products'} low on stock`
    );
  } catch {
    // The bell is a nice extra: if it fails, the page itself still works
    badge.hidden = true;
  }
}

buildSidebar();
buildTopbar();
updateBell();
