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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_interactions: {
        Row: {
          agents_invoked: string[]
          clerk_user_id: string
          confidence: number | null
          conversation_id: string | null
          created_at: string
          error_message: string | null
          id: string
          request_payload: NonNullable<Json>
          response_payload: NonNullable<Json>
          status: string
          task: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agents_invoked?: string[]
          clerk_user_id: string
          confidence?: number | null
          conversation_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          response_payload?: NonNullable<Json>
          status?: string
          task: string
          user_id: string
        }
        Update: {
          agents_invoked?: string[]
          clerk_user_id?: string
          confidence?: number | null
          conversation_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          response_payload?: NonNullable<Json>
          status?: string
          task?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_interactions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "tutor_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clerk_webhook_events: {
        Row: {
          clerk_user_id: string | null
          event_id: string
          event_type: string
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id?: string | null
          event_id: string
          event_type: string
          processed_at?: string
        }
        Update: {
          clerk_user_id?: string | null
          event_id?: string
          event_type?: string
          processed_at?: string
        }
        Relationships: []
      }
      coding_sessions: {
        Row: {
          clerk_user_id: string
          code: string
          created_at: string
          error_message: string | null
          execution_status: string
          id: string
          input: NonNullable<Json>
          kind: string
          language: string
          legacy_client_id: string | null
          metadata: NonNullable<Json>
          output: string | null
          prediction_result: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          code: string
          created_at?: string
          error_message?: string | null
          execution_status?: string
          id?: string
          input?: NonNullable<Json>
          kind: string
          language?: string
          legacy_client_id?: string | null
          metadata?: NonNullable<Json>
          output?: string | null
          prediction_result?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          code?: string
          created_at?: string
          error_message?: string | null
          execution_status?: string
          id?: string
          input?: NonNullable<Json>
          kind?: string
          language?: string
          legacy_client_id?: string | null
          metadata?: NonNullable<Json>
          output?: string | null
          prediction_result?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coding_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_traces: {
        Row: {
          clerk_user_id: string
          code: string
          created_at: string
          id: string
          language: string
          session_id: string | null
          steps: NonNullable<Json>
          title: string
          truncated: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          code: string
          created_at?: string
          id?: string
          language?: string
          session_id?: string | null
          steps?: NonNullable<Json>
          title: string
          truncated?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          code?: string
          created_at?: string
          id?: string
          language?: string
          session_id?: string | null
          steps?: NonNullable<Json>
          title?: string
          truncated?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_traces_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "coding_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execution_traces_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_resources: {
        Row: {
          category: string
          common_mistake: string
          created_at: string
          example: string
          explanation: string
          id: string
          related_slugs: string[]
          slug: string
          summary: string
          title: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          common_mistake: string
          created_at?: string
          example: string
          explanation: string
          id?: string
          related_slugs?: string[]
          slug: string
          summary: string
          title: string
          topic: string
          updated_at?: string
        }
        Update: {
          category?: string
          common_mistake?: string
          created_at?: string
          example?: string
          explanation?: string
          id?: string
          related_slugs?: string[]
          slug?: string
          summary?: string
          title?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      learning_exercises: {
        Row: {
          created_at: string
          estimated_minutes: number
          id: string
          sample_program_slug: string | null
          slug: string
          sort_order: number
          title: string
          topic_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimated_minutes?: number
          id?: string
          sample_program_slug?: string | null
          slug: string
          sort_order?: number
          title: string
          topic_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          estimated_minutes?: number
          id?: string
          sample_program_slug?: string | null
          slug?: string
          sort_order?: number
          title?: string
          topic_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_exercises_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "learning_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_topics: {
        Row: {
          created_at: string
          description: string
          difficulty: string
          id: string
          is_recommended_default: boolean
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          difficulty: string
          id?: string
          is_recommended_default?: boolean
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          difficulty?: string
          id?: string
          is_recommended_default?: boolean
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      misconceptions: {
        Row: {
          category: string
          clerk_user_id: string
          created_at: string
          description: string
          evidence: NonNullable<Json>
          frequency: number
          id: string
          recommended_exercises: NonNullable<Json>
          severity: string
          slug: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          clerk_user_id: string
          created_at?: string
          description: string
          evidence?: NonNullable<Json>
          frequency?: number
          id?: string
          recommended_exercises?: NonNullable<Json>
          severity: string
          slug: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          clerk_user_id?: string
          created_at?: string
          description?: string
          evidence?: NonNullable<Json>
          frequency?: number
          id?: string
          recommended_exercises?: NonNullable<Json>
          severity?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "misconceptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          clerk_user_id: string
          created_at: string
          description: string
          id: string
          kind: string
          legacy_client_id: string | null
          link: string
          read: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          created_at?: string
          description: string
          id?: string
          kind: string
          legacy_client_id?: string | null
          link?: string
          read?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          created_at?: string
          description?: string
          id?: string
          kind?: string
          legacy_client_id?: string | null
          link?: string
          read?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      prediction_records: {
        Row: {
          actual_output: string
          challenge_slug: string
          clerk_user_id: string
          code: string
          concept: string
          correct: boolean
          created_at: string
          explanation: string
          id: string
          legacy_client_id: string | null
          session_id: string | null
          title: string
          trace_id: string | null
          user_id: string
          user_prediction: string
        }
        ComputedFields: never
        Insert: {
          actual_output: string
          challenge_slug: string
          clerk_user_id: string
          code: string
          concept: string
          correct: boolean
          created_at?: string
          explanation?: string
          id?: string
          legacy_client_id?: string | null
          session_id?: string | null
          title: string
          trace_id?: string | null
          user_id: string
          user_prediction: string
        }
        Update: {
          actual_output?: string
          challenge_slug?: string
          clerk_user_id?: string
          code?: string
          concept?: string
          correct?: boolean
          created_at?: string
          explanation?: string
          id?: string
          legacy_client_id?: string | null
          session_id?: string | null
          title?: string
          trace_id?: string | null
          user_id?: string
          user_prediction?: string
        }
        Relationships: [
          {
            foreignKeyName: "prediction_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "coding_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prediction_records_trace_id_fkey"
            columns: ["trace_id"]
            isOneToOne: false
            referencedRelation: "execution_traces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prediction_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_initials: string
          avatar_url: string | null
          bio: string
          clerk_user_id: string
          created_at: string
          deleted_at: string | null
          email: string
          experience: string
          id: string
          joined_at: string
          learning_goals: string[]
          name: string
          onboarding_complete: boolean
          preferred_language: string
          topics_of_interest: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_initials?: string
          avatar_url?: string | null
          bio?: string
          clerk_user_id: string
          created_at?: string
          deleted_at?: string | null
          email: string
          experience?: string
          id?: string
          joined_at?: string
          learning_goals?: string[]
          name?: string
          onboarding_complete?: boolean
          preferred_language?: string
          topics_of_interest?: string[]
          updated_at?: string
        }
        Update: {
          avatar_initials?: string
          avatar_url?: string | null
          bio?: string
          clerk_user_id?: string
          created_at?: string
          deleted_at?: string | null
          email?: string
          experience?: string
          id?: string
          joined_at?: string
          learning_goals?: string[]
          name?: string
          onboarding_complete?: boolean
          preferred_language?: string
          topics_of_interest?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      saved_snippets: {
        Row: {
          clerk_user_id: string
          code: string
          created_at: string
          default_input: string
          filename: string
          id: string
          is_draft: boolean
          language: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          code: string
          created_at?: string
          default_input?: string
          filename?: string
          id?: string
          is_draft?: boolean
          language?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          code?: string
          created_at?: string
          default_input?: string
          filename?: string
          id?: string
          is_draft?: boolean
          language?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_snippets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_runs: {
        Row: {
          cases: NonNullable<Json>
          clerk_user_id: string
          code: string
          created_at: string
          failed_count: number
          id: string
          passed_count: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cases?: NonNullable<Json>
          clerk_user_id: string
          code: string
          created_at?: string
          failed_count?: number
          id?: string
          passed_count?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cases?: NonNullable<Json>
          clerk_user_id?: string
          code?: string
          created_at?: string
          failed_count?: number
          id?: string
          passed_count?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_runs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_conversations: {
        Row: {
          attached_code: string
          clerk_user_id: string
          created_at: string
          id: string
          legacy_client_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attached_code?: string
          clerk_user_id: string
          created_at?: string
          id?: string
          legacy_client_id?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attached_code?: string
          clerk_user_id?: string
          created_at?: string
          id?: string
          legacy_client_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_messages: {
        Row: {
          clerk_user_id: string
          code_snippet: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          legacy_client_id: string | null
          role: string
          sources: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          code_snippet?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          legacy_client_id?: string | null
          role: string
          sources?: NonNullable<Json>
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          code_snippet?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          legacy_client_id?: string | null
          role?: string
          sources?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "tutor_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_exercise_progress: {
        Row: {
          clerk_user_id: string
          completed: boolean
          completed_at: string | null
          created_at: string
          exercise_id: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          exercise_id: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          exercise_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_exercise_progress_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "learning_exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_exercise_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          clerk_user_id: string
          created_at: string
          default_replay_speed: number
          editor_font_size: number
          editor_theme: string
          id: string
          notify_misconception_alerts: boolean
          notify_new_exercises: boolean
          notify_streak_reminders: boolean
          notify_weekly_digest: boolean
          show_inline_hints: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          created_at?: string
          default_replay_speed?: number
          editor_font_size?: number
          editor_theme?: string
          id?: string
          notify_misconception_alerts?: boolean
          notify_new_exercises?: boolean
          notify_streak_reminders?: boolean
          notify_weekly_digest?: boolean
          show_inline_hints?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          clerk_user_id?: string
          created_at?: string
          default_replay_speed?: number
          editor_font_size?: number
          editor_theme?: string
          id?: string
          notify_misconception_alerts?: boolean
          notify_new_exercises?: boolean
          notify_streak_reminders?: boolean
          notify_weekly_digest?: boolean
          show_inline_hints?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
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
      rpc_handle_clerk_user_deleted: {
        Args: { p_clerk_user_id: string; p_event_id?: string }
        Returns: Json
      }
      rpc_record_execution_bundle: {
        Args: {
          p_clerk_user_id: string
          p_code: string
          p_error_message: string
          p_execution_status: string
          p_input: Json
          p_kind: string
          p_language: string
          p_output: string
          p_prediction_result: string
          p_steps: Json
          p_title: string
          p_truncated: boolean
          p_user_id: string
        }
        Returns: Json
      }
      rpc_record_prediction_bundle: {
        Args: {
          p_actual_output: string
          p_challenge_slug: string
          p_clerk_user_id: string
          p_code: string
          p_concept: string
          p_correct: boolean
          p_error_message?: string
          p_explanation: string
          p_language: string
          p_steps: Json
          p_title: string
          p_truncated: boolean
          p_user_id: string
          p_user_prediction: string
        }
        Returns: Json
      }
      rpc_record_tutor_exchange: {
        Args: {
          p_agents_invoked: string[]
          p_assistant_content: string
          p_clerk_user_id: string
          p_code_snippet: string
          p_confidence: number
          p_conversation_id: string
          p_request_payload: Json
          p_response_payload: Json
          p_sources: Json
          p_student_content: string
          p_user_id: string
        }
        Returns: Json
      }
      rpc_sync_clerk_user: {
        Args: {
          p_avatar_initials?: string
          p_avatar_url?: string
          p_clerk_user_id: string
          p_email: string
          p_event_id?: string
          p_event_type?: string
          p_name?: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
