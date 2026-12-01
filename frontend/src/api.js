export async function api(endpoint, { method = 'GET', data, signal } = {}) {
  let response
  try {
    response = await fetch(import.meta.env.BASE_URL + 'api/' + endpoint, {
      method, signal, credentials: 'same-origin', cache: 'no-store',
      headers: data ? { 'Content-Type': 'application/json' } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Cannot reach the ROSE booking service. Check the connection and try again.', { cause: error })
  }

  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    const error = new Error(result?.error ?? 'The ROSE booking service did not return JSON. Check the API address and server configuration.')
    error.status = response.status
    throw error
  }
  return result
}

export const post = (endpoint, data) => api(endpoint, { method: 'POST', data })
