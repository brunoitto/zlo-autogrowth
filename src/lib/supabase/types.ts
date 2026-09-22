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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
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
  public: {
    Tables: {
      agentes: {
        Row: {
          ativo: boolean
          atualizado_em: string
          horarios: string
          instrucoes: string
          loja_id: string
          loja_nome: string
          model: string
          nome: string
          provider: string
          saudacao: string
          temperature: number
          tom: string
          transferencia: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          horarios?: string
          instrucoes?: string
          loja_id: string
          loja_nome?: string
          model?: string
          nome?: string
          provider?: string
          saudacao?: string
          temperature?: number
          tom?: string
          transferencia?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          horarios?: string
          instrucoes?: string
          loja_id?: string
          loja_nome?: string
          model?: string
          nome?: string
          provider?: string
          saudacao?: string
          temperature?: number
          tom?: string
          transferencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "agentes_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: true
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      conexoes: {
        Row: {
          atualizado_em: string
          conectado_em: string | null
          instancia: string | null
          loja_id: string
          numero: string
          status: string
        }
        Insert: {
          atualizado_em?: string
          conectado_em?: string | null
          instancia?: string | null
          loja_id: string
          numero?: string
          status?: string
        }
        Update: {
          atualizado_em?: string
          conectado_em?: string | null
          instancia?: string | null
          loja_id?: string
          numero?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "conexoes_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: true
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      contatos: {
        Row: {
          atualizado_em: string
          criado_em: string
          etapa: string
          id: string
          loja_id: string
          nome: string
          notas: string
          origem: string
          responsavel: string
          telefone: string
          valor: number
          veiculo: string
        }
        Insert: {
          atualizado_em?: string
          criado_em?: string
          etapa?: string
          id?: string
          loja_id: string
          nome: string
          notas?: string
          origem?: string
          responsavel?: string
          telefone?: string
          valor?: number
          veiculo?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          etapa?: string
          id?: string
          loja_id?: string
          nome?: string
          notas?: string
          origem?: string
          responsavel?: string
          telefone?: string
          valor?: number
          veiculo?: string
        }
        Relationships: [
          {
            foreignKeyName: "contatos_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          criado_em: string
          empresa: string
          estoque: string
          id: string
          nome: string
          telefone: string
        }
        Insert: {
          criado_em?: string
          empresa: string
          estoque: string
          id?: string
          nome: string
          telefone: string
        }
        Update: {
          criado_em?: string
          empresa?: string
          estoque?: string
          id?: string
          nome?: string
          telefone?: string
        }
        Relationships: []
      }
      lojas: {
        Row: {
          criada_em: string
          email: string | null
          id: string
          nome: string
          timezone: string
        }
        Insert: {
          criada_em?: string
          email?: string | null
          id?: string
          nome: string
          timezone?: string
        }
        Update: {
          criada_em?: string
          email?: string | null
          id?: string
          nome?: string
          timezone?: string
        }
        Relationships: []
      }
      membros: {
        Row: {
          criado_em: string
          loja_id: string
          papel: string
          user_id: string
        }
        Insert: {
          criado_em?: string
          loja_id: string
          papel?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          loja_id?: string
          papel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          autor: string
          contato_id: string
          conteudo: string
          criada_em: string
          external_message_id: string | null
          id: string
          loja_id: string
          status: string
          tentativas: number
        }
        Insert: {
          autor?: string
          contato_id: string
          conteudo: string
          criada_em?: string
          external_message_id?: string | null
          id?: string
          loja_id: string
          status?: string
          tentativas?: number
        }
        Update: {
          autor?: string
          contato_id?: string
          conteudo?: string
          criada_em?: string
          external_message_id?: string | null
          id?: string
          loja_id?: string
          status?: string
          tentativas?: number
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      registros: {
        Row: {
          atualizado_em: string
          colecao: string
          conteudo: string
          criado_em: string
          data: string | null
          id: string
          loja_id: string
          tipo: string
          titulo: string
        }
        Insert: {
          atualizado_em?: string
          colecao: string
          conteudo?: string
          criado_em?: string
          data?: string | null
          id?: string
          loja_id: string
          tipo?: string
          titulo: string
        }
        Update: {
          atualizado_em?: string
          colecao?: string
          conteudo?: string
          criado_em?: string
          data?: string | null
          id?: string
          loja_id?: string
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "registros_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      criar_loja: {
        Args: { p_email: string; p_nome: string; p_timezone?: string }
        Returns: string
      }
      lojas_do_usuario: { Args: never; Returns: string[] }
      registrar_mensagem_whatsapp: {
        Args: {
          p_conteudo: string
          p_external_id: string
          p_from_me?: boolean
          p_instancia: string
          p_push_name?: string
          p_telefone: string
        }
        Returns: {
          contato_id: string
          loja_id: string
          mensagem_id: string
          precisa_ia: boolean
        }[]
      }
      tem_papel: {
        Args: { p_loja: string; p_papeis: string[] }
        Returns: boolean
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
