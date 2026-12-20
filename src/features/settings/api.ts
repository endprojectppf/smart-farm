import { supabase } from '../../lib/supabase'
import type { NotifyChannel } from '../../types/db'
import type { UpdateSettingsInput } from './types'

export async function updateProfileSettings(input: UpdateSettingsInput): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: input.fullName.trim() || null,
      phone: input.phone.trim() || null,
      address: input.address.trim() || null,
      notify_channel: input.notifyChannel,
      theme: input.theme,
      font_scale: input.fontScale,
    })
    .eq('id', input.userId)

  if (error) throw error
}

export async function fetchMyNotifications(
  userId: string,
): Promise<Array<{ id: string; message: string | null; created_at: string }>> {
  const { data, error } = await supabase
    .from('mock_notifications')
    .select('id, message, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5)
  if (error) throw error
  return (data ?? []) as Array<{ id: string; message: string | null; created_at: string }>
}

export async function createMockNotification(
  userId: string,
  channel: NotifyChannel,
  message: string,
): Promise<void> {
  const { error } = await supabase.from('mock_notifications').insert({
    user_id: userId,
    channel,
    message,
  })
  if (error) throw error
}
