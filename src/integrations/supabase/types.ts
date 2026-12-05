export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      attendance_records: {
        Row: {
          check_in_method: Database["public"]["Enums"]["check_in_method"]
          id: string
          recorded_by: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          timestamp: string
          youth_id: string
        }
        ComputedFields: never
        Insert: {
          check_in_method?: Database["public"]["Enums"]["check_in_method"]
          id?: string
          recorded_by?: string | null
          session_id: string
          status?: Database["public"]["Enums"]["attendance_status"]
          timestamp?: string
          youth_id: string
        }
        Update: {
          check_in_method?: Database["public"]["Enums"]["check_in_method"]
          id?: string
          recorded_by?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          timestamp?: string
          youth_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "attendance_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_youth_id_fkey"
            columns: ["youth_id"]
            isOneToOne: false
            referencedRelation: "youth"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_sessions: {
        Row: {
          attendance_kind: string
          created_at: string
          created_by: string | null
          id: string
          is_open: boolean
          session_date: string
          title: string
        }
        ComputedFields: never
        Insert: {
          attendance_kind?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_open?: boolean
          session_date?: string
          title?: string
        }
        Update: {
          attendance_kind?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_open?: boolean
          session_date?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          assigned_grade: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          stage: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_grade?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          phone?: string | null
          stage?: string | null
        }
        Update: {
          assigned_grade?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          stage?: string | null
        }
        Relationships: []
      }
      staff_attendance_records: {
        Row: {
          id: string
          recorded_at: string
          recorded_by: string
          session_id: string
          staff_id: string
          status: Database["public"]["Enums"]["attendance_status"]
        }
        ComputedFields: never
        Insert: {
          id?: string
          recorded_at?: string
          recorded_by: string
          session_id: string
          staff_id: string
          status?: Database["public"]["Enums"]["attendance_status"]
        }
        Update: {
          id?: string
          recorded_at?: string
          recorded_by?: string
          session_id?: string
          staff_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
        }
        Relationships: [
          {
            foreignKeyName: "staff_attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "attendance_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_attendance_records_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      youth: {
        Row: {
          address: string | null
          birth_date: string | null
          confession_father: string | null
          created_at: string
          full_name: string
          grade: Database["public"]["Enums"]["grade_level"]
          id: string
          national_id: string | null
          notes: string | null
          parent_phone: string | null
          phone: string | null
          photo_path: string | null
          qr_code_value: string
          servant_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          birth_date?: string | null
          confession_father?: string | null
          created_at?: string
          full_name: string
          grade: Database["public"]["Enums"]["grade_level"]
          id?: string
          national_id?: string | null
          notes?: string | null
          parent_phone?: string | null
          phone?: string | null
          photo_path?: string | null
          qr_code_value?: string
          servant_id?: string | null
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          confession_father?: string | null
          created_at?: string
          full_name?: string
          grade?: Database["public"]["Enums"]["grade_level"]
          id?: string
          national_id?: string | null
          notes?: string | null
          parent_phone?: string | null
          phone?: string | null
          photo_path?: string | null
          qr_code_value?: string
          servant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "youth_servant_id_fkey"
            columns: ["servant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_in_by_qr: {
        Args: { _code: string; _session_id: string }
        Returns: Json
      }
      delete_youth_confirmed: { Args: { _id: string }; Returns: string }
      edit_staff_profile: {
        Args: {
          _assigned_grade?: string
          _full_name: string
          _id: string
          _role?: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      has_full_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_stage: { Args: Record<PropertyKey, never>; Returns: string }
      normalized_youth_name: { Args: { _name: string }; Returns: string }
      open_attendance_session: {
        Args: { _date: string; _kind: string; _title: string }
        Returns: {
          attendance_kind: string
          created_at: string
          created_by: string | null
          id: string
          is_open: boolean
          session_date: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      youth_servant_names: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          youth_id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "servant" | "supervisor"
      attendance_status: "present" | "absent" | "excused"
      check_in_method: "qr" | "manual"
      grade_level: "1st" | "2nd" | "3rd"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "servant", "supervisor"],
      attendance_status: ["present", "absent", "excused"],
      check_in_method: ["qr", "manual"],
      grade_level: ["1st", "2nd", "3rd"],
    },
  },
} as const
