/**
 * Tipos TypeScript escritos à mão refletindo `supabase/migrations/0001_init.sql`.
 *
 * Não há projeto Supabase real conectado ainda, então isso não foi gerado via
 * `supabase gen types typescript` (comando configurado em `npm run db:types`
 * para uso futuro, quando houver um projeto real linkado). Sempre que o
 * schema mudar, atualize este arquivo manualmente até lá.
 *
 * Formato compatível com o genérico esperado por `@supabase/supabase-js` e
 * `@supabase/ssr`: `Database['public']['Tables'][...]['Row' | 'Insert' | 'Update']`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type EventStatus = "draft" | "published" | "archived";
export type OrderStatus = "pending" | "paid" | "expired" | "cancelled";
export type TicketStatus = "valid" | "used" | "cancelled";
export type CheckinResult = "valid" | "duplicate" | "invalid";

export interface Database {
  public: {
    Tables: {
      events: {
        Row: {
          id: string;
          name: string;
          event_date: string | null;
          location: string | null;
          logo_url: string | null;
          status: EventStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          event_date?: string | null;
          location?: string | null;
          logo_url?: string | null;
          status?: EventStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          event_date?: string | null;
          location?: string | null;
          logo_url?: string | null;
          status?: EventStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      payment_settings: {
        Row: {
          id: string;
          event_id: string;
          mp_access_token_encrypted: string | null;
          mp_public_key: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: string;
          event_id: string;
          mp_access_token_encrypted?: string | null;
          mp_public_key?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: string;
          event_id?: string;
          mp_access_token_encrypted?: string | null;
          mp_public_key?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      ticket_types: {
        Row: {
          id: string;
          event_id: string;
          name: string;
          description: string | null;
          price_cents: number;
          benefits: Json;
          refund_policy: string | null;
          quantity_total: number;
          quantity_sold: number;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          name: string;
          description?: string | null;
          price_cents?: number;
          benefits?: Json;
          refund_policy?: string | null;
          quantity_total: number;
          quantity_sold?: number;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          name?: string;
          description?: string | null;
          price_cents?: number;
          benefits?: Json;
          refund_policy?: string | null;
          quantity_total?: number;
          quantity_sold?: number;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          event_id: string;
          buyer_name: string;
          buyer_email: string;
          buyer_phone: string | null;
          buyer_document: string | null;
          status: OrderStatus;
          total_cents: number;
          mp_payment_id: string | null;
          mp_pix_qr_code: string | null;
          mp_pix_qr_code_base64: string | null;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          buyer_name: string;
          buyer_email: string;
          buyer_phone?: string | null;
          buyer_document?: string | null;
          status?: OrderStatus;
          total_cents?: number;
          mp_payment_id?: string | null;
          mp_pix_qr_code?: string | null;
          mp_pix_qr_code_base64?: string | null;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          buyer_name?: string;
          buyer_email?: string;
          buyer_phone?: string | null;
          buyer_document?: string | null;
          status?: OrderStatus;
          total_cents?: number;
          mp_payment_id?: string | null;
          mp_pix_qr_code?: string | null;
          mp_pix_qr_code_base64?: string | null;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          ticket_type_id: string;
          quantity: number;
          unit_price_cents: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          ticket_type_id: string;
          quantity: number;
          unit_price_cents: number;
        };
        Update: {
          id?: string;
          order_id?: string;
          ticket_type_id?: string;
          quantity?: number;
          unit_price_cents?: number;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          id: string;
          order_id: string;
          ticket_type_id: string;
          code: string;
          qr_payload: string;
          status: TicketStatus;
          checked_in_at: string | null;
          buyer_name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          ticket_type_id: string;
          code: string;
          qr_payload: string;
          status?: TicketStatus;
          checked_in_at?: string | null;
          buyer_name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          ticket_type_id?: string;
          code?: string;
          qr_payload?: string;
          status?: TicketStatus;
          checked_in_at?: string | null;
          buyer_name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      checkins: {
        Row: {
          id: string;
          ticket_id: string | null;
          validated_by: string | null;
          validated_at: string;
          location: string | null;
          result: CheckinResult;
        };
        Insert: {
          id?: string;
          ticket_id?: string | null;
          validated_by?: string | null;
          validated_at?: string;
          location?: string | null;
          result: CheckinResult;
        };
        Update: {
          id?: string;
          ticket_id?: string | null;
          validated_by?: string | null;
          validated_at?: string;
          location?: string | null;
          result?: CheckinResult;
        };
        Relationships: [];
      };
      payment_webhooks_log: {
        Row: {
          id: string;
          mp_notification_id: string;
          payload: Json | null;
          processed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          mp_notification_id: string;
          payload?: Json | null;
          processed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          mp_notification_id?: string;
          payload?: Json | null;
          processed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      increment_ticket_type_sold: {
        Args: { p_ticket_type_id: string; p_quantity: number };
        Returns: void;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

// Aliases de conveniência para uso nos Agentes 3/4.
export type Event = Database["public"]["Tables"]["events"]["Row"];
export type PaymentSettings =
  Database["public"]["Tables"]["payment_settings"]["Row"];
export type TicketType = Database["public"]["Tables"]["ticket_types"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Database["public"]["Tables"]["order_items"]["Row"];
export type Ticket = Database["public"]["Tables"]["tickets"]["Row"];
export type Checkin = Database["public"]["Tables"]["checkins"]["Row"];
export type PaymentWebhookLog =
  Database["public"]["Tables"]["payment_webhooks_log"]["Row"];
