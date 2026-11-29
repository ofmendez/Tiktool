const SESSION_ENDPOINT = '/api/auth/session'

export async function login(password) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  return response.ok
}

export async function isAuthenticated(signal) {
  const response = await fetch(SESSION_ENDPOINT, {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  })
  return response.ok
}

export async function logout() {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
  } catch {
    // The UI still leaves protected routes if the server is temporarily offline.
  }
}
