import { useState } from 'react'
import { Button, EmptyState, Field, PageHeading } from '../components/ui.jsx'

export default function AttendancePage({ events, bookings, initialEvent, onCheckIn, onWalkIn, busy }) {
  const [eventId, setEventId] = useState(initialEvent)
  const [query, setQuery] = useState('')
  const [walkInId, setWalkInId] = useState(null)
  const showWalkIn = Boolean(walkInId)
  const event = events.find(item => item.id === eventId) ?? events[0]
  const search = query.trim().toLowerCase()
  const attendees = bookings.filter(booking => booking.eventId === event?.id
    && booking.status === 'confirmed'
    && (booking.name.toLowerCase().includes(search) || booking.phone.includes(search) || booking.email?.toLowerCase().includes(search)))

  return (
    <section>
      <PageHeading title="Event Attendance" description="Find a booking and mark the participant as checked in." eyebrow="Staff check-in">
        {onWalkIn && <Button variant="outline" disabled={!event?.remaining} aria-expanded={showWalkIn} onClick={() => setWalkInId(showWalkIn ? null : crypto.randomUUID())}>
          {showWalkIn ? 'Close Walk-in Form' : 'Add Walk-in'}
        </Button>}
      </PageHeading>
      {!events.length && <p className="panel" role="status">There are no events available for attendance.</p>}
      <div className="filter-grid">
        <Field label="Select event" value={event?.id ?? ''} onChange={change => {
          setEventId(change.target.value)
          setWalkInId(null)
        }} options={events.map(item => ({ value: item.id, label: item.title }))} />
        <Field label="Search attendees" type="search" placeholder="Search name, email or phone..." icon="person-muted" value={query} onChange={change => setQuery(change.target.value)} />
      </div>

      {showWalkIn && event?.remaining > 0 && (
        <form className="panel form-stack walk-in-form" onSubmit={async submission => {
          submission.preventDefault()
          const data = new FormData(submission.currentTarget)
          const email = data.get('email').trim()
          const phone = data.get('phone').trim()
          if (!email && !phone) {
            const input = submission.currentTarget.elements.email
            input.setCustomValidity('Enter an email address or a phone number.')
            input.reportValidity()
            input.setCustomValidity('')
            return
          }
          const saved = await onWalkIn(event, {
            name: data.get('name').trim(), email, phone, requestId: walkInId,
          })
          if (saved) setWalkInId(null)
        }}>
          <h2>Add eligible walk-in</h2>
          <Field label="Full Name" name="name" pattern=".*\S.*" required />
          <p>Enter an email address or a phone number so staff can contact the participant.</p>
          <Field label="Email address" name="email" type="email" autoComplete="email" maxLength={254}
            pattern={String.raw`.+@.+\..+`} title="Enter an email address such as name@example.com." />
          <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" maxLength={50} pattern=".*[0-9].*" />
          <Button type="submit" disabled={busy}>Add and Check In</Button>
        </form>
      )}

      <section className="attendance-list-section" aria-labelledby="attendees-title">
        <div className="section-heading"><h2 id="attendees-title">Attendees</h2></div>
        {attendees.length ? (
          <ul className="attendance-list">
            {attendees.map(attendee => (
              <li key={attendee.reference} className="attendance-row">
                <div><strong>{attendee.name}</strong><small>{attendee.phone || attendee.email || 'No contact details'}</small></div>
                {attendee.attended ? (
                  <div><span className="chip chip--success">Checked in</span>{' '}
                    <Button className="button--small" variant="outline" disabled={busy} onClick={() => onCheckIn(attendee.reference, false)}
                      aria-label={'Undo check-in for ' + attendee.name}>Undo check-in</Button></div>
                ) : (
                  <Button className="button--small" disabled={busy} onClick={() => onCheckIn(attendee.reference, true)} aria-label={'Check in ' + attendee.name}>Check-in</Button>
                )}
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No matching attendees">Try another search or select a different event.</EmptyState>}
      </section>
    </section>
  )
}
