'use client'

import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/types/supabase'

export const DEMO_USERS: Record<string, { id: string; email: string; full_name: string; password: string }> = {
  'dilip@ajaiadocs.com': {
    id: 'd1111111-1111-4111-a111-111111111111',
    email: 'dilip@ajaiadocs.com',
    full_name: 'Dilip',
    password: 'DemoPassword123!',
  },
  'alex@ajaiadocs.com': {
    id: 'a2222222-2222-4222-a222-222222222222',
    email: 'alex@ajaiadocs.com',
    full_name: 'Alex',
    password: 'DemoPassword123!',
  },
}

const LOCAL_SESSION_KEY = 'ajaia_current_user'

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  return Boolean(url && key && !url.includes('placeholder') && !url.includes('your-project-id'))
}

export async function getCurrentUser(): Promise<Profile | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return null

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (profile) return profile

      return {
        id: user.id,
        email: user.email ?? '',
        full_name: (user.user_metadata?.full_name as string) ?? user.email?.split('@')[0] ?? 'User',
        avatar_url: null,
        created_at: user.created_at,
      }
    } catch {
      // Fallback to local session
    }
  }

  // Local / Demo Mode Session
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY)
    if (raw) {
      try {
        return JSON.parse(raw) as Profile
      } catch {
        return null
      }
    }
  }

  return null
}

export async function signInUser(email: string, password: string): Promise<{ success: boolean; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase()

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
      if (!error) return { success: true }
      // If error from Supabase, return message
      return { success: false, error: error.message }
    } catch (err: any) {
      return { success: false, error: err.message || 'Authentication failed.' }
    }
  }

  // Local / Demo Mode Authentication
  const demoUser = DEMO_USERS[normalizedEmail]
  if (demoUser) {
    if (password !== demoUser.password) {
      return { success: false, error: 'Invalid password. (Use DemoPassword123!)' }
    }
    const profile: Profile = {
      id: demoUser.id,
      email: demoUser.email,
      full_name: demoUser.full_name,
      avatar_url: null,
      created_at: new Date().toISOString(),
    }
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(profile))
    document.cookie = `ajaia_session=${profile.id}; path=/; max-age=86400`
    return { success: true }
  }

  // If custom email in local mode, allow instant login
  const customProfile: Profile = {
    id: `local-user-${Date.now()}`,
    email: normalizedEmail,
    full_name: normalizedEmail.split('@')[0],
    avatar_url: null,
    created_at: new Date().toISOString(),
  }
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(customProfile))
  document.cookie = `ajaia_session=${customProfile.id}; path=/; max-age=86400`
  return { success: true }
}

export async function signUpUser(fullName: string, email: string, password: string): Promise<{ success: boolean; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase()

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { data: { full_name: fullName.trim() } },
      })
      if (!error) return { success: true }
      return { success: false, error: error.message }
    } catch (err: any) {
      return { success: false, error: err.message || 'Registration failed.' }
    }
  }

  // Local Mode Registration
  const profile: Profile = {
    id: `local-user-${Date.now()}`,
    email: normalizedEmail,
    full_name: fullName.trim(),
    avatar_url: null,
    created_at: new Date().toISOString(),
  }
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(profile))
  document.cookie = `ajaia_session=${profile.id}; path=/; max-age=86400`
  return { success: true }
}

export async function signOutUser(): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
    } catch {
      // Ignore
    }
  }

  if (typeof window !== 'undefined') {
    localStorage.removeItem(LOCAL_SESSION_KEY)
    document.cookie = 'ajaia_session=; path=/; max-age=0'
  }
}
