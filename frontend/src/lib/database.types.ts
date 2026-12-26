export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      action_completion: {
        Row: {
          action_id: string;
          completed_at: string;
          id: string;
          period_start: string;
        };
        ComputedFields: never;
        Insert: {
          action_id: string;
          completed_at?: string;
          id?: string;
          period_start: string;
        };
        Update: {
          action_id?: string;
          completed_at?: string;
          id?: string;
          period_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'action_completion_action_id_fkey';
            columns: ['action_id'];
            isOneToOne: false;
            referencedRelation: 'actions';
            referencedColumns: ['id'];
          },
        ];
      };
      actions: {
        Row: {
          difficulty: Database['public']['Enums']['difficulty'];
          end_date: string | null;
          frequency: Database['public']['Enums']['frequency'];
          id: string;
          pillar_id: string;
          start_date: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          difficulty: Database['public']['Enums']['difficulty'];
          end_date?: string | null;
          frequency: Database['public']['Enums']['frequency'];
          id?: string;
          pillar_id: string;
          start_date: string;
          title: string;
        };
        Update: {
          difficulty?: Database['public']['Enums']['difficulty'];
          end_date?: string | null;
          frequency?: Database['public']['Enums']['frequency'];
          id?: string;
          pillar_id?: string;
          start_date?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'actions_pillar_id_fkey';
            columns: ['pillar_id'];
            isOneToOne: false;
            referencedRelation: 'pillars';
            referencedColumns: ['id'];
          },
        ];
      };
      friendships: {
        Row: {
          accepted_at: string | null;
          addressee_id: string;
          created_at: string;
          id: string;
          requester_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          addressee_id: string;
          created_at?: string;
          id?: string;
          requester_id: string;
        };
        Update: {
          accepted_at?: string | null;
          addressee_id?: string;
          created_at?: string;
          id?: string;
          requester_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_addressee_id_fkey';
            columns: ['addressee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_requester_id_fkey';
            columns: ['requester_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      lead_goals: {
        Row: {
          center_statement: string;
          completed_at: string | null;
          completion_status:
            Database['public']['Enums']['goal_completion_status'] | null;
          id: string;
          is_active: boolean;
          start_date: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          center_statement: string;
          completed_at?: string | null;
          completion_status?:
            Database['public']['Enums']['goal_completion_status'] | null;
          id?: string;
          is_active?: boolean;
          start_date?: string | null;
          title: string;
          user_id?: string;
        };
        Update: {
          center_statement?: string;
          completed_at?: string | null;
          completion_status?:
            Database['public']['Enums']['goal_completion_status'] | null;
          id?: string;
          is_active?: boolean;
          start_date?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      pillars: {
        Row: {
          end_date: string | null;
          goal_id: string;
          id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          end_date?: string | null;
          goal_id: string;
          id?: string;
          title: string;
        };
        Update: {
          end_date?: string | null;
          goal_id?: string;
          id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pillars_goal_id_fkey';
            columns: ['goal_id'];
            isOneToOne: false;
            referencedRelation: 'lead_goals';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string | null;
          display_name: string;
          id: string;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          display_name: string;
          id: string;
          timezone?: string;
        };
        Update: {
          created_at?: string | null;
          display_name?: string;
          id?: string;
          timezone?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_friend_request: {
        Args: { p_user_id: string };
        Returns: undefined;
      };
      display_name_available: { Args: { p_name: string }; Returns: boolean };
      get_friend_progress: {
        Args: { p_user_id: string };
        Returns: {
          days: string[];
          done: number[];
          expected: number[];
          frequency: Database['public']['Enums']['frequency'];
          goal_title: string;
          periods_done: number[];
          periods_expected: number[];
          pillar_id: string;
          pillar_title: string;
        }[];
      };
      get_friendships: {
        Args: Record<PropertyKey, never>;
        Returns: {
          display_name: string;
          status: Database['public']['Enums']['friendship_status'];
          user_id: string;
        }[];
      };
      get_pillar_daily_progress: {
        Args: { p_pillar_id: string; p_weeks?: number };
        Returns: {
          day: string;
          done: number;
          expected: number;
        }[];
      };
      get_pillar_periods: {
        Args: { p_pillar_id: string };
        Returns: {
          done: number;
          expected: number;
          frequency: Database['public']['Enums']['frequency'];
          periods_ago: number;
        }[];
      };
      get_today_actions: {
        Args: { p_goal_id: string };
        Returns: {
          current_period: string;
          difficulty: Database['public']['Enums']['difficulty'];
          done: boolean;
          due_date: string;
          frequency: Database['public']['Enums']['frequency'];
          id: string;
          overdue: boolean;
          pillar_title: string;
          previous_period: string;
          title: string;
        }[];
      };
      goal_creation: {
        Args: {
          l_start: string;
          l_statement: string;
          l_title: string;
          p_titles: string[];
        };
        Returns: string;
      };
      remove_action: { Args: { p_action_id: string }; Returns: undefined };
      remove_pillar: { Args: { p_pillar_id: string }; Returns: undefined };
      search_profiles: {
        Args: { p_query: string };
        Returns: {
          display_name: string;
          user_id: string;
        }[];
      };
      send_friend_request: { Args: { p_user_id: string }; Returns: undefined };
    };
    Enums: {
      difficulty: 'easy' | 'medium' | 'hard';
      frequency: 'daily' | 'weekly' | 'monthly';
      friendship_status: 'friends' | 'sent' | 'received';
      goal_completion_status: 'reached' | 'partly' | 'missed';
      priority: 'low' | 'medium' | 'high';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      difficulty: ['easy', 'medium', 'hard'],
      frequency: ['daily', 'weekly', 'monthly'],
      friendship_status: ['friends', 'sent', 'received'],
      goal_completion_status: ['reached', 'partly', 'missed'],
      priority: ['low', 'medium', 'high'],
    },
  },
} as const;
