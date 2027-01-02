import { supabase } from '../../lib/supabase'
import type { UpdateSettingsInput } from './types'

export async function updateProfileSettings(input: UpdateSettingsInput): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: input.fullName.trim() || null,
      phone: input.phone.trim() || null,
      address: input.address.trim() || null,
      theme: input.theme,
      font_scale: input.fontScale,
    })
    .eq('id', input.userId)

  if (error) throw error
}
