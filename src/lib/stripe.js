import { loadStripe } from '@stripe/stripe-js'

/* Stripe.js is loaded only when a card form is shown, with the publishable key from the API. */
const cache = {}
export const getStripe = key => (key ? (cache[key] ||= loadStripe(key)) : Promise.resolve(null))

export const STRIPE_APPEARANCE = {
  theme: 'stripe',
  variables: { colorPrimary: '#0f4c81', borderRadius: '8px', fontFamily: 'Montserrat, Helvetica Neue, Arial, sans-serif' },
}
