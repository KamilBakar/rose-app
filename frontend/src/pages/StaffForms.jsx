import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import { Button, Field, PageHeading } from '../components/ui.jsx'

export function StaffLogin({ onSignIn, busy }) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <section className="auth-page narrow-page">
      <div className="status-icon status-icon--waiting"><Icon name="lock" /></div>
      <PageHeading title="Staff Login" description="Sign in to access event management features." />
      <form className="form-stack" onSubmit={submission => {
        submission.preventDefault()
        const fields = new FormData(submission.currentTarget)
        onSignIn({ email: fields.get('email'), password: fields.get('password') })
      }}>
        <Field label="Email address" name="email" type="email" placeholder="Email address" icon="person-muted" autoComplete="off" hideLabel required />
        <Field
          label="Password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Enter your password"
          icon="person-muted"
          autoComplete="off"
          hideLabel
          required
          end={<button type="button" className="field-end icon-button" aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword(value => !value)}>
            {showPassword ? 'Hide' : <Icon name="eye-off" />}
          </button>}
        />
        {import.meta.env.DEV && (
          <p className="demo-note">Local test account · staff@example.com / demo123</p>
        )}
        <div className="auth-actions">
          <Button type="submit" disabled={busy}>Sign In</Button>
        {import.meta.env.DEV && (
            <Button variant="outline" disabled={busy} onClick={() => onSignIn({ email: 'staff@example.com', password: 'demo123' })}>Use Demo Access</Button>
        )}
          <a href="#/staff/forgot-password" className="text-link">Forgot password?</a>
        </div>
      </form>
    </section>
  )
}

export function ForgotPasswordPage() {
  return (
    <section className="auth-page narrow-page">
      <div className="status-icon status-icon--waiting"><Icon name="contact-person" /></div>
      <PageHeading title="Please contact company staff" description="Ask your ROSE team administrator for help accessing your account." />
      <Button to="/staff/login" variant="outline">Back to Staff Login</Button>
    </section>
  )
}

export function EventForm({ event, nurses, onSave, busy }) {
  const [error, setError] = useState('')
  const [requestId] = useState(() => crypto.randomUUID())

  function save(submission) {
    submission.preventDefault()
    const fields = new FormData(submission.currentTarget)
    const startTime = fields.get('startTime')
    const endTime = fields.get('endTime')

    if (endTime <= startTime) {
      setError('Choose an end time after the start time.')
      return
    }

    onSave({
      requestId,
      title: fields.get('title').trim(),
      description: fields.get('description').trim(),
      location: fields.get('location').trim(),
      date: fields.get('date'),
      startTime,
      endTime,
      capacity: Number(fields.get('capacity')),
      nurseIds: fields.getAll('nurseIds').map(Number),
    }, event?.id)
  }

  return (
    <section className="narrow-page">
      <PageHeading title={event ? 'Edit an Event' : 'Create an Event'} />
      <form className="form-stack" onSubmit={save} onInput={() => setError('')}>
        <Field label="Event Title" name="title" placeholder="e.g. Women’s Health Screening" defaultValue={event?.title} pattern=".*\S.*" required />
        <Field label="Description" name="description" placeholder="Enter event description" defaultValue={event?.description} rows={2} multiline required />
        <Field label="Location" name="location" placeholder="e.g. Community Center A" defaultValue={event?.location} pattern=".*\S.*" required />
        <div className="event-form-dates">
          <Field label="Date" name="date" type="date" defaultValue={event?.date} required />
          <Field label="Start time" name="startTime" type="time" defaultValue={event?.startTime} required />
          <Field label="End time" name="endTime" type="time" defaultValue={event?.endTime} required />
        </div>
        <fieldset className="nurse-checklist">
          <legend>Assigned nurses</legend>
          {nurses.map(nurse => (
            <label key={nurse.id}>
              <input type="checkbox" name="nurseIds" value={nurse.id}
                defaultChecked={event?.nurseIds.includes(Number(nurse.id)) ?? false} />
              <span>{nurse.email}</span>
            </label>
          ))}
          {!nurses.length && <p className="muted">No active nurses are available.</p>}
        </fieldset>
        <Field label="Maximum Capacity" name="capacity" type="number" min={Math.max(1, event?.booked ?? 0)} step="1" placeholder="e.g. 100" defaultValue={event?.capacity} required />
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions"><Button type="submit" disabled={busy}>{event ? 'Save Changes' : 'Continue'}</Button></div>
      </form>
    </section>
  )
}
