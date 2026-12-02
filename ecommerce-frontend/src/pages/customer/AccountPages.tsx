import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AddressBookScreen, ChangePasswordScreen, ProfileScreen } from '../../features/account'
import * as account from '../../features/account/integration'
import { ApiError } from '../../services/api/client'
import * as identity from '../../services/api/identity'
import { session, useSession } from '../../services/session'

/**
 * Route pages for the customer account area (II.10, II.10b, II.10c).
 * Rendered under <RequireRole role="customer">, so a session always exists.
 */
function useProfile() {
  const current = useSession()
  // Refresh the cached profile once per visit (name/phone/avatar may have changed elsewhere).
  useEffect(() => {
    identity.getMe().then(session.setProfile, () => undefined)
  }, [])
  return current?.profile
}

export function ProfilePage() {
  const profile = useProfile()
  if (!profile) return null
  return (
    <ProfileScreen
      profile={profile}
      onSave={account.saveProfile}
      onUploadAvatar={async (file) => {
        try {
          const objectKey = await identity.uploadAvatar(file)
          const updated = await identity.updateMe({ avatarObjectKey: objectKey })
          session.setProfile(updated)
        } catch (error) {
          if (error instanceof ApiError) return error.message || 'Không tải được ảnh đại diện.'
          return 'Không tải được ảnh đại diện. Vui lòng thử lại.'
        }
      }}
    />
  )
}

const ADDRESSES_KEY = ['identity', 'addresses'] as const

export function AddressesPage() {
  const profile = useProfile()
  const queryClient = useQueryClient()
  const addresses = useQuery({ queryKey: ADDRESSES_KEY, queryFn: identity.listAddresses })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY })

  const loadProvinces = useCallback(
    () => queryClient.fetchQuery({ queryKey: ['identity', 'provinces'], queryFn: identity.getProvinces, staleTime: Infinity }),
    [queryClient],
  )
  const loadWards = useCallback(
    (provinceCode: string) =>
      queryClient.fetchQuery({
        queryKey: ['identity', 'wards', provinceCode],
        queryFn: () => identity.getWards(provinceCode),
        staleTime: Infinity,
      }),
    [queryClient],
  )

  if (!profile) return null
  return (
    <AddressBookScreen
      fullName={profile.fullName}
      canChangePassword={profile.authMethod === 'LOCAL'}
      addresses={addresses.data?.data ?? []}
      maxAddresses={addresses.data?.meta?.maxAddresses}
      loading={addresses.isPending}
      error={addresses.isError ? 'Không tải được sổ địa chỉ. Vui lòng thử lại.' : undefined}
      onRetry={() => addresses.refetch()}
      onCreate={async (values) => {
        const result = await account.createAddress(values)
        if (!result) await refresh()
        return result
      }}
      onUpdate={async (address, values) => {
        const result = await account.updateAddress(address, values)
        if (!result) await refresh()
        return result
      }}
      onDelete={async (addressId) => {
        const message = await account.deleteAddress(addressId)
        if (!message) await refresh()
        return message
      }}
      loadProvinces={loadProvinces}
      loadWards={loadWards}
    />
  )
}

export function ChangePasswordPage() {
  const profile = useProfile()
  const navigate = useNavigate()
  if (!profile) return null
  if (profile.authMethod !== 'LOCAL') return <Navigate to="/account" replace />
  return (
    <ChangePasswordScreen
      fullName={profile.fullName}
      onSubmit={account.changePassword}
      onSuccess={() => {
        session.clear()
        navigate('/login', { replace: true })
      }}
    />
  )
}
