// auth.js – remembers who is logged in, protects pages, and logs out.
// Needs api.js to be loaded first (it uses TOKEN_KEY).

const USER_KEY = 'shoptrack_user';

// Save the token and user after logging in or registering
function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

// Is someone logged in on this browser?
function isLoggedIn() {
  return Boolean(localStorage.getItem(TOKEN_KEY));
}

// The logged-in user's details, or null
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

// Use at the top of every page that needs a logged-in user
function requireLogin() {
  if (!isLoggedIn()) {
    window.location.replace('index.html');
  }
}

// Use on the Login and Register pages: logged-in users go straight to the dashboard
function redirectIfLoggedIn() {
  if (isLoggedIn()) {
    window.location.replace('dashboard.html');
  }
}

// Forget the session and go back to the login page
function logout(reason) {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  const query = reason === 'expired' ? '?expired=1' : '';
  window.location.replace(`index.html${query}`);
}