export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          trial_start: string;
          trial_end: string;
          subscription_status: 'trial' | 'active' | 'expired';
        };
        Insert: {
          id: string;
          email: string;
          trial_start?: string;
          trial_end?: string;
          subscription_status?: 'trial' | 'active' | 'expired';
        };
        Update: {
          id?: string;
          email?: string;
          trial_start?: string;
          trial_end?: string;
          subscription_status?: 'trial' | 'active' | 'expired';
        };
        Relationships: [
          {
            foreignKeyName: 'users_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      subscription_status_type: 'trial' | 'active' | 'expired';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type UserRow = Database['public']['Tables']['users']['Row'];
export type UserInsert = Database['public']['Tables']['users']['Insert'];
export type UserUpdate = Database['public']['Tables']['users']['Update'];
