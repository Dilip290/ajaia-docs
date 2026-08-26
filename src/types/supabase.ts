// Ajaia Docs — Supabase TypeScript types

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          created_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          created_at?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          id: string
          title: string
          content: string
          owner_id: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          title?: string
          content?: string
          owner_id: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          content?: string
          owner_id?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'documents_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      document_shares: {
        Row: {
          id: string
          document_id: string
          user_id: string
          permission: 'editor' | 'viewer'
          created_at: string
        }
        Insert: {
          id?: string
          document_id: string
          user_id: string
          permission?: 'editor' | 'viewer'
          created_at?: string
        }
        Update: {
          id?: string
          document_id?: string
          user_id?: string
          permission?: 'editor' | 'viewer'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'document_shares_document_id_fkey'
            columns: ['document_id']
            isOneToOne: false
            referencedRelation: 'documents'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'document_shares_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// Convenience types
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Document = Database['public']['Tables']['documents']['Row']
export type DocumentShare = Database['public']['Tables']['document_shares']['Row']

export type DocumentWithOwner = Document & {
  owner: Profile
}

export type ShareWithUser = DocumentShare & {
  user: Profile
}
