// pages/login.js – the login page (login.html)

// Already logged in? Go straight to the dashboard.
redirectIfLoggedIn();

const loginForm = document.getElementById('login-form');
const loginButton = document.getElementById('login-button');

// The eye button that shows or hides the password (ui.js)
setupPasswordToggles();

// Sent here because the session expired (see api.js)
if (getQueryParam('expired')) {
  showMessage('Your session has expired. Please log in again', 'warning');
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  if (!email || !password) {
    showMessage('Please enter your email and password');
    return;
  }

  setLoading(loginButton, true, 'Logging in...');

  try {
    const data = await api.post('/auth/login', { email, password });
    saveSession(data.token, data.user);
    window.location.replace('dashboard.html');
  } catch (error) {
    showMessage(error.message);
    setLoading(loginButton, false);
  }
});