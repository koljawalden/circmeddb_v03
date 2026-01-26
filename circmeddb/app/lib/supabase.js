import { createClient } from '@supabase/supabase-js'

// Initialize Supabase client
// Replace these with your actual Supabase project URL and anon key
// You can get these from your Supabase project settings
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qqhxucfglymkxtxtxisi.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_0XlC2Ief77Tnfx9gYleYxw_u8ixLsYh'

// Only create client if we have valid credentials
if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('Supabase credentials not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY');
}

export const supabase = supabaseUrl && supabaseAnonKey 
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null

