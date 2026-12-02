/**
 * Account screens II.10, II.10b, II.10c (+ popup II.P5) from Figma
 * "[UET] Cloud Project — UI Design". Wired to identity-service via ./integration.
 * Render inside <CustomerShell>.
 */
export { default as ProfileScreen } from './screens/ProfileScreen' // II.10
export { default as AddressBookScreen } from './screens/AddressBookScreen' // II.10b
export { default as ChangePasswordScreen } from './screens/ChangePasswordScreen' // II.10c
export { default as AddressFormModal } from './components/AddressFormModal' // II.P5 (also used by II.P4 / checkout)
export { default as AccountShell } from './components/AccountShell'
export { formatAddress } from './format'
export type * from './types'
