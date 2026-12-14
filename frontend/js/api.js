// api.js – the one place where the frontend talks to the backend.
// Every page uses api.get, api.post, api.put and api.delete.

// Use the local backend on your computer, and the live one everywhere else
const API_URL =
  location.hostname === '127.0.0.1' || location.hostname === 'localhost'
    ? 'http://localhost:5001/api'
    : 'https://shoptrack-api.onrender.com/api'; // change to your Render address

// The name we save the login token under in the browser
const TOKEN_KEY = 'shoptrack_token';

// Send one request to the backend.
// Returns the data the server sent back, or throws an Error with a message ready to show.
async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = {};

  // Tell the server we're sending JSON (only when there is a body)
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  // Add the login token, if we have one
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // 1. Send the request
  let response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    // fetch only fails like this when the server can't be reached at all
    throw new Error('Could not reach the server. Check your internet connection and try again');
  }

  // 2. Read the answer (some answers might not be JSON)
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  // 3. Logged in, but the server says the token is no good: log out
  if (response.status === 401 && token && path !== '/auth/login') {
    logout('expired'); // from auth.js
    throw new Error('Your session has expired. Please log in again');
  }

  // 4. Any other error: use the server's message
  if (!response.ok) {
    const error = new Error(data?.error || 'Something went wrong. Please try again');
    error.status = response.status;
    throw error;
  }

  return data;
}

// Short, readable names for each kind of request
const api = {
  get: (path) => apiRequest(path),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
}; 