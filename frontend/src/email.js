import emailjs from '@emailjs/browser'

const env = import.meta.env

async function sendEmail(templateId, params) {
  if (!env.VITE_EMAILJS_PUBLIC_KEY || !templateId) throw new Error('Email is not configured.')
  await emailjs.send(env.VITE_EMAILJS_SERVICE_ID, templateId, params, {
    publicKey: env.VITE_EMAILJS_PUBLIC_KEY,
  })
}

export const sendBookingEmail = (event, booking, draft) =>
  sendEmail(env.VITE_EMAILJS_BOOKING_TEMPLATE, {
    to_email: draft.email,
    name: draft.name,
    event_title: event.title,
    event_date: event.date,
    event_time: event.startTime + '–' + event.endTime,
    event_location: event.location,
    reference: booking.reference,
    status_message: booking.status === 'waiting'
      ? 'The event is full, so you are on the waiting list. We will email you if a place opens.'
      : 'Your place is confirmed.',
  })

export const sendDemoNotification = event =>
  sendEmail(env.VITE_EMAILJS_NOTIFY_TEMPLATE, {
    event_title: event.title,
    event_date: event.date,
    event_time: event.startTime + '–' + event.endTime,
    event_location: event.location,
    booked: event.booked,
    waitlist: event.waitlist,
    remaining: event.remaining,
  })