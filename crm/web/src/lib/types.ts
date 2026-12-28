export type Role = 'admin' | 'lo' | 'processor' | 'assistant' | 'web';
export interface User { id: number; email: string; name: string; role: Role; phone?: string; nmls?: string; title?: string; totp_enabled: boolean; mfa_setup_required?: boolean; active: boolean; last_login_at?: string; created_at?: string }
export interface Stage { key: string; name: string; en: string; portal: number; hidden?: boolean; base?: boolean }
export interface Program { name: string; group: string; docs: string[] }
export interface Meta {
  stages: Stage[]; milestones: { es: string; en: string }[]; programs: Record<string, Program>; sources: string[];
  partnerTypes: Record<string, string>; roles: Record<string, string>; lostReasons: string[];
  settings: Record<string, string>; channels: { email: boolean; sms: boolean; whatsapp?: boolean; messenger?: boolean; instagram?: boolean }; inbound?: { twilio: boolean; email: boolean; webhook: string };
  social?: { webhook: string; messenger: boolean; instagram: boolean; whatsappCloud: boolean; leadAds: boolean };
  docLibrary: { key: string; cat: string; es: string; en: string; tip?: string }[]; docCategories: Record<string, string>; docPackages: { key: string; name: string; docs: string[] }[]; signatureTemplates: { key: string; title: string; body: string }[];
  users: { id: number; name: string; role: Role; email: string; phone?: string; nmls?: string; title?: string }[]; publicUrl: string;
  routes?: Record<string, string>; clientTypes?: Record<string, string>; escalation?: Record<string, string>; lenderCategories?: Record<string, string>;
  lenders?: { id: number; name: string; category: string; foreign_national: number }[];
}
export interface Loan {
  id: number; number: string; borrower_id: number; co_borrower_id?: number; realtor_id?: number; title_partner_id?: number;
  lo_id?: number; processor_id?: number; processor2_id?: number; client_type?: string; escalation?: string; program: string; purpose: string; occupancy: string; stage: string; status: string;
  stage_changed_at: string; lost_reason?: string; priority: string; amount?: number; purchase_price?: number; appraised_value?: number;
  down_payment?: number; rate?: number; term_months?: number; lender?: string; lender_loan_number?: string; credit_score?: number;
  monthly_income?: number; monthly_debts?: number; monthly_rent?: number; arv?: number; rehab_budget?: number; comp_bps?: number;
  property_address?: string; property_city?: string; property_state?: string; property_zip?: string; property_type?: string; units?: number;
  lock_date?: string; lock_expires?: string; contract_date?: string; appraisal_due?: string; contingency_date?: string;
  closing_date?: string; funded_date?: string; source?: string; portal_token: string; last_activity_at?: string; created_at: string; updated_at: string;
  first_name: string; last_name: string; borrower_email?: string; borrower_phone?: string; entity_name?: string; realtor_name?: string; lo_name?: string;
  items_total: number; items_done: number; open_tasks: number;
  ltv: number | null; payment: number | null; dscr: number | null; dti: number | null; daysInStage: number; lockDays: number | null; revenue: number | null;
}
export interface Borrower { id: number; first_name: string; last_name: string; email?: string; phone?: string; language: string; entity_name?: string; address?: string; city?: string; state?: string; zip?: string; birthday?: string; source?: string; referred_by_partner_id?: number; notes?: string; tags?: string; has_sensitive?: boolean; created_at?: string; loans_count?: number; closed_count?: number; closed_volume?: number; last_loan_at?: string }
export interface Partner { id: number; type: string; name: string; company?: string; email?: string; phone?: string; license?: string; notes?: string; portal_token?: string; portal_url?: string; loans_count?: number; active_count?: number; closed_count?: number; closed_volume?: number }
export interface Item { id: number; loan_id: number; kind: 'doc' | 'condition'; name: string; description?: string; status: string; borrower_visible: number; due_date?: string; owner?: string | null; doc_date?: string | null; sort: number; updated_at: string }
export interface FileRec { id: number; item_id?: number; name: string; mime?: string; size: number; uploaded_by: string; uploader_name?: string; created_at: string; ai_json?: string | null; ai_at?: string | null }
export interface Task { id: number; loan_id?: number; title: string; notes?: string; due_date?: string; due_time?: string | null; kind?: string; priority: string; assigned_to?: number; assignee?: string; automated: number; done_at?: string; created_at: string; borrower?: string; number?: string; stage?: string; deal_id?: number; deal_title?: string; pipeline_id?: number }
export interface Activity { id: number; loan_id?: number; type: string; body?: string; meta?: string; user_name?: string; actor?: string; created_at: string; borrower?: string }
export interface Template { id: number; key?: string; name: string; channel: string; subject?: string; body: string; shortcut?: string | null; user_id?: number | null; mine?: boolean; can_edit?: boolean }
export interface Automation { id: number; stage: string; action: 'task' | 'message'; title?: string; days: number; template?: string; recipient?: string; active: number }
