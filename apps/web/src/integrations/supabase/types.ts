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
    PostgrestVersion: "14.1"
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
      admin_activity_logs: {
        Row: {
          created_at: string
          description: string | null
          event_type: string
          id: string
          issue_id: string | null
          job_id: string | null
          metadata: Json | null
          profile_id: string | null
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          event_type: string
          id?: string
          issue_id?: string | null
          job_id?: string | null
          metadata?: Json | null
          profile_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          issue_id?: string | null
          job_id?: string | null
          metadata?: Json | null
          profile_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_activity_logs_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "job_issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_activity_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_activity_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_activity_logs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_activity_logs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      bid_milestones: {
        Row: {
          amount: number
          bid_id: string
          created_at: string
          description: string | null
          id: string
          order_index: number
          title: string
        }
        Insert: {
          amount: number
          bid_id: string
          created_at?: string
          description?: string | null
          id?: string
          order_index?: number
          title: string
        }
        Update: {
          amount?: number
          bid_id?: string
          created_at?: string
          description?: string | null
          id?: string
          order_index?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "bid_milestones_bid_id_fkey"
            columns: ["bid_id"]
            isOneToOne: false
            referencedRelation: "bids"
            referencedColumns: ["id"]
          },
        ]
      }
      bids: {
        Row: {
          amount: number
          commission_rate_applied: number | null
          created_at: string
          duration_type: string | null
          estimated_days: number | null
          estimated_hours: number | null
          estimated_workers: number | null
          hourly_rate: number | null
          id: string
          is_gst_inclusive: boolean
          job_id: string
          message: string | null
          pricing_type: string
          status: Database["public"]["Enums"]["bid_status"]
          subcontractor_id: string
          swms_url: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          commission_rate_applied?: number | null
          created_at?: string
          duration_type?: string | null
          estimated_days?: number | null
          estimated_hours?: number | null
          estimated_workers?: number | null
          hourly_rate?: number | null
          id?: string
          is_gst_inclusive?: boolean
          job_id: string
          message?: string | null
          pricing_type?: string
          status?: Database["public"]["Enums"]["bid_status"]
          subcontractor_id: string
          swms_url?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          commission_rate_applied?: number | null
          created_at?: string
          duration_type?: string | null
          estimated_days?: number | null
          estimated_hours?: number | null
          estimated_workers?: number | null
          hourly_rate?: number | null
          id?: string
          is_gst_inclusive?: boolean
          job_id?: string
          message?: string | null
          pricing_type?: string
          status?: Database["public"]["Enums"]["bid_status"]
          subcontractor_id?: string
          swms_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      builder_companies: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_profile_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "builder_companies_owner_profile_id_fkey"
            columns: ["owner_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_companies_owner_profile_id_fkey"
            columns: ["owner_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      builder_company_invites: {
        Row: {
          accepted_at: string | null
          accepted_by_profile_id: string | null
          company_id: string
          created_at: string
          created_by_profile_id: string
          expires_at: string
          id: string
          invite_code: string
          invited_email: string
          revoked_at: string | null
          revoked_by_profile_id: string | null
          role: Database["public"]["Enums"]["builder_company_role"]
          status: Database["public"]["Enums"]["builder_company_invite_status"]
        }
        Insert: {
          accepted_at?: string | null
          accepted_by_profile_id?: string | null
          company_id: string
          created_at?: string
          created_by_profile_id: string
          expires_at?: string
          id?: string
          invite_code: string
          invited_email: string
          revoked_at?: string | null
          revoked_by_profile_id?: string | null
          role?: Database["public"]["Enums"]["builder_company_role"]
          status?: Database["public"]["Enums"]["builder_company_invite_status"]
        }
        Update: {
          accepted_at?: string | null
          accepted_by_profile_id?: string | null
          company_id?: string
          created_at?: string
          created_by_profile_id?: string
          expires_at?: string
          id?: string
          invite_code?: string
          invited_email?: string
          revoked_at?: string | null
          revoked_by_profile_id?: string | null
          role?: Database["public"]["Enums"]["builder_company_role"]
          status?: Database["public"]["Enums"]["builder_company_invite_status"]
        }
        Relationships: [
          {
            foreignKeyName: "builder_company_invites_accepted_by_profile_id_fkey"
            columns: ["accepted_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_invites_accepted_by_profile_id_fkey"
            columns: ["accepted_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "builder_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_invites_created_by_profile_id_fkey"
            columns: ["created_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_invites_created_by_profile_id_fkey"
            columns: ["created_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_invites_revoked_by_profile_id_fkey"
            columns: ["revoked_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_invites_revoked_by_profile_id_fkey"
            columns: ["revoked_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      builder_company_memberships: {
        Row: {
          company_id: string
          created_at: string
          id: string
          profile_id: string
          role: Database["public"]["Enums"]["builder_company_role"]
          status: Database["public"]["Enums"]["builder_company_membership_status"]
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          profile_id: string
          role?: Database["public"]["Enums"]["builder_company_role"]
          status?: Database["public"]["Enums"]["builder_company_membership_status"]
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["builder_company_role"]
          status?: Database["public"]["Enums"]["builder_company_membership_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "builder_company_memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "builder_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_memberships_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builder_company_memberships_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      builder_projects: {
        Row: {
          address: string
          budget: number | null
          builder_id: string
          created_at: string
          id: string
          name: string
          photos: Json | null
          plans: Json | null
          receipts: Json | null
          schedules: Json | null
          site_access_details: string | null
          state: string
          status: string
          suburb: string
          updated_at: string
        }
        Insert: {
          address: string
          budget?: number | null
          builder_id: string
          created_at?: string
          id?: string
          name: string
          photos?: Json | null
          plans?: Json | null
          receipts?: Json | null
          schedules?: Json | null
          site_access_details?: string | null
          state: string
          status?: string
          suburb: string
          updated_at?: string
        }
        Update: {
          address?: string
          budget?: number | null
          builder_id?: string
          created_at?: string
          id?: string
          name?: string
          photos?: Json | null
          plans?: Json | null
          receipts?: Json | null
          schedules?: Json | null
          site_access_details?: string | null
          state?: string
          status?: string
          suburb?: string
          updated_at?: string
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          all_day: boolean | null
          created_at: string
          description: string | null
          end_time: string | null
          event_date: string
          event_type: string
          id: string
          job_id: string | null
          location: string | null
          profile_id: string
          project_id: string | null
          reminder_minutes: number | null
          start_time: string | null
          title: string
          updated_at: string
        }
        Insert: {
          all_day?: boolean | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          event_date: string
          event_type?: string
          id?: string
          job_id?: string | null
          location?: string | null
          profile_id: string
          project_id?: string | null
          reminder_minutes?: number | null
          start_time?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          event_date?: string
          event_type?: string
          id?: string
          job_id?: string | null
          location?: string | null
          profile_id?: string
          project_id?: string | null
          reminder_minutes?: number | null
          start_time?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          builder_id: string
          created_at: string
          id: string
          job_id: string | null
          subcontractor_id: string
          updated_at: string
        }
        Insert: {
          builder_id: string
          created_at?: string
          id?: string
          job_id?: string | null
          subcontractor_id: string
          updated_at?: string
        }
        Update: {
          builder_id?: string
          created_at?: string
          id?: string
          job_id?: string | null
          subcontractor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      dual_access_users: {
        Row: {
          created_at: string
          id: string
          profile_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dual_access_users_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dual_access_users_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      external_invoices: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          due_date: string | null
          external_job_id: string
          gst_amount: number
          id: string
          invoice_date: string
          invoice_number: string
          line_items: Json | null
          pdf_url: string | null
          share_token: string
          status: string
          subcontractor_id: string
          total_inc_gst: number
        }
        Insert: {
          amount?: number
          created_at?: string
          description?: string | null
          due_date?: string | null
          external_job_id: string
          gst_amount?: number
          id?: string
          invoice_date?: string
          invoice_number: string
          line_items?: Json | null
          pdf_url?: string | null
          share_token?: string
          status?: string
          subcontractor_id: string
          total_inc_gst?: number
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          due_date?: string | null
          external_job_id?: string
          gst_amount?: number
          id?: string
          invoice_date?: string
          invoice_number?: string
          line_items?: Json | null
          pdf_url?: string | null
          share_token?: string
          status?: string
          subcontractor_id?: string
          total_inc_gst?: number
        }
        Relationships: [
          {
            foreignKeyName: "external_invoices_external_job_id_fkey"
            columns: ["external_job_id"]
            isOneToOne: false
            referencedRelation: "external_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_invoices_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_invoices_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      external_job_documents: {
        Row: {
          category: string | null
          created_at: string
          external_job_id: string
          external_time_log_id: string | null
          file_size: number | null
          file_type: string | null
          id: string
          name: string
          subcontractor_id: string
          url: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          external_job_id: string
          external_time_log_id?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          name: string
          subcontractor_id: string
          url: string
        }
        Update: {
          category?: string | null
          created_at?: string
          external_job_id?: string
          external_time_log_id?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          name?: string
          subcontractor_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_job_documents_external_job_id_fkey"
            columns: ["external_job_id"]
            isOneToOne: false
            referencedRelation: "external_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_job_documents_external_time_log_id_fkey"
            columns: ["external_time_log_id"]
            isOneToOne: false
            referencedRelation: "external_time_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_job_documents_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_job_documents_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      external_jobs: {
        Row: {
          client_address: string | null
          client_company: string | null
          client_email: string | null
          client_name: string | null
          client_phone: string | null
          contract_value: number | null
          created_at: string
          hourly_rate: number | null
          id: string
          location: string | null
          notes: string | null
          pricing_type: string | null
          start_date: string | null
          status: string
          subcontractor_id: string
          title: string
          trade_type: Database["public"]["Enums"]["trade_type"] | null
          updated_at: string
        }
        Insert: {
          client_address?: string | null
          client_company?: string | null
          client_email?: string | null
          client_name?: string | null
          client_phone?: string | null
          contract_value?: number | null
          created_at?: string
          hourly_rate?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          pricing_type?: string | null
          start_date?: string | null
          status?: string
          subcontractor_id: string
          title: string
          trade_type?: Database["public"]["Enums"]["trade_type"] | null
          updated_at?: string
        }
        Update: {
          client_address?: string | null
          client_company?: string | null
          client_email?: string | null
          client_name?: string | null
          client_phone?: string | null
          contract_value?: number | null
          created_at?: string
          hourly_rate?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          pricing_type?: string | null
          start_date?: string | null
          status?: string
          subcontractor_id?: string
          title?: string
          trade_type?: Database["public"]["Enums"]["trade_type"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_jobs_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_jobs_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      external_time_logs: {
        Row: {
          attachment_urls: string[] | null
          created_at: string
          description: string | null
          external_job_id: string
          hours_worked: number
          id: string
          material_items: Json | null
          materials_margin_applied: number | null
          subcontractor_id: string
          timesheet_url: string | null
          total_amount: number | null
          work_date: string
          worker_details: Json | null
          workers_count: number | null
        }
        Insert: {
          attachment_urls?: string[] | null
          created_at?: string
          description?: string | null
          external_job_id: string
          hours_worked?: number
          id?: string
          material_items?: Json | null
          materials_margin_applied?: number | null
          subcontractor_id: string
          timesheet_url?: string | null
          total_amount?: number | null
          work_date: string
          worker_details?: Json | null
          workers_count?: number | null
        }
        Update: {
          attachment_urls?: string[] | null
          created_at?: string
          description?: string | null
          external_job_id?: string
          hours_worked?: number
          id?: string
          material_items?: Json | null
          materials_margin_applied?: number | null
          subcontractor_id?: string
          timesheet_url?: string | null
          total_amount?: number | null
          work_date?: string
          worker_details?: Json | null
          workers_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "external_time_logs_external_job_id_fkey"
            columns: ["external_job_id"]
            isOneToOne: false
            referencedRelation: "external_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_time_logs_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_time_logs_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      inactivity_strikes: {
        Row: {
          created_at: string
          flag_id: string | null
          id: string
          job_id: string | null
          notes: string | null
          profile_id: string
          reason: string
          removed_at: string | null
          removed_by: string | null
        }
        Insert: {
          created_at?: string
          flag_id?: string | null
          id?: string
          job_id?: string | null
          notes?: string | null
          profile_id: string
          reason?: string
          removed_at?: string | null
          removed_by?: string | null
        }
        Update: {
          created_at?: string
          flag_id?: string | null
          id?: string
          job_id?: string | null
          notes?: string | null
          profile_id?: string
          reason?: string
          removed_at?: string | null
          removed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inactivity_strikes_flag_id_fkey"
            columns: ["flag_id"]
            isOneToOne: false
            referencedRelation: "job_inactivity_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inactivity_strikes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inactivity_strikes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inactivity_strikes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inactivity_strikes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_completion_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          job_id: string
          requested_at: string
          status: string
          subcontractor_id: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          job_id: string
          requested_at?: string
          status?: string
          subcontractor_id: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          job_id?: string
          requested_at?: string
          status?: string
          subcontractor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_completion_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_completion_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_completion_requests_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_completion_requests_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_completion_requests_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_completion_requests_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_inactivity_flags: {
        Row: {
          created_at: string
          flagged_at: string
          flagged_by_profile_id: string
          id: string
          inactive_profile_id: string
          job_id: string
          resolved_at: string | null
          resolved_reason: string | null
          response_deadline_at: string
        }
        Insert: {
          created_at?: string
          flagged_at?: string
          flagged_by_profile_id: string
          id?: string
          inactive_profile_id: string
          job_id: string
          resolved_at?: string | null
          resolved_reason?: string | null
          response_deadline_at: string
        }
        Update: {
          created_at?: string
          flagged_at?: string
          flagged_by_profile_id?: string
          id?: string
          inactive_profile_id?: string
          job_id?: string
          resolved_at?: string | null
          resolved_reason?: string | null
          response_deadline_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_inactivity_flags_flagged_by_profile_id_fkey"
            columns: ["flagged_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_inactivity_flags_flagged_by_profile_id_fkey"
            columns: ["flagged_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_inactivity_flags_inactive_profile_id_fkey"
            columns: ["inactive_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_inactivity_flags_inactive_profile_id_fkey"
            columns: ["inactive_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_inactivity_flags_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_inactivity_flags_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_invites: {
        Row: {
          created_at: string
          id: string
          job_id: string
          subcontractor_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          subcontractor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          subcontractor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_invites_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_invites_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_invites_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_invites_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_issues: {
        Row: {
          arbitration_completed_at: string | null
          arbitration_decision: string | null
          arbitration_fee_paid: boolean | null
          arbitration_started_at: string | null
          builder_accepted_at: string | null
          builder_accepted_proposal: boolean | null
          created_at: string
          description: string
          dispute_type: string | null
          evidence_urls: string[] | null
          id: string
          issue_type: string
          job_id: string
          mediation_completed_at: string | null
          mediation_recommendation: string | null
          mediation_started_at: string | null
          milestone_id: string | null
          proposed_amount: number | null
          proposed_amount_reason: string | null
          proposed_at: string | null
          reported_party_id: string | null
          responded_at: string | null
          response_deadline: string | null
          response_evidence_urls: string[] | null
          response_notes: string | null
          response_type: string | null
          reporter_id: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          subcontractor_accepted_at: string | null
          subcontractor_accepted_proposal: boolean | null
          title: string
          updated_at: string
        }
        Insert: {
          arbitration_completed_at?: string | null
          arbitration_decision?: string | null
          arbitration_fee_paid?: boolean | null
          arbitration_started_at?: string | null
          builder_accepted_at?: string | null
          builder_accepted_proposal?: boolean | null
          created_at?: string
          description: string
          dispute_type?: string | null
          evidence_urls?: string[] | null
          id?: string
          issue_type: string
          job_id: string
          mediation_completed_at?: string | null
          mediation_recommendation?: string | null
          mediation_started_at?: string | null
          milestone_id?: string | null
          proposed_amount?: number | null
          proposed_amount_reason?: string | null
          proposed_at?: string | null
          reported_party_id?: string | null
          responded_at?: string | null
          response_deadline?: string | null
          response_evidence_urls?: string[] | null
          response_notes?: string | null
          response_type?: string | null
          reporter_id: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          subcontractor_accepted_at?: string | null
          subcontractor_accepted_proposal?: boolean | null
          title: string
          updated_at?: string
        }
        Update: {
          arbitration_completed_at?: string | null
          arbitration_decision?: string | null
          arbitration_fee_paid?: boolean | null
          arbitration_started_at?: string | null
          builder_accepted_at?: string | null
          builder_accepted_proposal?: boolean | null
          created_at?: string
          description?: string
          dispute_type?: string | null
          evidence_urls?: string[] | null
          id?: string
          issue_type?: string
          job_id?: string
          mediation_completed_at?: string | null
          mediation_recommendation?: string | null
          mediation_started_at?: string | null
          milestone_id?: string | null
          proposed_amount?: number | null
          proposed_amount_reason?: string | null
          proposed_at?: string | null
          reported_party_id?: string | null
          responded_at?: string | null
          response_deadline?: string | null
          response_evidence_urls?: string[] | null
          response_notes?: string | null
          response_type?: string | null
          reporter_id?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          subcontractor_accepted_at?: string | null
          subcontractor_accepted_proposal?: boolean | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_issues_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "job_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_reported_party_id_fkey"
            columns: ["reported_party_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_reported_party_id_fkey"
            columns: ["reported_party_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_issues_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_milestones: {
        Row: {
          amount: number
          approved_at: string | null
          created_at: string
          description: string | null
          id: string
          job_id: string
          order_index: number
          paid_at: string | null
          progress_photos: string[] | null
          requested_at: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          job_id: string
          order_index?: number
          paid_at?: string | null
          progress_photos?: string[] | null
          requested_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          job_id?: string
          order_index?: number
          paid_at?: string | null
          progress_photos?: string[] | null
          requested_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_milestones_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_milestones_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_variation_history: {
        Row: {
          action: string
          created_at: string
          id: string
          new_values: Json | null
          notes: string | null
          old_values: Json | null
          performed_by: string
          variation_id: string
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_values?: Json | null
          notes?: string | null
          old_values?: Json | null
          performed_by: string
          variation_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_values?: Json | null
          notes?: string | null
          old_values?: Json | null
          performed_by?: string
          variation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_variation_history_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variation_history_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variation_history_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "job_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      job_variations: {
        Row: {
          acceptor_ip_address: string | null
          amount_change: number
          create_new_milestone: boolean
          created_at: string
          days_change: number | null
          description: string
          id: string
          job_id: string
          milestone_id: string | null
          new_milestone_title: string | null
          proposer_ip_address: string | null
          requested_by: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          title: string
          updated_at: string
          variation_type: string
        }
        Insert: {
          acceptor_ip_address?: string | null
          amount_change?: number
          create_new_milestone?: boolean
          created_at?: string
          days_change?: number | null
          description: string
          id?: string
          job_id: string
          milestone_id?: string | null
          new_milestone_title?: string | null
          proposer_ip_address?: string | null
          requested_by: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title: string
          updated_at?: string
          variation_type: string
        }
        Update: {
          acceptor_ip_address?: string | null
          amount_change?: number
          create_new_milestone?: boolean
          created_at?: string
          days_change?: number | null
          description?: string
          id?: string
          job_id?: string
          milestone_id?: string | null
          new_milestone_title?: string | null
          proposer_ip_address?: string | null
          requested_by?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title?: string
          updated_at?: string
          variation_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_variations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variations_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "job_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variations_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variations_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variations_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_variations_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          active_inactivity_flag_id: string | null
          budget_max: number | null
          budget_min: number | null
          builder_id: string
          created_at: string
          description: string
          end_date: string | null
          id: string
          images: string[] | null
          insurance_required: boolean | null
          is_private: boolean
          last_message_at: string | null
          location: string
          original_budget_max: number | null
          project_id: string | null
          site_access_details: string | null
          start_date: string | null
          state: string | null
          status: Database["public"]["Enums"]["job_status"]
          street_name: string | null
          suburb: string | null
          title: string
          trade_type: Database["public"]["Enums"]["trade_type"]
          updated_at: string
          variation_total: number | null
        }
        Insert: {
          active_inactivity_flag_id?: string | null
          budget_max?: number | null
          budget_min?: number | null
          builder_id: string
          created_at?: string
          description: string
          end_date?: string | null
          id?: string
          images?: string[] | null
          insurance_required?: boolean | null
          is_private?: boolean
          last_message_at?: string | null
          location: string
          original_budget_max?: number | null
          project_id?: string | null
          site_access_details?: string | null
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          street_name?: string | null
          suburb?: string | null
          title: string
          trade_type: Database["public"]["Enums"]["trade_type"]
          updated_at?: string
          variation_total?: number | null
        }
        Update: {
          active_inactivity_flag_id?: string | null
          budget_max?: number | null
          budget_min?: number | null
          builder_id?: string
          created_at?: string
          description?: string
          end_date?: string | null
          id?: string
          images?: string[] | null
          insurance_required?: boolean | null
          is_private?: boolean
          last_message_at?: string | null
          location?: string
          original_budget_max?: number | null
          project_id?: string | null
          site_access_details?: string | null
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          street_name?: string | null
          suburb?: string | null
          title?: string
          trade_type?: Database["public"]["Enums"]["trade_type"]
          updated_at?: string
          variation_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_active_inactivity_flag_id_fkey"
            columns: ["active_inactivity_flag_id"]
            isOneToOne: false
            referencedRelation: "job_inactivity_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      job_document_assignments: {
        Row: {
          id: string
          job_id: string
          document_id: string
          document_name: string
          document_url: string
          document_type: string
          assigned_by: string
          assigned_at: string
          created_at: string
        }
        Insert: {
          id?: string
          job_id: string
          document_id: string
          document_name: string
          document_url: string
          document_type: string
          assigned_by: string
          assigned_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          job_id?: string
          document_id?: string
          document_name?: string
          document_url?: string
          document_type?: string
          assigned_by?: string
          assigned_at?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_document_assignments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_document_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      late_payment_strikes: {
        Row: {
          builder_profile_id: string
          created_at: string
          days_to_pay: number | null
          id: string
          job_id: string
          kind: string
          milestone_id: string | null
          paid_at: string | null
          requested_at: string
          time_log_id: string | null
        }
        Insert: {
          builder_profile_id: string
          created_at?: string
          days_to_pay?: number | null
          id?: string
          job_id: string
          kind?: string
          milestone_id?: string | null
          paid_at?: string | null
          requested_at: string
          time_log_id?: string | null
        }
        Update: {
          builder_profile_id?: string
          created_at?: string
          days_to_pay?: number | null
          id?: string
          job_id?: string
          kind?: string
          milestone_id?: string | null
          paid_at?: string | null
          requested_at?: string
          time_log_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "late_payment_strikes_builder_profile_id_fkey"
            columns: ["builder_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "late_payment_strikes_builder_profile_id_fkey"
            columns: ["builder_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "late_payment_strikes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "late_payment_strikes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "late_payment_strikes_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "job_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "late_payment_strikes_time_log_id_fkey"
            columns: ["time_log_id"]
            isOneToOne: false
            referencedRelation: "time_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachments: string[] | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        Insert: {
          attachments?: string[] | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          attachments?: string[] | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message: string
          read?: boolean
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      pending_job_notifications: {
        Row: {
          created_at: string
          id: string
          job_id: string
          profile_id: string
          send_at: string
          sent_at: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          profile_id: string
          send_at: string
          sent_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          profile_id?: string
          send_at?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pending_job_notifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_job_notifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_job_notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_job_notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      preferred_contacts: {
        Row: {
          builder_id: string
          created_at: string
          id: string
          notes: string | null
          subcontractor_id: string
        }
        Insert: {
          builder_id: string
          created_at?: string
          id?: string
          notes?: string | null
          subcontractor_id: string
        }
        Update: {
          builder_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          subcontractor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preferred_contacts_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preferred_contacts_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preferred_contacts_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preferred_contacts_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          abn: string | null
          application_status: string
          bio: string | null
          builder_license_number: string | null
          company_name: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          next_commission_discount_multiplier: number | null
          next_commission_discount_reason: string | null
          phone: string | null
          referred_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role: Database["public"]["Enums"]["user_role"]
          trial_started_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          abn?: string | null
          application_status?: string
          bio?: string | null
          builder_license_number?: string | null
          company_name?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          next_commission_discount_multiplier?: number | null
          next_commission_discount_reason?: string | null
          phone?: string | null
          referred_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role: Database["public"]["Enums"]["user_role"]
          trial_started_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          abn?: string | null
          application_status?: string
          bio?: string | null
          builder_license_number?: string | null
          company_name?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          next_commission_discount_multiplier?: number | null
          next_commission_discount_reason?: string | null
          phone?: string | null
          referred_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          trial_started_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          paid_at: string | null
          referee_email: string | null
          referee_id: string | null
          referral_code: string
          referrer_id: string
          reward_amount: number
          status: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          paid_at?: string | null
          referee_email?: string | null
          referee_id?: string | null
          referral_code: string
          referrer_id: string
          reward_amount?: number
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          paid_at?: string | null
          referee_email?: string | null
          referee_id?: string | null
          referral_code?: string
          referrer_id?: string
          reward_amount?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      review_categories: {
        Row: {
          category: string
          created_at: string
          id: string
          rating: number
          review_id: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          rating: number
          review_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          rating?: number
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_categories_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          is_visible: boolean
          job_id: string
          overall_rating: number | null
          rating: number
          reveal_at: string | null
          reviewee_id: string
          reviewer_id: string
          weighted_score: number | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          is_visible?: boolean
          job_id: string
          overall_rating?: number | null
          rating: number
          reveal_at?: string | null
          reviewee_id: string
          reviewer_id: string
          weighted_score?: number | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          is_visible?: boolean
          job_id?: string
          overall_rating?: number | null
          rating?: number
          reveal_at?: string | null
          reviewee_id?: string
          reviewer_id?: string
          weighted_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reviewee_id_fkey"
            columns: ["reviewee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reviewee_id_fkey"
            columns: ["reviewee_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      site_visit_requests: {
        Row: {
          accepted_date: string | null
          builder_notes: string | null
          created_at: string
          id: string
          job_id: string
          last_proposed_by: string | null
          proposed_dates: string[]
          response_required_from: string | null
          status: string
          subcontractor_id: string
          subcontractor_notes: string | null
          time_slots: Json | null
          updated_at: string
        }
        Insert: {
          accepted_date?: string | null
          builder_notes?: string | null
          created_at?: string
          id?: string
          job_id: string
          last_proposed_by?: string | null
          proposed_dates: string[]
          response_required_from?: string | null
          status?: string
          subcontractor_id: string
          subcontractor_notes?: string | null
          time_slots?: Json | null
          updated_at?: string
        }
        Update: {
          accepted_date?: string | null
          builder_notes?: string | null
          created_at?: string
          id?: string
          job_id?: string
          last_proposed_by?: string | null
          proposed_dates?: string[]
          response_required_from?: string | null
          status?: string
          subcontractor_id?: string
          subcontractor_notes?: string | null
          time_slots?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_visit_requests_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visit_requests_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visit_requests_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visit_requests_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontractor_profiles: {
        Row: {
          application_status: string
          bio: string | null
          business_address: string | null
          created_at: string
          hourly_rate: number | null
          id: string
          insurance_expiry: string | null
          insurance_provider: string | null
          is_gst_registered: boolean
          license_number: string | null
          portfolio_images: string[] | null
          profile_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          service_areas: string[] | null
          trades: Database["public"]["Enums"]["trade_type"][]
          updated_at: string
          website: string | null
          years_experience: number | null
        }
        Insert: {
          application_status?: string
          bio?: string | null
          business_address?: string | null
          created_at?: string
          hourly_rate?: number | null
          id?: string
          insurance_expiry?: string | null
          insurance_provider?: string | null
          is_gst_registered?: boolean
          license_number?: string | null
          portfolio_images?: string[] | null
          profile_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_areas?: string[] | null
          trades?: Database["public"]["Enums"]["trade_type"][]
          updated_at?: string
          website?: string | null
          years_experience?: number | null
        }
        Update: {
          application_status?: string
          bio?: string | null
          business_address?: string | null
          created_at?: string
          hourly_rate?: number | null
          id?: string
          insurance_expiry?: string | null
          insurance_provider?: string | null
          is_gst_registered?: boolean
          license_number?: string | null
          portfolio_images?: string[] | null
          profile_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_areas?: string[] | null
          trades?: Database["public"]["Enums"]["trade_type"][]
          updated_at?: string
          website?: string | null
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "subcontractor_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontractor_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          current_period_start: string
          id: string
          plan_type: string
          profile_id: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          plan_type?: string
          profile_id: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          plan_type?: string
          profile_id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          sender_type: string
          ticket_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          sender_type: string
          ticket_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          sender_type?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          created_at: string
          id: string
          priority: string
          profile_id: string
          resolved_at: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          id?: string
          priority?: string
          profile_id: string
          resolved_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          id?: string
          priority?: string
          profile_id?: string
          resolved_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      time_logs: {
        Row: {
          approved_at: string | null
          attachments: string[] | null
          bid_id: string
          created_at: string
          description: string | null
          hours_worked: number
          id: string
          job_id: string
          material_items: Json | null
          materials_margin_applied: number | null
          rejection_notes: string | null
          rejection_reason: string | null
          status: string
          subcontractor_id: string
          timesheet_url: string | null
          total_amount: number | null
          updated_at: string
          work_date: string
          worker_details: Json | null
          workers_count: number
        }
        Insert: {
          approved_at?: string | null
          attachments?: string[] | null
          bid_id: string
          created_at?: string
          description?: string | null
          hours_worked: number
          id?: string
          job_id: string
          material_items?: Json | null
          materials_margin_applied?: number | null
          rejection_notes?: string | null
          rejection_reason?: string | null
          status?: string
          subcontractor_id: string
          timesheet_url?: string | null
          total_amount?: number | null
          updated_at?: string
          work_date: string
          worker_details?: Json | null
          workers_count?: number
        }
        Update: {
          approved_at?: string | null
          attachments?: string[] | null
          bid_id?: string
          created_at?: string
          description?: string | null
          hours_worked?: number
          id?: string
          job_id?: string
          material_items?: Json | null
          materials_margin_applied?: number | null
          rejection_notes?: string | null
          rejection_reason?: string | null
          status?: string
          subcontractor_id?: string
          timesheet_url?: string | null
          total_amount?: number | null
          updated_at?: string
          work_date?: string
          worker_details?: Json | null
          workers_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "time_logs_bid_id_fkey"
            columns: ["bid_id"]
            isOneToOne: false
            referencedRelation: "bids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_type: string
          expires_at: string | null
          id: string
          profile_id: string
        }
        Insert: {
          awarded_at?: string
          badge_type: string
          expires_at?: string | null
          id?: string
          profile_id: string
        }
        Update: {
          awarded_at?: string
          badge_type?: string
          expires_at?: string | null
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      sub_site_diary_entries: {
        Row: {
          created_at: string
          created_by_profile_id: string
          entry_date: string
          id: string
          job_id: string
          notes: string | null
          photos: string[]
          subcontractor_id: string
          updated_at: string
          weather_conditions: string | null
        }
        Insert: {
          created_at?: string
          created_by_profile_id: string
          entry_date: string
          id?: string
          job_id: string
          notes?: string | null
          photos?: string[]
          subcontractor_id: string
          updated_at?: string
          weather_conditions?: string | null
        }
        Update: {
          created_at?: string
          created_by_profile_id?: string
          entry_date?: string
          id?: string
          job_id?: string
          notes?: string | null
          photos?: string[]
          subcontractor_id?: string
          updated_at?: string
          weather_conditions?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sub_site_diary_entries_created_by_profile_id_fkey"
            columns: ["created_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_site_diary_entries_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_site_diary_entries_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sub_site_diary_attendees: {
        Row: {
          arrival_time: string | null
          company: string | null
          created_at: string
          departure_time: string | null
          diary_entry_id: string
          id: string
          name: string | null
          notes: string | null
          subcontractor_id: string | null
          trade: string | null
          updated_at: string
        }
        Insert: {
          arrival_time?: string | null
          company?: string | null
          created_at?: string
          departure_time?: string | null
          diary_entry_id: string
          id?: string
          name?: string | null
          notes?: string | null
          subcontractor_id?: string | null
          trade?: string | null
          updated_at?: string
        }
        Update: {
          arrival_time?: string | null
          company?: string | null
          created_at?: string
          departure_time?: string | null
          diary_entry_id?: string
          id?: string
          name?: string | null
          notes?: string | null
          subcontractor_id?: string | null
          trade?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_site_diary_attendees_diary_entry_id_fkey"
            columns: ["diary_entry_id"]
            isOneToOne: false
            referencedRelation: "sub_site_diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_site_diary_attendees_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_site_diary_attendees_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      site_diary_entries: {
        Row: {
          id: string
          builder_id: string
          project_id: string
          entry_date: string
          weather_conditions: string | null
          notes: string | null
          photos: string[] | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          builder_id: string
          project_id: string
          entry_date: string
          weather_conditions?: string | null
          notes?: string | null
          photos?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          builder_id?: string
          project_id?: string
          entry_date?: string
          weather_conditions?: string | null
          notes?: string | null
          photos?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_diary_entries_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_diary_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      site_diary_attendees: {
        Row: {
          id: string
          diary_entry_id: string
          subcontractor_id: string | null
          name: string | null
          company: string | null
          trade: string | null
          notes: string | null
          arrival_time: string | null
          departure_time: string | null
          created_at: string
        }
        Insert: {
          id?: string
          diary_entry_id: string
          subcontractor_id?: string | null
          name?: string | null
          company?: string | null
          trade?: string | null
          notes?: string | null
          arrival_time?: string | null
          departure_time?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          diary_entry_id?: string
          subcontractor_id?: string | null
          name?: string | null
          company?: string | null
          trade?: string | null
          notes?: string | null
          arrival_time?: string | null
          departure_time?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_diary_attendees_diary_entry_id_fkey"
            columns: ["diary_entry_id"]
            isOneToOne: false
            referencedRelation: "site_diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_diary_attendees_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_diary_attendees_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      site_diary_shares: {
        Row: {
          id: string
          project_id: string
          builder_id: string
          start_date: string
          end_date: string
          share_token: string
          client_name: string | null
          client_email: string | null
          created_at: string
          expires_at: string | null
        }
        Insert: {
          id?: string
          project_id: string
          builder_id: string
          start_date: string
          end_date: string
          share_token?: string
          client_name?: string | null
          client_email?: string | null
          created_at?: string
          expires_at?: string | null
        }
        Update: {
          id?: string
          project_id?: string
          builder_id?: string
          start_date?: string
          end_date?: string
          share_token?: string
          client_name?: string | null
          client_email?: string | null
          created_at?: string
          expires_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_diary_shares_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "builder_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_diary_shares_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      jobs_public: {
        Row: {
          budget_max: number | null
          budget_min: number | null
          builder_id: string | null
          created_at: string | null
          description: string | null
          end_date: string | null
          id: string | null
          images: string[] | null
          insurance_required: boolean | null
          location: string | null
          site_access_details: string | null
          start_date: string | null
          state: string | null
          status: Database["public"]["Enums"]["job_status"] | null
          street_name: string | null
          suburb: string | null
          title: string | null
          trade_type: Database["public"]["Enums"]["trade_type"] | null
          updated_at: string | null
        }
        Insert: {
          budget_max?: never
          budget_min?: never
          builder_id?: string | null
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string | null
          images?: string[] | null
          insurance_required?: boolean | null
          location?: never
          site_access_details?: never
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"] | null
          street_name?: string | null
          suburb?: string | null
          title?: string | null
          trade_type?: Database["public"]["Enums"]["trade_type"] | null
          updated_at?: string | null
        }
        Update: {
          budget_max?: never
          budget_min?: never
          builder_id?: string | null
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string | null
          images?: string[] | null
          insurance_required?: boolean | null
          location?: never
          site_access_details?: never
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"] | null
          street_name?: string | null
          suburb?: string | null
          title?: string | null
          trade_type?: Database["public"]["Enums"]["trade_type"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_builder_id_fkey"
            columns: ["builder_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles_public: {
        Row: {
          company_name: string | null
          created_at: string | null
          full_name: string | null
          id: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          company_name?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          company_name?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      subcontractor_profiles_public: {
        Row: {
          application_status: string | null
          bio: string | null
          created_at: string | null
          hourly_rate: number | null
          id: string | null
          is_gst_registered: boolean | null
          portfolio_images: string[] | null
          profile_id: string | null
          service_areas: string[] | null
          trades: Database["public"]["Enums"]["trade_type"][] | null
          updated_at: string | null
          website: string | null
          years_experience: number | null
        }
        Insert: {
          application_status?: string | null
          bio?: string | null
          created_at?: string | null
          hourly_rate?: number | null
          id?: string | null
          is_gst_registered?: boolean | null
          portfolio_images?: string[] | null
          profile_id?: string | null
          service_areas?: string[] | null
          trades?: Database["public"]["Enums"]["trade_type"][] | null
          updated_at?: string | null
          website?: string | null
          years_experience?: number | null
        }
        Update: {
          application_status?: string | null
          bio?: string | null
          created_at?: string | null
          hourly_rate?: number | null
          id?: string | null
          is_gst_registered?: boolean | null
          portfolio_images?: string[] | null
          profile_id?: string | null
          service_areas?: string[] | null
          trades?: Database["public"]["Enums"]["trade_type"][] | null
          updated_at?: string | null
          website?: string | null
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "subcontractor_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontractor_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_bid: { Args: { _bid_id: string; _job_id: string }; Returns: Json }
      accept_builder_company_invite: {
        Args: { p_invite_code: string }
        Returns: Json
      }
      approve_builder_company_membership: {
        Args: { p_membership_id: string }
        Returns: Json
      }
      builder_can_approve_bids: {
        Args: { builder_profile_id: string }
        Returns: boolean
      }
      builder_can_post_job: {
        Args: { builder_profile_id: string }
        Returns: boolean
      }
      builder_has_overdue_milestones: {
        Args: { builder_profile_id: string }
        Returns: boolean
      }
      builder_has_overdue_payments: {
        Args: { builder_profile_id: string }
        Returns: boolean
      }
      builder_has_overdue_time_logs: {
        Args: { builder_profile_id: string }
        Returns: boolean
      }
      builder_has_pending_reviews: {
        Args: { builder_profile_id: string }
        Returns: boolean
      }
      calculate_builder_payment_rating_for_job: {
        Args: { p_builder_profile_id: string; p_job_id: string }
        Returns: number
      }
      calculate_payment_rating: {
        Args: { days_to_approve: number }
        Returns: number
      }
      can_create_referral: {
        Args: { user_profile_id: string }
        Returns: boolean
      }
      can_submit_review: { Args: { p_job_id: string }; Returns: boolean }
      create_builder_company: { Args: { p_name: string }; Returns: string }
      create_builder_company_invite: {
        Args: {
          p_company_id: string
          p_invited_email: string
          p_role?: Database["public"]["Enums"]["builder_company_role"]
        }
        Returns: {
          accepted_at: string | null
          accepted_by_profile_id: string | null
          company_id: string
          created_at: string
          created_by_profile_id: string
          expires_at: string
          id: string
          invite_code: string
          invited_email: string
          revoked_at: string | null
          revoked_by_profile_id: string | null
          role: Database["public"]["Enums"]["builder_company_role"]
          status: Database["public"]["Enums"]["builder_company_invite_status"]
        }
        SetofOptions: {
          from: "*"
          to: "builder_company_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_profile_on_signup: {
        Args: {
          p_abn?: string
          p_application_status?: string
          p_builder_license_number?: string
          p_company_name?: string
          p_email: string
          p_full_name: string
          p_phone?: string
          p_referred_by?: string
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: string
      }
      get_builder_payment_rating: {
        Args: { p_builder_profile_id: string }
        Returns: {
          avg_days_to_pay: number
          avg_rating: number
          total_payments: number
        }[]
      }
      get_builder_public_profile: {
        Args: { p_builder_profile_id: string }
        Returns: {
          bio: string
          company_documents: string[] | null
          company_name: string
          full_name: string
          id: string
        }[]
      }
      get_builder_subscription_status: {
        Args: { builder_profile_id: string }
        Returns: Json
      }
      get_connected_profile_ids: { Args: never; Returns: string[] }
      get_connected_profiles_safe: {
        Args: never
        Returns: {
          company_name: string
          created_at: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }[]
      }
      get_job_bid_count: { Args: { job_uuid: string }; Returns: number }
      get_my_builder_company_id: { Args: never; Returns: string }
      get_my_profile_id: { Args: never; Returns: string }
      get_premium_subcontractors_by_trade: {
        Args: {
          limit_count?: number
          trade: Database["public"]["Enums"]["trade_type"]
        }
        Returns: {
          avg_rating: number
          company_name: string
          full_name: string
          profile_id: string
          total_reviews: number
          years_experience: number
        }[]
      }
      grant_referral_reward: {
        Args: { p_referee_id: string; p_referrer_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved_builder: { Args: { profile_id: string }; Returns: boolean }
      is_approved_subcontractor: {
        Args: { profile_id: string }
        Returns: boolean
      }
      is_builder_company_admin: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      is_builder_company_member: {
        Args: { _company_id: string; _profile_id: string }
        Returns: boolean
      }
      process_job_payment: {
        Args: { _expected_amount: number; _job_id: string }
        Returns: Json
      }
      revoke_builder_company_membership: {
        Args: { p_membership_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user"
      bid_status: "pending" | "accepted" | "rejected" | "withdrawn"
      builder_company_invite_status:
        | "pending"
        | "accepted"
        | "revoked"
        | "expired"
      builder_company_membership_status: "pending" | "active" | "revoked"
      builder_company_role: "admin" | "site_manager"
      job_status: "open" | "in_progress" | "completed" | "cancelled"
      trade_type:
        | "venetian_plaster"
        | "electrician"
        | "plumber"
        | "carpenter"
        | "painter"
        | "tiler"
        | "roofer"
        | "landscaper"
        | "concreter"
        | "bricklayer"
        | "plasterer"
        | "hvac"
        | "glazier"
        | "flooring"
        | "demolition"
        | "excavation"
        | "other"
        | "silicone"
        | "waterproofing"
        | "joinery"
        | "windows_doors"
        | "aircon_refrigeration"
        | "home_automation"
        | "metal_fabrication"
      user_role: "builder" | "subcontractor"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
    Enums: {
      app_role: ["admin", "user"],
      bid_status: ["pending", "accepted", "rejected", "withdrawn"],
      builder_company_invite_status: [
        "pending",
        "accepted",
        "revoked",
        "expired",
      ],
      builder_company_membership_status: ["pending", "active", "revoked"],
      builder_company_role: ["admin", "site_manager"],
      job_status: ["open", "in_progress", "completed", "cancelled"],
      trade_type: [
        "venetian_plaster",
        "electrician",
        "plumber",
        "carpenter",
        "painter",
        "tiler",
        "roofer",
        "landscaper",
        "concreter",
        "bricklayer",
        "plasterer",
        "hvac",
        "glazier",
        "flooring",
        "demolition",
        "excavation",
        "other",
        "silicone",
        "waterproofing",
        "joinery",
        "windows_doors",
        "aircon_refrigeration",
        "home_automation",
        "metal_fabrication",
      ],
      user_role: ["builder", "subcontractor"],
    },
  },
} as const
