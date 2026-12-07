import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import { Button, EmptyState, Field, PageHeading } from '../components/ui.jsx'
import { eventDate, eventPath, eventTime, referralSources } from '../data/events.js'
import { navigate } from '../navigation.js'

const referralOptions = referralSources.map(source => ({ value: source.id, label: source.id === 'general' ? 'No leader / unknown' : source.name }))
const ageOptions = [
  { value: '', label: 'Select your age range' },
  { value: '18-29', label: '18-29' },
  { value: '30-39', label: '30-39' },
  { value: '40-49', label: '40-49' },
  { value: '50+', label: '50 or above' },
  { value: 'prefer-not', label: 'Prefer not to say' },
]
const incomeOptions = [
  { value: '', label: 'Select your range' },
  { value: 'below-2500', label: 'Below RM 2,500' },
  { value: '2500-3999', label: 'RM 2,500 - RM 3,999' },
  { value: '4000-plus', label: 'RM 4,000 or above' },
]

function BookingSteps({ current }) {
  return (
    <ol className="booking-steps" aria-label="Registration progress">
      {['Personal Details', 'Eligibility', 'Confirmation'].map((label, index) => (
        <li key={label} aria-current={index + 1 === current ? 'step' : undefined}>
          <span className="step-number">{index + 1}</span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}

export function BookingFlow({ event, step, referral, onBook, busy }) {
  const [requestId] = useState(() => crypto.randomUUID())
  const [draft, setDraft] = useState(null)
  const eligibility = step === 'eligibility' && draft !== null
  const startingReferral = referralSources.some(source => source.id === referral) ? referral : 'general'
  const bookingPath = eventPath(event) + '/register'
  const referralQuery = referral ? '?ref=' + encodeURIComponent(referral) : ''

  function continueToEligibility(submission) {
    submission.preventDefault()
    const fields = new FormData(submission.currentTarget)
    setDraft({
      name: fields.get('name').trim(),
      email: fields.get('email').trim(),
      phone: fields.get('phone').trim(),
      referral: fields.get('referral'),
      age: fields.get('age'),
    })
    navigate(bookingPath + '/eligibility' + referralQuery)
  }

  return (
    <section className="registration-page narrow-page">
      <PageHeading
        title={event.remaining ? 'Register for an event' : 'Join the waiting list'}
        description={event.title}
      />
      <BookingSteps current={eligibility ? 2 : 1} />
      {eligibility ? (
        <form key="eligibility" className="form-stack" onSubmit={submission => {
          submission.preventDefault()
          const fields = new FormData(submission.currentTarget)
          onBook(event, {
            ...draft, requestId, income: fields.get('income'),
            resident: fields.has('resident'), b40: fields.has('b40'), eligible: fields.has('eligible'),
          })
        }}>
          <div className="form-intro">
            <h2>B40 Eligibility Confirmation</h2>
            <p>Please confirm that you meet the following criteria.</p>
          </div>
          <Field label="Monthly Household Income" name="income" defaultValue="" options={incomeOptions} required />
          <fieldset className="eligibility-checklist">
            <legend className="sr-only">Eligibility checklist</legend>
            <label><input type="checkbox" name="resident" required /> <span>I am a Malaysian citizen or permanent resident.</span></label>
            <label><input type="checkbox" name="b40" required /> <span>My household income is within the B40 category.</span></label>
            <label><input type="checkbox" name="eligible" required /> <span>I understand this service is for eligible women only.</span></label>
          </fieldset>
          <div className="form-actions">
            <Button to={bookingPath + referralQuery} variant="outline">Back</Button>
            <Button type="submit" disabled={busy}>Continue</Button>
          </div>
        </form>
      ) : (
        <form key="details" className="form-stack" onSubmit={continueToEligibility}>
          <Field label="Full Name" name="name" autoComplete="name" placeholder="Enter your full name" defaultValue={draft?.name} pattern=".*\S.*" required />
          <Field label="Email address" name="email" type="email" autoComplete="email" pattern={String.raw`.+@.+\..+`} title="Enter an email address such as name@example.com." placeholder="Enter your email address" maxLength={254} defaultValue={draft?.email} required />
          <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" placeholder="Enter your phone number" maxLength={50} defaultValue={draft?.phone}
            pattern={String.raw`(?=(?:[^0-9]*[0-9]){7,15}[^0-9]*$)\+?[0-9 \(\)\-]+`} title="Enter 7 to 15 digits or leave this field blank." />
          <Field label="Age (optional)" name="age" options={ageOptions} defaultValue={draft?.age ?? ''} />
          <Field label="Community leader" name="referral" options={referralOptions} defaultValue={draft?.referral ?? startingReferral} />
          <div className="form-actions"><Button type="submit" disabled={busy}>Continue</Button></div>
        </form>
      )}
    </section>
  )
}

export function MyBookingsPage({ onLookup, busy }) {
  function findBooking(submission) {
    submission.preventDefault()
    const fields = new FormData(submission.currentTarget)
    onLookup({ reference: fields.get('reference').trim(), name: fields.get('name').trim() })
  }

  return (
    <section className="narrow-page">
      <PageHeading title="My Bookings" description="Enter your booking details to view or cancel your place." />
      <form className="form-stack" onSubmit={findBooking}>
        <Field label="Booking Reference Number" name="reference" placeholder="Enter your booking reference" autoCapitalize="characters" required />
        <Field label="Name" name="name" autoComplete="name" placeholder="Enter your full name" required />
        <p className="demo-note"><strong>Try a sample booking</strong><br />ROSE-REF12345 · Demo Participant</p>
        <div className="form-actions"><Button type="submit" disabled={busy}>Continue</Button></div>
      </form>
    </section>
  )
}

function BookingSummary({ event, reference }) {
  return (
    <dl className="panel booking-summary">
      <div><dt>Event</dt><dd>{event.title}</dd></div>
      <div><dt>Date</dt><dd>{eventDate(event)}</dd></div>
      <div><dt>Time</dt><dd>{eventTime(event)}</dd></div>
      <div><dt>Location</dt><dd>{event.location}</dd></div>
      <div><dt>Booking Ref</dt><dd>{reference}</dd></div>
    </dl>
  )
}

function addToCalendar(event, reference) {
  const calendarValue = value => value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;')
  const calendarDateTime = date => date.toISOString().replace(/[-:]|\.\d{3}/g, '')
  // Event times in the prototype are Malaysian local times.
  const eventTimeUtc = time => calendarDateTime(new Date(event.date + 'T' + time + ':00+08:00'))
  const calendar = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ROSE Foundation//Event Booking Prototype//EN',
    'BEGIN:VEVENT', 'UID:' + reference + '@rose.example', 'DTSTAMP:' + calendarDateTime(new Date()),
    'DTSTART:' + eventTimeUtc(event.startTime), 'DTEND:' + eventTimeUtc(event.endTime),
    'SUMMARY:' + calendarValue(event.title), 'LOCATION:' + calendarValue(event.location),
    'END:VEVENT', 'END:VCALENDAR', '',
  ]
  const url = URL.createObjectURL(new Blob([calendar.join('\r\n')], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'rose-event.ics'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function BookingResult({ booking, event, onCancel, busy, emailStatus }) {
  const [confirmCancel, setConfirmCancel] = useState(false)

  if (!booking || !event) {
    return (
      <div className="narrow-page">
        <EmptyState title="Booking not found" to="/bookings" action="Find a booking">
          Enter your booking reference and name to open your booking on this device.
        </EmptyState>
      </div>
    )
  }

  const waiting = booking.status === 'waiting'
  const cancelled = booking.status === 'cancelled'
  const title = waiting ? 'You\'re on the Waiting List' : cancelled ? 'Booking Successfully Cancelled' : 'Booking Confirmed!'
  const description = waiting
    ? 'This event is currently full. Your request has been added to the waiting list.'
    : cancelled ? 'Your place has been cancelled.' : 'Your place has been reserved.'

  return (
    <section className="status-page narrow-page">
      <div className={'status-icon status-icon--' + booking.status} aria-hidden="true">
        <Icon name={waiting ? 'hourglass' : booking.status} />
      </div>
      <div className="status-heading">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      {emailStatus === 'sent' && !cancelled && (
        <p role="status" className="muted">A confirmation email has been sent to the address you gave.</p>
      )}
      {emailStatus === 'failed' && !cancelled && (
        <p role="alert" className="muted">We couldn’t send your confirmation email. Please keep your booking reference.</p>
      )}
      
      {waiting ? (
        <div className="panel queue-card">
          <h2>Your Position</h2>
          <strong>{booking.position}</strong>
          <p>Booking Ref <b>{booking.reference}</b></p>
        </div>
      ) : (
        <BookingSummary event={event} reference={booking.reference} />
      )}

      {cancelled ? (
        <div className="status-actions"><Button to="/" variant="outline">Back to home</Button></div>
      ) : confirmCancel ? (
        <div className="status-actions cancel-panel">
          <p>Cancel your place at this event?</p>
          <Button variant="outline" onClick={() => setConfirmCancel(false)}>Keep my booking</Button>
          <Button disabled={busy} onClick={async () => { if (await onCancel(booking.reference)) setConfirmCancel(false) }}>Confirm Cancellation</Button>
        </div>
      ) : (
        <div className="status-actions">
          {!waiting && <Button variant="outline" onClick={() => addToCalendar(event, booking.reference)}>Add to Calendar</Button>}
          <Button onClick={() => setConfirmCancel(true)}>Cancel My Booking</Button>
        </div>
      )}
    </section>
  )
}
