// pages/home.js – the home page (index.html)
// Anyone can see this page. If you're already logged in, the Log in / Get started
// buttons in the header become one "Go to dashboard" button.

const homeActions = document.getElementById('home-actions');

if (isLoggedIn() && homeActions) {
  homeActions.innerHTML = `
    <a class="btn btn-primary" href="dashboard.html">
      Go to dashboard<i class="bi bi-arrow-right" aria-hidden="true"></i>
    </a>`;
}

// Keep the year in the footer up to date
document.getElementById('year').textContent = new Date().getFullYear();
