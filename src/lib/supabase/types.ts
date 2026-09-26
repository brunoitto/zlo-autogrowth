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
      atendimento_zlo_equipe: {
        Row: { id: string; nome: string; ativo: boolean; criado_em: string }
        Insert: { id?: string; nome: string; ativo?: boolean; criado_em?: string }
        Update: { nome?: string; ativo?: boolean }
        Relationships: []
      }
      atendimento_zlo_conversas: {
        Row: { lead_id: string; telefone: string; criada_em: string }
        Insert: { lead_id: string; telefone: string; criada_em?: string }
        Update: { telefone?: string }
        Relationships: []
      }
      atendimento_zlo_mensagens: {
        Row: { id: string; lead_id: string; autor: string; conteudo: string; tipo: string; status: string; external_message_id: string | null; entrega: string | null; criada_em: string }
        Insert: { id?: string; lead_id: string; autor: string; conteudo: string; tipo?: string; status?: string; external_message_id?: string | null; entrega?: string | null; criada_em?: string }
        Update: { status?: string; external_message_id?: string | null; entrega?: string | null }
        Relationships: []
      }

      ads_contas: {
        Row: { loja_id: string; conta_id: string; nome: string; moeda: string; fuso: string; meta_mensal: number | null; observacoes: string; sincronizado_em: string | null; dados_desde: string | null; dados_ate: string | null }
        Insert: { loja_id: string; conta_id: string; nome?: string; moeda?: string; fuso?: string; meta_mensal?: number | null; observacoes?: string; sincronizado_em?: string | null; dados_desde?: string | null; dados_ate?: string | null }
        Update: { conta_id?: string; nome?: string; moeda?: string; fuso?: string; meta_mensal?: number | null; observacoes?: string; sincronizado_em?: string | null; dados_desde?: string | null; dados_ate?: string | null }
        Relationships: []
      }
      ads_diario: {
        Row: { loja_id: string; campanha_id: string; dia: string; nome: string; status: string; investimento: number; impressoes: number; cliques: number; leads: number; aquisicoes: number; receita: number; conversas: number }
        Insert: { loja_id: string; campanha_id: string; dia: string; nome: string; status: string; investimento: number; impressoes: number; cliques: number; leads: number; aquisicoes: number; receita: number; conversas: number }
        Update: { nome?: string; status?: string }
        Relationships: []
      }

      agentes: {
        Row: {
          liberado: boolean
          limite_mensal_usd: number | null
          model: string
          provider: string
          temperature: number
          ativacao_alterada_em: string | null
          ativo: boolean
          atualizado_em: string
          horarios: string
          instrucoes: string
          loja_id: string
          loja_nome: string
          nome: string
          saudacao: string
          tom: string
          transferencia: string
        }
        Insert: {
          liberado?: boolean
          limite_mensal_usd?: number | null
          model?: string
          provider?: string
          temperature?: number
          ativacao_alterada_em?: string | null
          ativo?: boolean
          atualizado_em?: string
          horarios?: string
          instrucoes?: string
          loja_id: string
          loja_nome?: string
          nome?: string
          saudacao?: string
          tom?: string
          transferencia?: string
        }
        Update: {
          liberado?: boolean
          limite_mensal_usd?: number | null
          model?: string
          provider?: string
          temperature?: number
          ativacao_alterada_em?: string | null
          ativo?: boolean
          atualizado_em?: string
          horarios?: string
          instrucoes?: string
          loja_id?: string
          loja_nome?: string
          nome?: string
          saudacao?: string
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
          tem_veiculo_troca: boolean | null
          veiculo_troca: string
          valor_entrada: number | null
          ia_pausada: boolean
          ia_pausada_em: string | null
          ia_pausada_por: string | null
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
          tem_veiculo_troca?: boolean | null
          veiculo_troca?: string
          valor_entrada?: number | null
          ia_pausada?: boolean
          ia_pausada_em?: string | null
          ia_pausada_por?: string | null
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
          tem_veiculo_troca?: boolean | null
          veiculo_troca?: string
          valor_entrada?: number | null
          ia_pausada?: boolean
          ia_pausada_em?: string | null
          ia_pausada_por?: string | null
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
          atualizado_em: string
          criado_em: string
          email: string | null
          empresa: string
          qualificacao: Json
          estoque: string
          etapa: string
          id: string
          motivo_perda: string
          nome: string
          origem: string
          proximo_contato: string | null
          telefone: string
          valor: number | null
          vendedor: string
        }
        Insert: {
          atualizado_em?: string
          criado_em?: string
          email?: string | null
          empresa: string
          qualificacao?: Json
          estoque: string
          etapa?: string
          id?: string
          motivo_perda?: string
          nome: string
          origem?: string
          proximo_contato?: string | null
          telefone: string
          valor?: number | null
          vendedor?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          email?: string | null
          empresa?: string
          qualificacao?: Json
          estoque?: string
          etapa?: string
          id?: string
          motivo_perda?: string
          nome?: string
          origem?: string
          proximo_contato?: string | null
          telefone?: string
          valor?: number | null
          vendedor?: string
        }
        Relationships: []
      }
      leads_notas: {
        Row: { autor: string; criado_em: string; id: string; lead_id: string; texto: string; tipo: string }
        Insert: { autor?: string; criado_em?: string; id?: string; lead_id: string; texto: string; tipo?: string }
        Update: { autor?: string; criado_em?: string; id?: string; lead_id?: string; texto?: string; tipo?: string }
        Relationships: [
          { foreignKeyName: "leads_notas_lead_id_fkey"; columns: ["lead_id"]; isOneToOne: false; referencedRelation: "leads"; referencedColumns: ["id"] },
        ]
      }
      lojas: {
        Row: {
          ativa: boolean
          modelo_assistente: string
          observacoes_admin: string
          criada_em: string
          email: string | null
          id: string
          nome: string
          timezone: string
        }
        Insert: {
          ativa?: boolean
          modelo_assistente?: string
          observacoes_admin?: string
          criada_em?: string
          email?: string | null
          id?: string
          nome: string
          timezone?: string
        }
        Update: {
          ativa?: boolean
          modelo_assistente?: string
          observacoes_admin?: string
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
          external_message_id: string | null
          entrega: string | null
          status: string
          tentativas: number
          autor: string
          contato_id: string
          conteudo: string
          criada_em: string
          id: string
          loja_id: string
          tipo: string
        }
        Insert: {
          external_message_id?: string | null
          entrega?: string | null
          status?: string
          tentativas?: number
          autor?: string
          contato_id: string
          conteudo: string
          criada_em?: string
          id?: string
          loja_id: string
          tipo?: string
        }
        Update: {
          external_message_id?: string | null
          entrega?: string | null
          status?: string
          tentativas?: number
          autor?: string
          contato_id?: string
          conteudo?: string
          criada_em?: string
          id?: string
          loja_id?: string
          tipo?: string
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
      mensagens_assistente: {
        Row: {
          autor: string
          conteudo: string
          criada_em: string
          external_message_id: string | null
          id: string
          loja_id: string
          numero_id: string
        }
        Insert: {
          autor: string
          conteudo: string
          criada_em?: string
          external_message_id?: string | null
          id?: string
          loja_id: string
          numero_id: string
        }
        Update: {
          autor?: string
          conteudo?: string
          criada_em?: string
          external_message_id?: string | null
          id?: string
          loja_id?: string
          numero_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_assistente_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_assistente_numero_id_fkey"
            columns: ["numero_id"]
            isOneToOne: false
            referencedRelation: "numeros_assistente"
            referencedColumns: ["id"]
          },
        ]
      }
      modelos_ia: {
        Row: {
          ativo: boolean
          atualizado_em: string
          id: string
          nome: string
          preco_entrada: number
          preco_saida: number
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          id: string
          nome: string
          preco_entrada: number
          preco_saida: number
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          id?: string
          nome?: string
          preco_entrada?: number
          preco_saida?: number
        }
        Relationships: []
      }
      numeros_assistente: {
        Row: {
          criado_em: string
          id: string
          loja_id: string
          nome: string
          pode_alterar: boolean
          telefone: string
          telefone_chave: string | null
        }
        Insert: {
          criado_em?: string
          id?: string
          loja_id: string
          nome: string
          pode_alterar?: boolean
          telefone: string
        }
        Update: {
          criado_em?: string
          id?: string
          loja_id?: string
          nome?: string
          pode_alterar?: boolean
          telefone?: string
        }
        Relationships: [
          {
            foreignKeyName: "numeros_assistente_loja_id_fkey"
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
      uso_ia: {
        Row: {
          criado_em: string
          custo_usd: number
          id: string
          loja_id: string
          modelo: string
          origem: string
          recurso: string | null
          tokens_entrada: number
          tokens_saida: number
        }
        Insert: {
          criado_em?: string
          custo_usd: number
          id?: string
          loja_id: string
          modelo: string
          origem: string
          recurso?: string | null
          tokens_entrada: number
          tokens_saida: number
        }
        Update: {
          criado_em?: string
          custo_usd?: number
          id?: string
          loja_id?: string
          modelo?: string
          origem?: string
          recurso?: string | null
          tokens_entrada?: number
          tokens_saida?: number
        }
        Relationships: [
          {
            foreignKeyName: "uso_ia_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes: {
        Row: {
          atualizado_em: string
          autor_id: string | null
          categoria: string
          concluida_em: string | null
          criado_em: string
          descricao: string
          id: string
          loja_id: string
          prazo: string
          prioridade: string
          resposta: string
          status: string
          titulo: string
        }
        Insert: {
          atualizado_em?: string
          autor_id?: string | null
          categoria: string
          concluida_em?: string | null
          criado_em?: string
          descricao: string
          id?: string
          loja_id: string
          prazo?: string
          prioridade?: string
          resposta?: string
          status?: string
          titulo: string
        }
        Update: {
          atualizado_em?: string
          autor_id?: string | null
          categoria?: string
          concluida_em?: string | null
          criado_em?: string
          descricao?: string
          id?: string
          loja_id?: string
          prazo?: string
          prioridade?: string
          resposta?: string
          status?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      conhecimento: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          caminho: string
          conteudo: string
          criado_em: string
          id: string
          loja_id: string
          nivel: string
          origem: string
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          caminho: string
          conteudo?: string
          criado_em?: string
          id?: string
          loja_id: string
          nivel?: string
          origem?: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          caminho?: string
          conteudo?: string
          criado_em?: string
          id?: string
          loja_id?: string
          nivel?: string
          origem?: string
        }
        Relationships: [
          {
            foreignKeyName: "conhecimento_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      entrevistas: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          conversa: Json
          enviada_em: string | null
          gerada_em: string | null
          loja_id: string
          respostas: Json
          status: string
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          conversa?: Json
          enviada_em?: string | null
          gerada_em?: string | null
          loja_id: string
          respostas?: Json
          status?: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          conversa?: Json
          enviada_em?: string | null
          gerada_em?: string | null
          loja_id?: string
          respostas?: Json
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "entrevistas_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: true
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculos: {
        Row: {
          ano_fabricacao: number
          ano_modelo: number
          atualizado_em: string
          cambio: string
          combustivel: string
          cor: string
          criado_em: string
          descricao: string
          fotos: string[]
          id: string
          km: number
          loja_id: string
          marca: string
          modelo: string
          placa: string
          preco: number
          status: string
          versao: string
        }
        Insert: {
          ano_fabricacao: number
          ano_modelo: number
          atualizado_em?: string
          cambio?: string
          combustivel?: string
          cor?: string
          criado_em?: string
          descricao?: string
          fotos?: string[]
          id?: string
          km?: number
          loja_id: string
          marca: string
          modelo: string
          placa?: string
          preco?: number
          status?: string
          versao?: string
        }
        Update: {
          ano_fabricacao?: number
          ano_modelo?: number
          atualizado_em?: string
          cambio?: string
          combustivel?: string
          cor?: string
          criado_em?: string
          descricao?: string
          fotos?: string[]
          id?: string
          km?: number
          loja_id?: string
          marca?: string
          modelo?: string
          placa?: string
          preco?: number
          status?: string
          versao?: string
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_loja_id_fkey"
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
      registrar_mensagem_comercial_zlo: {
        Args: { p_telefone: string; p_external_id: string; p_conteudo: string; p_push_name: string; p_from_me: boolean; p_tipo: string }
        Returns: undefined
      }
      registrar_recibo_whatsapp: {
        Args: { p_instancia: string; p_ids: string[]; p_estado: string; p_comercial: boolean }
        Returns: undefined
      }

      admin_ads_salvar_conta: { Args: { p_loja: string; p_conta: string; p_meta: number | null; p_observacoes: string }; Returns: undefined }
      ads_gravar_sincronizacao: { Args: { p_loja: string; p_conta: string; p_nome: string; p_moeda: string; p_fuso: string; p_desde: string; p_ate: string; p_linhas: Json }; Returns: undefined }
      ads_relatorio: { Args: { p_loja: string; p_desde: string; p_ate: string }; Returns: Json }

      admin_crm_anotar: {
        Args: { p_lead: string; p_texto: string }
        Returns: undefined
      }
      admin_crm_excluir: {
        Args: { p_id: string }
        Returns: undefined
      }
      admin_crm_leads: {
        Args: never
        Returns: {
          atualizado_em: string; criado_em: string; email: string; empresa: string; estoque: string; etapa: string; id: string
          motivo_perda: string; nome: string; notas: number; origem: string; proximo_contato: string | null; telefone: string
          valor: number | null; vendedor: string
        }[]
      }
      admin_crm_mover: {
        Args: { p_etapa: string; p_id: string; p_motivo_perda?: string }
        Returns: undefined
      }
      admin_crm_notas: {
        Args: { p_lead: string }
        Returns: { autor: string; criado_em: string; id: string; texto: string; tipo: string }[]
      }
      admin_crm_salvar_lead: {
        Args: {
          p_email: string; p_empresa: string; p_estoque: string; p_etapa: string; p_id: string | null; p_motivo_perda: string
          p_nome: string; p_proximo_contato: string | null; p_telefone: string; p_valor: number | null; p_vendedor: string
        }
        Returns: string
      }
      admin_definir_loja: {
        Args: { p_ativa: boolean; p_loja: string; p_modelo_assistente: string; p_observacoes: string }
        Returns: undefined
      }
      admin_loja: { Args: { p_loja: string }; Returns: Json }
      admin_excluir_modelo: {
        Args: { p_id: string }
        Returns: undefined
      }
      admin_fin_excluir: {
        Args: { p_id: string; p_serie?: boolean }
        Returns: undefined
      }
      admin_fin_lancamentos: {
        Args: { p_ate: string; p_de: string }
        Returns: {
          autor: string; categoria: string; cliente: string; criado_em: string; descricao: string; id: string; loja_id: string | null
          loja_nome: string; natureza: string; pago_em: string | null; serie_id: string | null; valor: number; vencimento: string
        }[]
      }
      admin_fin_lojas: {
        Args: never
        Returns: { id: string; nome: string }[]
      }
      admin_fin_pagar: {
        Args: { p_id: string; p_pago_em: string | null }
        Returns: undefined
      }
      admin_fin_salvar: {
        Args: {
          p_categoria: string; p_cliente: string; p_descricao: string; p_id: string | null; p_loja: string | null
          p_meses?: number; p_natureza: string; p_pago_em: string | null; p_valor: number; p_vencimento: string
        }
        Returns: string
      }
      admin_lojas: {
        Args: { p_desde: string }
        Returns: {
          agente_ativo: boolean
          agente_liberado: boolean
          agente_modelo: string
          ativa: boolean
          contatos: number
          criada_em: string
          custo_agente: number
          custo_assistente: number
          dono_email: string
          email: string
          id: string
          limite_mensal_usd: number | null
          membros: number
          nome: string
          timezone: string
          tokens_agente: number
          tokens_assistente: number
          ultimo_acesso: string | null
          whatsapp_numero: string
          whatsapp_status: string
        }[]
      }
      admin_modelos: {
        Args: never
        Returns: Database["public"]["Tables"]["modelos_ia"]["Row"][]
      }
      admin_salvar_agente: {
        Args: {
          p_ativo: boolean
          p_horarios: string
          p_instrucoes: string
          p_liberado: boolean
          p_limite_mensal_usd: number | null
          p_loja: string
          p_loja_nome: string
          p_modelo: string
          p_nome: string
          p_temperatura: number
          p_saudacao: string
          p_tom: string
          p_transferencia: string
        }
        Returns: undefined
      }
      admin_salvar_modelo: {
        Args: { p_ativo: boolean; p_id: string; p_nome: string; p_preco_entrada: number; p_preco_saida: number }
        Returns: undefined
      }
      admin_uso_conhecimento: {
        Args: { p_desde: string }
        Returns: {
          loja_id: string; loja_nome: string; status_entrevista: string | null; gerada_em: string | null
          chamadas_entrevista: number; entrada_entrevista: number; saida_entrevista: number; custo_entrevista: number
          chamadas_geracao: number; entrada_geracao: number; saida_geracao: number; custo_geracao: number
        }[]
      }
      admin_uso_diario: {
        Args: { p_desde: string; p_loja?: string }
        Returns: { custo: number; dia: string; origem: string; tokens: number }[]
      }
      criar_loja: {
        Args: { p_email: string; p_nome: string; p_timezone?: string }
        Returns: string
      }
      agente_pode_responder: {
        Args: { p_loja: string }
        Returns: { gasto_mes: number; limite: number | null; modelo: string; motivo: string; pode: boolean; temperatura: number }[]
      }
      admin_atualizar_solicitacao: {
        Args: { p_id: string; p_resposta: string; p_status: string }
        Returns: undefined
      }
      admin_solicitacoes: {
        Args: never
        Returns: {
          autor_email: string
          categoria: string
          concluida_em: string
          criado_em: string
          descricao: string
          id: string
          loja_id: string
          loja_nome: string
          prazo: string
          prioridade: string
          resposta: string
          status: string
          titulo: string
        }[]
      }
      eh_admin: { Args: never; Returns: boolean }
      admin_conhecimento: {
        Args: { p_loja: string }
        Returns: { atualizado_em: string; atualizado_por: string | null; caminho: string; conteudo: string; criado_em: string; id: string; loja_id: string; nivel: string; origem: string }[]
      }
      admin_salvar_conhecimento: {
        Args: { p_caminho: string; p_conteudo: string; p_id: string | null; p_loja: string; p_nivel: string }
        Returns: string
      }
      admin_apagar_conhecimento: {
        Args: { p_id: string }
        Returns: undefined
      }
      admin_preencher_conhecimento: {
        Args: { p_arquivos: Json; p_loja: string; p_origem: string }
        Returns: number
      }
      admin_entrevista: {
        Args: { p_loja: string }
        Returns: { atualizado_em: string; atualizado_por: string | null; conversa: Json; enviada_em: string | null; gerada_em: string | null; loja_id: string; respostas: Json; status: string }[]
      }
      admin_salvar_entrevista: {
        Args: { p_loja: string; p_respostas: Json }
        Returns: undefined
      }
      admin_marcar_entrevista_gerada: {
        Args: { p_loja: string }
        Returns: undefined
      }
      salvar_conhecimento_loja: {
        Args: { p_conteudo: string; p_id: string }
        Returns: undefined
      }
      salvar_conversa_entrevista: {
        Args: { p_concluir: boolean; p_conversa: Json; p_loja: string; p_respostas: Json }
        Returns: undefined
      }
      preencher_conhecimento_servidor: {
        Args: { p_arquivos: Json; p_loja: string; p_origem: string }
        Returns: number
      }
      salvar_entrevista: {
        Args: { p_enviar: boolean; p_loja: string; p_respostas: Json }
        Returns: undefined
      }
      fotos_do_veiculo: {
        Args: { p_fotos: string[]; p_loja: string; p_veiculo: string }
        Returns: boolean
      }
      numero_do_assistente: {
        Args: { p_instancia: string; p_telefone: string }
        Returns: { id: string; loja_id: string; nome: string; pode_alterar: boolean }[]
      }
      papel_admin: { Args: never; Returns: string | null }
      lojas_do_usuario: { Args: never; Returns: string[] }
      registrar_mensagem_whatsapp: {
        Args: { p_conteudo: string; p_external_id: string; p_from_me?: boolean; p_instancia: string; p_push_name?: string; p_telefone: string; p_tipo?: string }
        Returns: { contato_id: string; loja_id: string; mensagem_id: string; precisa_ia: boolean }[]
      }
      registrar_uso_ia_servidor: {
        Args: { p_loja: string; p_modelo: string; p_origem: string; p_recurso?: string; p_tokens_entrada: number; p_tokens_saida: number }
        Returns: undefined
      }
      registrar_uso_ia: {
        Args: { p_modelo: string; p_origem: string; p_tokens_entrada: number; p_tokens_saida: number }
        Returns: undefined
      }
      telefone_canonico: { Args: { p_telefone: string }; Returns: string }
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
