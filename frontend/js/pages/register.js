// pages/register.js – the register page (register.html)

// Already logged in? Go straight to the dashboard.
redirectIfLoggedIn();

const registerForm = document.getElementById('register-form');
const registerButton = document.getElementById('register-button');

// The eye buttons that show or hide the passwords (ui.js)
setupPasswordToggles();

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();

  const fullName = document.getElementById('full-name').value.trim();
  const shopName = document.getElementById('shop-name').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirm-password').value;

  // Quick checks before asking the server
  if (!fullName || !shopName || !email || !password) {
    showMessage('Please fill in every field');
    return;
  }
  if (password.length < 8) {
    showMessage('Password must be at least 8 characters');
    return;
  }
  if (password !== confirmPassword) {
    showMessage('The two passwords do not match');
    return;
  }

  setLoading(registerButton, true, 'Creating account...');

  try {
    const data = await api.post('/auth/register', {
      full_name: fullName,
      shop_name: shopName,
      email,
      password,
    });
    saveSession(data.token, data.user);
    window.location.replace('dashboard.html');
  } catch (error) {
    showMessage(error.message);
    setLoading(registerButton, false);
  }
});