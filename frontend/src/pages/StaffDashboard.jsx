import { useRef, useState } from 'react'
import { post } from '../api.js'
import { EventThumbnail } from '../components/EventCard.jsx'
import { Button, PageHeading } from '../components/ui.jsx'
import { eventDate, eventPath, referralSources } from '../data/events.js'

function StaffEventCard({ event, manager }) {
  const attendanceUrl = '#/staff/attendance?event=' + event.id
  const managementUrl = '#/staff/events/' + event.id
  return (
    <article className="staff-event-card">
      <a className="staff-event-summary" href={manager ? managementUrl : attendanceUrl}>
        <EventThumbnail />
        <div className="staff-event-body">
          <h3>{event.title}</h3>
          <div className="staff-event-meta">
            <time dateTime={event.date}>{eventDate(event)}</time>
            <span>{event.booked}/{event.capacity}</span>
          </div>
          <progress value={event.booked} max={event.capacity} aria-label={'Bookings for ' + event.title} />
        </div>
      </a>
      <div className="staff-event-actions">
        {manager && <a className="text-link" href={managementUrl}>Manage event</a>}
        <a className="text-link" href={attendanceUrl}>Check-in</a>
      </div>
    </article>
  )
}

export function StaffDashboard({ events, manager }) {
  const totals = [
    { label: 'Total Events', value: events.length },
    { label: 'Total Bookings', value: events.reduce((total, event) => total + event.booked, 0) },
    { label: 'Available Spaces', value: events.reduce((total, event) => total + event.remaining, 0) },
    { label: 'Waiting list', value: events.reduce((total, event) => total + event.waitlist, 0) },
  ]

  return (
    <section className="staff-dashboard">
      <PageHeading title="Welcome back!" description="Here's an overview of your events and bookings." eyebrow={manager ? 'Manager dashboard' : 'Nurse dashboard'}>
        {manager && <Button to="/staff/events/new">Create an Event</Button>}
      </PageHeading>
      <dl className="stats-grid">
        {totals.map(stat => (
          <div className="stat-card" key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      <section className="staff-events-section">
        <div className="section-heading"><h2>{manager ? 'Upcoming Events' : 'My assigned events'}</h2></div>
        {!manager && !events.length && <p>No events have been assigned to you yet.</p>}
        <div className="staff-events-grid">
          {events.map(event => <StaffEventCard manager={manager} key={event.id} event={event} />)}
        </div>
      </section>
    </section>
  )
}

export function EventManagement({ event, bookings, nurses, onCancel, onDeleteCancelled, onDeleteEvent, busy }) {
  const [reminderState, setReminderState] = useState('ready')
  const [notice, setNotice] = useState('')
  const sending = useRef(false)
  const [reminderId] = useState(() => crypto.randomUUID())
  const [deletingEvent, setDeletingEvent] = useState(false)
  const assignedNurses = nurses.filter(nurse => event.nurseIds.includes(Number(nurse.id)))
  const [confirmation, setConfirmation] = useState(null)
  const eventBookings = bookings.filter(booking => booking.eventId === event.id)

  async function notifyCustomers() {
    if (sending.current) return
    sending.current = true
    setReminderState('sending')
    setNotice('')
    try {
      const result = await post('reminders.php', { eventId: event.id, requestId: reminderId })
      if (result.accepted !== true) throw new Error('Check the team inbox before trying again.')
      setReminderState('accepted')
      setNotice('EmailJS accepted the reminder. Check the team inbox for delivery.')
    } catch (error) {
      setReminderState(error.status === 504 ? 'unknown' : 'error')
      setNotice(error.message)
    } finally {
      sending.current = false
    }
  }

  return (
    <>
      <PageHeading title={event.title} description={event.booked + ' bookings · ' + event.remaining + ' places left · ' + event.waitlist + ' waiting'} eyebrow="Manage event">
        <Button to={'/staff/events/' + event.id + '/edit'}>Edit Event</Button>
      </PageHeading>
      <p>Assigned nurses: {assignedNurses.map(nurse => nurse.email).join(', ') || 'Unassigned'}</p>
      <div className="staff-actions">
        <Button to={'/staff/attendance?event=' + event.id} variant="outline">Attendance</Button>
        <Button to={'/staff/reports?event=' + event.id} variant="outline">Referral Report</Button>
        <Button variant="outline" onClick={notifyCustomers}
          disabled={busy || ['sending', 'accepted', 'unknown'].includes(reminderState)}>
          {reminderState === 'sending' ? 'Sending…' : 'Notify customers'}
        </Button>
      </div>
      {notice && <p className="demo-note" role="status">{notice}</p>}

      <div className="management-grid">
        <section className="panel">
          <h2>Share the event</h2>
          <p className="muted">Open the general link or a community leader's referral link.</p>
          <ul className="share-links">
            {referralSources.map(source => (
              <li key={source.id}>
                <a className="text-link" href={'#' + eventPath(event) + '?ref=' + source.id}>{source.name}</a>
                <span className="chip">QR placeholder</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h2>Bookings</h2>
          {eventBookings.length ? (
            <ul className="sample-bookings">
              {eventBookings.map(booking => (
                <li key={booking.reference}>
                  <div><strong>{booking.name}</strong><small>{booking.reference}</small></div>
                  <span className="chip">{booking.status}</span>
                  {confirmation?.reference === booking.reference && confirmation.status === booking.status ? (
                    <div>
                      <Button variant="outline" onClick={() => setConfirmation(null)}>Keep</Button>
                      <Button disabled={busy} onClick={async () => {
                        const update = booking.status === 'cancelled' ? onDeleteCancelled : onCancel
                        if (await update(booking.reference)) setConfirmation(null)
                      }}>{booking.status === 'cancelled' ? 'Confirm deletion' : 'Confirm cancellation'}</Button>
                    </div>
                  ) : (
                    <Button variant="outline" onClick={() => setConfirmation({ reference: booking.reference, status: booking.status })}>
                      {booking.status === 'cancelled' ? 'Delete cancelled booking' : 'Cancel'}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="muted">No bookings for this event yet.</p>}
        </section>
      </div>
      {deletingEvent ? (
        <section className="panel" aria-label="Confirm event deletion">
          <h2>Delete {event.title}?</h2>
          <p>This permanently removes the event, its bookings, waiting list and attendance records.</p>
          <div className="staff-actions">
            <Button variant="outline" onClick={() => setDeletingEvent(false)}>Keep event</Button>
            <Button disabled={busy} onClick={() => onDeleteEvent(event.id)}>Confirm event deletion</Button>
          </div>
        </section>
      ) : <Button variant="outline" onClick={() => setDeletingEvent(true)}>Delete event</Button>}
      <div className="staff-actions"><Button to="/staff" variant="outline">Back to Dashboard</Button></div>
    </>
  )
}

