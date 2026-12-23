const env = import.meta.env

// The sample values from .env.example must never be shown as real accounts.
const real = value => (value && !/000-0000|1234-5678/.test(value) ? value : '')

const accounts = {
  GCash: {
    name: env.VITE_PAYMENT_GCASH_NAME || 'Diamond Hitters',
    number: real(env.VITE_PAYMENT_GCASH_NUMBER),
    qr: env.VITE_PAYMENT_QR_URL
  },
  Maya: {
    name: env.VITE_PAYMENT_MAYA_NAME || 'Diamond Hitters',
    number: real(env.VITE_PAYMENT_MAYA_NUMBER),
    qr: env.VITE_PAYMENT_MAYA_QR_URL
  },
  Bank: {
    name: env.VITE_PAYMENT_BANK_NAME || 'Bank transfer',
    number: real(env.VITE_PAYMENT_BANK_NUMBER)
  }
}

export const paymentAccounts = accounts
export const paymentMethods = accounts.Bank.number ? ['GCash', 'Maya', 'Bank'] : ['GCash', 'Maya']
