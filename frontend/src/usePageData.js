import { useEffect, useState } from 'react'
import { api } from './api.js'

async function readPage(scope, signal) {
  const session = await api('staff.php', { signal })
  const staffPage = scope.startsWith('/staff') && session.signedIn
  const eventRequest = staffPage ? 'events.php?view=staff' : 'events.php'
  const { events, nurses = [] } = await api(eventRequest, { signal })
  let bookings = []
  let booking = null
  if (staffPage) {
    const list = await api('bookings.php', { signal })
    bookings = list.bookings
  } else if (scope.startsWith('booking/') && session.role !== 'nurse') {
    const reference = scope.slice('booking/'.length)
    try {
      const result = await api('bookings.php?reference=' + encodeURIComponent(reference), { signal })
      booking = result.booking
    } catch (error) {
      if (error.status !== 404) throw error
    }
  }
  return { events, bookings, booking, nurses, role: session.role, signedIn: session.signedIn }
}

export default function usePageData(scope) {
  const [snapshot, setSnapshot] = useState(null)
  const [failure, setFailure] = useState(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    async function load() {
      if (loading) return
      loading = true
      try {
        const data = await readPage(scope, controller.signal)
        if (!controller.signal.aborted) {
          setSnapshot({ scope, data })
          setFailure(null)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401 || error.status === 403) setSnapshot(null)
          setFailure({ scope, message: error.message })
        }
      } finally {
        loading = false
      }
    }
    load()
    const refreshVisible = () => { if (!document.hidden) load() }
    window.addEventListener('focus', refreshVisible)
    const timer = window.setInterval(refreshVisible, 15000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshVisible)
    }
  }, [scope, revision])

  return {
    data: snapshot?.scope === scope ? snapshot.data : null,
    error: failure?.scope === scope ? failure.message : '',
    refresh: () => setRevision(value => value + 1),
    clear: () => { setSnapshot(null); setFailure(null) },
  }
}
