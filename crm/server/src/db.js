import Database from 'better-sqlite3';
import { config } from './config.js';
import { DEFAULT_AUTOMATIONS, DEFAULT_TEMPLATES, QUICK_REPLIES, STAGE_PACK_TEMPLATES, applyStageConfig } from './domain.js';

export const db = new Database(config.dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'lo', phone TEXT, nmls TEXT, title TEXT,
    password_hash TEXT NOT NULL, totp_secret TEXT, totp_enabled INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1, failed_logins INTEGER NOT NULL DEFAULT 0, locked_until TEXT,
    last_login_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mfa_pending INTEGER NOT NULL DEFAULT 0, ip TEXT, user_agent TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), expires_at TEXT NOT NULL
  );
  CREATE TABLE partners (
    id INTEGER PRIMARY KEY, type TEXT NOT NULL DEFAULT 'realtor', name TEXT NOT NULL, company TEXT,
    email TEXT, phone TEXT, license TEXT, notes TEXT, portal_token TEXT UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE borrowers (
    id INTEGER PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL DEFAULT '',
    email TEXT, phone TEXT, language TEXT NOT NULL DEFAULT 'es', entity_name TEXT,
    address TEXT, city TEXT, state TEXT, zip TEXT, birthday TEXT,
    source TEXT, referred_by_partner_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
    sensitive TEXT, notes TEXT, tags TEXT, owner_id INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE loans (
    id INTEGER PRIMARY KEY, number TEXT UNIQUE NOT NULL,
    borrower_id INTEGER NOT NULL REFERENCES borrowers(id) ON DELETE CASCADE,
    co_borrower_id INTEGER REFERENCES borrowers(id) ON DELETE SET NULL,
    realtor_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
    title_partner_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
    lo_id INTEGER REFERENCES users(id), processor_id INTEGER REFERENCES users(id),
    program TEXT NOT NULL, purpose TEXT NOT NULL DEFAULT 'purchase', occupancy TEXT NOT NULL DEFAULT 'primary',
    stage TEXT NOT NULL DEFAULT 'lead', stage_changed_at TEXT NOT NULL DEFAULT (datetime('now')),
    status TEXT NOT NULL DEFAULT 'active', lost_reason TEXT, priority TEXT NOT NULL DEFAULT 'normal',
    amount REAL, purchase_price REAL, appraised_value REAL, down_payment REAL,
    rate REAL, term_months INTEGER DEFAULT 360, lender TEXT, lender_loan_number TEXT,
    credit_score INTEGER, monthly_income REAL, monthly_debts REAL, monthly_rent REAL,
    arv REAL, rehab_budget REAL, comp_bps REAL,
    property_address TEXT, property_city TEXT, property_state TEXT, property_zip TEXT,
    property_type TEXT DEFAULT 'sfr', units INTEGER DEFAULT 1,
    lock_date TEXT, lock_expires TEXT, contract_date TEXT, appraisal_due TEXT,
    contingency_date TEXT, closing_date TEXT, funded_date TEXT,
    source TEXT, portal_token TEXT UNIQUE NOT NULL, last_activity_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX loans_stage ON loans(status, stage);
  CREATE TABLE stage_history (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    from_stage TEXT, to_stage TEXT NOT NULL, user_id INTEGER, at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE items (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    kind TEXT NOT NULL DEFAULT 'doc', name TEXT NOT NULL, description TEXT,
    status TEXT NOT NULL DEFAULT 'needed', borrower_visible INTEGER NOT NULL DEFAULT 1,
    due_date TEXT, sort INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX items_loan ON items(loan_id);
  CREATE TABLE files (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    item_id INTEGER REFERENCES items(id) ON DELETE SET NULL, name TEXT NOT NULL, mime TEXT, size INTEGER,
    storage_key TEXT NOT NULL, uploaded_by TEXT NOT NULL, uploader_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY, loan_id INTEGER REFERENCES loans(id) ON DELETE CASCADE,
    title TEXT NOT NULL, notes TEXT, due_date TEXT, priority TEXT NOT NULL DEFAULT 'normal',
    assigned_to INTEGER REFERENCES users(id), created_by INTEGER REFERENCES users(id),
    automated INTEGER NOT NULL DEFAULT 0, done_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX tasks_open ON tasks(done_at, due_date);
  CREATE TABLE activities (
    id INTEGER PRIMARY KEY, loan_id INTEGER REFERENCES loans(id) ON DELETE CASCADE,
    borrower_id INTEGER REFERENCES borrowers(id) ON DELETE CASCADE,
    type TEXT NOT NULL, body TEXT, meta TEXT, user_id INTEGER REFERENCES users(id),
    actor TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX activities_loan ON activities(loan_id, created_at);
  CREATE TABLE templates (
    id INTEGER PRIMARY KEY, key TEXT UNIQUE, name TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'any',
    subject TEXT, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE automations (
    id INTEGER PRIMARY KEY, stage TEXT NOT NULL, action TEXT NOT NULL, title TEXT, days INTEGER DEFAULT 0,
    template TEXT, recipient TEXT, active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE messages (
    id INTEGER PRIMARY KEY, loan_id INTEGER REFERENCES loans(id) ON DELETE CASCADE,
    channel TEXT NOT NULL, recipient TEXT NOT NULL, subject TEXT, body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued', error TEXT, user_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY, user_id INTEGER, actor TEXT, action TEXT NOT NULL, entity TEXT, entity_id INTEGER,
    ip TEXT, meta TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX audit_at ON audit_log(created_at);
  `,
  `
  CREATE TABLE signatures (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    title TEXT NOT NULL, body TEXT NOT NULL, doc_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', signer_name TEXT, signature TEXT,
    signed_at TEXT, ip TEXT, user_agent TEXT,
    created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX signatures_loan ON signatures(loan_id);
  CREATE TABLE reminder_log (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, channel TEXT, status TEXT, sent_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX reminder_loan ON reminder_log(loan_id, kind);
  `,
  `
  ALTER TABLE messages ADD COLUMN direction TEXT NOT NULL DEFAULT 'out';
  ALTER TABLE messages ADD COLUMN read_at TEXT;
  ALTER TABLE messages ADD COLUMN sender TEXT;
  ALTER TABLE messages ADD COLUMN ext_id TEXT;
  UPDATE messages SET read_at = created_at;
  CREATE INDEX messages_loan ON messages(loan_id, created_at);
  CREATE INDEX messages_unread ON messages(direction, read_at);
  CREATE UNIQUE INDEX messages_ext ON messages(ext_id) WHERE ext_id IS NOT NULL;
  `,
  `
  CREATE TABLE social_contacts (
    id INTEGER PRIMARY KEY, platform TEXT NOT NULL, psid TEXT NOT NULL, name TEXT, username TEXT,
    borrower_id INTEGER REFERENCES borrowers(id) ON DELETE SET NULL, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL,
    last_in_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (platform, psid)
  );
  CREATE INDEX social_loan ON social_contacts(loan_id);
  `,
  `
  CREATE TABLE sequences (key TEXT PRIMARY KEY, active INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE sequence_steps (
    id INTEGER PRIMARY KEY, seq_key TEXT NOT NULL REFERENCES sequences(key) ON DELETE CASCADE, ord INTEGER NOT NULL,
    delay_minutes INTEGER NOT NULL DEFAULT 0, channel TEXT NOT NULL, subject TEXT, body TEXT NOT NULL, subject_en TEXT, body_en TEXT
  );
  CREATE INDEX seq_steps ON sequence_steps(seq_key, ord);
  CREATE TABLE enrollments (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, seq_key TEXT NOT NULL,
    step INTEGER NOT NULL DEFAULT 0, next_at TEXT, status TEXT NOT NULL DEFAULT 'active', stop_reason TEXT,
    started_at TEXT NOT NULL DEFAULT (datetime('now')), ended_at TEXT
  );
  CREATE INDEX enroll_due ON enrollments(status, next_at);
  CREATE INDEX enroll_loan ON enrollments(loan_id);
  CREATE TABLE funnel_stats (funnel TEXT NOT NULL, day TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (funnel, day));
  ALTER TABLE loans ADD COLUMN funnel TEXT;
  ALTER TABLE loans ADD COLUMN lead_score INTEGER;
  ALTER TABLE loans ADD COLUMN utm TEXT;
  ALTER TABLE borrowers ADD COLUMN opt_out INTEGER NOT NULL DEFAULT 0;
  `,
  `
  CREATE TABLE site_content (page TEXT NOT NULL, key TEXT NOT NULL, lang TEXT NOT NULL, value TEXT NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (page, key, lang));
  CREATE TABLE site_images (name TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')));
  `,
  `
  CREATE TABLE site_events (page TEXT NOT NULL, type TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (page, type, day));
  `,
  `
  ALTER TABLE borrowers ADD COLUMN ref_code TEXT;
  ALTER TABLE borrowers ADD COLUMN referred_by_borrower_id INTEGER REFERENCES borrowers(id) ON DELETE SET NULL;
  CREATE UNIQUE INDEX borrowers_ref_code ON borrowers(ref_code);
  ALTER TABLE partners ADD COLUMN opt_out INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE rate_watch (
    id INTEGER PRIMARY KEY, loan_id INTEGER REFERENCES loans(id) ON DELETE CASCADE, name TEXT, email TEXT, phone TEXT,
    current_rate REAL, balance REAL, target_rate REAL, active INTEGER NOT NULL DEFAULT 1, last_alert_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE refi_flags (loan_id INTEGER PRIMARY KEY REFERENCES loans(id) ON DELETE CASCADE, flagged_at TEXT NOT NULL, market_rate REAL, savings REAL);
  CREATE TABLE reviews (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT, rating INTEGER NOT NULL DEFAULT 5, body TEXT NOT NULL, lang TEXT NOT NULL DEFAULT 'es',
    source TEXT NOT NULL DEFAULT 'Google', published INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE campaigns (
    id INTEGER PRIMARY KEY, subject TEXT NOT NULL, body TEXT NOT NULL, segment TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft',
    total INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), sent_at TEXT
  );
  CREATE TABLE campaign_recipients (
    id INTEGER PRIMARY KEY, campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref_id INTEGER NOT NULL,
    email TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', error TEXT, sent_at TEXT
  );
  CREATE INDEX campaign_rcpt ON campaign_recipients(campaign_id, status);
  CREATE TABLE chat_sessions (
    id TEXT PRIMARY KEY, page TEXT, lang TEXT NOT NULL DEFAULT 'es', messages TEXT NOT NULL DEFAULT '[]', contact TEXT, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL,
    ip TEXT, turns INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE celebrations (kind TEXT NOT NULL, ref_id INTEGER NOT NULL, year INTEGER NOT NULL, status TEXT, at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (kind, ref_id, year));
  `,
  `
  ALTER TABLE files ADD COLUMN ai_json TEXT;
  ALTER TABLE files ADD COLUMN ai_at TEXT;
  `,
  `
  CREATE TABLE ai_threads (loan_id INTEGER PRIMARY KEY REFERENCES loans(id) ON DELETE CASCADE, day TEXT, replies INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, paused_until TEXT, last_at TEXT);
  ALTER TABLE loans ADD COLUMN ai_review TEXT;
  ALTER TABLE loans ADD COLUMN ai_review_at TEXT;
  `,
  `
  CREATE TABLE panel_users (
    id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL, password_hash TEXT NOT NULL,
    owner INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, failed_logins INTEGER NOT NULL DEFAULT 0, locked_until TEXT,
    last_login_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE panel_sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES panel_users(id) ON DELETE CASCADE, ip TEXT, expires_at TEXT NOT NULL);
  ALTER TABLE site_content ADD COLUMN updated_by_name TEXT;
  ALTER TABLE site_images ADD COLUMN updated_by_name TEXT;
  `,
  `
  CREATE TABLE password_resets (id TEXT PRIMARY KEY, kind TEXT NOT NULL, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL, used_at TEXT);
  ALTER TABLE panel_users ADD COLUMN email TEXT COLLATE NOCASE;
  `,
  `
  ALTER TABLE campaigns ADD COLUMN scheduled_at TEXT;
  ALTER TABLE campaigns ADD COLUMN auto INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE campaign_recipients ADD COLUMN token TEXT;
  ALTER TABLE campaign_recipients ADD COLUMN opened_at TEXT;
  ALTER TABLE campaign_recipients ADD COLUMN clicked_at TEXT;
  ALTER TABLE campaign_recipients ADD COLUMN clicks INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE campaign_recipients ADD COLUMN unsubscribed_at TEXT;
  CREATE UNIQUE INDEX campaign_rcpt_token ON campaign_recipients(token);
  CREATE INDEX campaign_rcpt_sent ON campaign_recipients(sent_at);
  CREATE TABLE email_series (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, segment TEXT NOT NULL, steps TEXT NOT NULL DEFAULT '[]', active INTEGER NOT NULL DEFAULT 0,
    include_existing INTEGER NOT NULL DEFAULT 0, created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE email_series_enroll (
    id INTEGER PRIMARY KEY, series_id INTEGER NOT NULL REFERENCES email_series(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref_id INTEGER NOT NULL,
    step INTEGER NOT NULL DEFAULT 0, next_at TEXT, status TEXT NOT NULL DEFAULT 'active', reason TEXT, enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(series_id, kind, ref_id)
  );
  CREATE TABLE series_sends (
    id INTEGER PRIMARY KEY, series_id INTEGER NOT NULL REFERENCES email_series(id) ON DELETE CASCADE, step INTEGER NOT NULL, kind TEXT NOT NULL, ref_id INTEGER NOT NULL,
    email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, token TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'pending', error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), sent_at TEXT, opened_at TEXT, clicked_at TEXT, clicks INTEGER NOT NULL DEFAULT 0, unsubscribed_at TEXT
  );
  CREATE INDEX series_sends_status ON series_sends(status);
  CREATE INDEX series_sends_sent ON series_sends(sent_at);
  CREATE TABLE mail_clicks (id INTEGER PRIMARY KEY, src TEXT NOT NULL, send_id INTEGER NOT NULL, url TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE INDEX mail_clicks_send ON mail_clicks(src, send_id);
  `,
  `
  ALTER TABLE loans ADD COLUMN app_date TEXT;
  ALTER TABLE loans ADD COLUMN le_sent_date TEXT;
  ALTER TABLE loans ADD COLUMN cd_sent_date TEXT;
  ALTER TABLE loans ADD COLUMN comp_actual REAL;
  ALTER TABLE loans ADD COLUMN comp_paid_date TEXT;
  ALTER TABLE items ADD COLUMN owner TEXT NOT NULL DEFAULT 'borrower';
  ALTER TABLE items ADD COLUMN doc_date TEXT;
  ALTER TABLE items ADD COLUMN partner_reminded_at TEXT;
  ALTER TABLE users ADD COLUMN takes_leads INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE users ADD COLUMN calendar_token TEXT;
  CREATE TABLE compliance_alerts (loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (loan_id, kind, ref));
  CREATE TABLE push_subs (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, endpoint TEXT UNIQUE NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
    ua TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), last_ok_at TEXT
  );
  CREATE TABLE appointments (
    id INTEGER PRIMARY KEY, loan_id INTEGER REFERENCES loans(id) ON DELETE CASCADE, partner_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'call', starts_at TEXT NOT NULL, duration_min INTEGER NOT NULL DEFAULT 30,
    location TEXT, notes TEXT, status TEXT NOT NULL DEFAULT 'scheduled', remind_client INTEGER NOT NULL DEFAULT 1, reminded_at TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX appointments_start ON appointments(starts_at);
  CREATE TABLE commission_splits (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, payee TEXT NOT NULL, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    amount REAL NOT NULL, paid_date TEXT, notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE nps (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, sent_at TEXT, score INTEGER, comment TEXT, answered_at TEXT,
    UNIQUE (loan_id)
  );
  CREATE TABLE marketing_costs (id INTEGER PRIMARY KEY, month TEXT NOT NULL, source TEXT NOT NULL, amount REAL NOT NULL, notes TEXT, UNIQUE (month, source));
  `,
  // 14: custom pipelines with their own automations, auto-replies, personal templates and scheduled messages
  `
  CREATE TABLE pipelines (id INTEGER PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL DEFAULT '#03002e', position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE pipeline_stages (id INTEGER PRIMARY KEY, pipeline_id INTEGER NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE, name TEXT NOT NULL, color TEXT NOT NULL DEFAULT '#64748b', position INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE deals (
    id INTEGER PRIMARY KEY, pipeline_id INTEGER NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE, stage_id INTEGER REFERENCES pipeline_stages(id) ON DELETE SET NULL,
    title TEXT NOT NULL, borrower_id INTEGER REFERENCES borrowers(id) ON DELETE SET NULL, partner_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
    value REAL, owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL, status TEXT NOT NULL DEFAULT 'open', lost_reason TEXT, notes TEXT,
    stage_changed_at TEXT NOT NULL DEFAULT (datetime('now')), created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX deals_board ON deals(pipeline_id, status, stage_id);
  CREATE TABLE deal_events (id INTEGER PRIMARY KEY, deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE, type TEXT NOT NULL, body TEXT NOT NULL, user_id INTEGER, at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE deal_automations (
    id INTEGER PRIMARY KEY, stage_id INTEGER NOT NULL REFERENCES pipeline_stages(id) ON DELETE CASCADE, action TEXT NOT NULL,
    days INTEGER NOT NULL DEFAULT 0, title TEXT, channel TEXT, subject TEXT, body TEXT, target_stage_id INTEGER, active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE deal_jobs (id INTEGER PRIMARY KEY, deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE, automation_id INTEGER NOT NULL REFERENCES deal_automations(id) ON DELETE CASCADE, stage_id INTEGER NOT NULL, run_at TEXT NOT NULL, done_at TEXT, result TEXT);
  CREATE INDEX deal_jobs_due ON deal_jobs(done_at, run_at);
  ALTER TABLE tasks ADD COLUMN deal_id INTEGER REFERENCES deals(id) ON DELETE CASCADE;
  CREATE TABLE auto_replies (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, keywords TEXT, channels TEXT NOT NULL DEFAULT 'sms,whatsapp,messenger,instagram',
    body TEXT NOT NULL, body_en TEXT, cooldown_h INTEGER NOT NULL DEFAULT 12, active INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE auto_reply_log (sender TEXT NOT NULL, rule_id INTEGER NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE INDEX auto_reply_log_s ON auto_reply_log(sender, rule_id, at);
  ALTER TABLE templates ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE templates ADD COLUMN shortcut TEXT;
  UPDATE templates SET shortcut = substr(key, 4) WHERE substr(key, 1, 3) = 'qr_';
  UPDATE templates SET shortcut = 'docs' WHERE key = 'docs';
  UPDATE templates SET shortcut = 'seguimiento' WHERE key = 'followup';
  UPDATE templates SET shortcut = 'bienvenida' WHERE key = 'welcome';
  CREATE TABLE scheduled_messages (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, channel TEXT NOT NULL, subject TEXT, body TEXT NOT NULL,
    send_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', error TEXT, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX scheduled_due ON scheduled_messages(status, send_at);
  `,
  // 15: alarms (calls with a time, reminders before appointments, uncontacted leads, unanswered messages, daily summary)
  `
  ALTER TABLE tasks ADD COLUMN due_time TEXT;
  ALTER TABLE tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'todo';
  CREATE TABLE alert_log (user_id INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, kind, ref));
  `,
  // 16: backup processor, client type A–H + escalation, lenders catalog, TVRE (real estate) pipeline data
  `
  ALTER TABLE loans ADD COLUMN processor2_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE loans ADD COLUMN client_type TEXT;
  ALTER TABLE loans ADD COLUMN escalation TEXT;
  CREATE TABLE lenders (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'nonqm', programs TEXT, notes TEXT, restrictions TEXT,
    foreign_national INTEGER NOT NULL DEFAULT 0, website TEXT, contact TEXT, active INTEGER NOT NULL DEFAULT 1, position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE pipelines ADD COLUMN kind TEXT;
  ALTER TABLE pipeline_stages ADD COLUMN key TEXT;
  ALTER TABLE deals ADD COLUMN data TEXT;
  ALTER TABLE deals ADD COLUMN loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL;
  CREATE TABLE deal_flags (deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (deal_id, kind, ref));
  `,
  // 17: webinar registrations (landing pages): personal link, reminders sent, attendance and follow-up
  `
  CREATE TABLE webinar_regs (
    id INTEGER PRIMARY KEY, webinar TEXT NOT NULL, event_start TEXT NOT NULL, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL,
    first_name TEXT, token TEXT NOT NULL UNIQUE, consent INTEGER NOT NULL DEFAULT 0, lang TEXT NOT NULL DEFAULT 'es', question TEXT,
    reminders TEXT NOT NULL DEFAULT '', joined_at TEXT, followup_at TEXT, replay_sent INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX webinar_regs_once ON webinar_regs (webinar, event_start, loan_id);
  CREATE INDEX webinar_regs_event ON webinar_regs (webinar, event_start);
  `,
  // 18: landing copies made in the website panel ("Duplicar embudo"): pages built from the original at serve time
  `
  CREATE TABLE site_clones (key TEXT PRIMARY KEY, name TEXT NOT NULL, base TEXT NOT NULL, source TEXT NOT NULL, created_by_name TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  `,
  // 19: equity report, credit path, AI reactivation, call notes, investor analyzer, open houses and offer letters
  `
  ALTER TABLE borrowers ADD COLUMN sms_consent INTEGER NOT NULL DEFAULT 0;
  UPDATE borrowers SET sms_consent = 1 WHERE id IN (SELECT borrower_id FROM loans WHERE funnel IS NOT NULL OR source IN ('Web / Formulario','Referido de cliente'));
  ALTER TABLE borrowers ADD COLUMN equity_off INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE loans ADD COLUMN home_value REAL;
  ALTER TABLE loans ADD COLUMN home_value_at TEXT;
  CREATE TABLE equity_reports (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, month TEXT NOT NULL, token TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', error TEXT, sent_at TEXT, opened_at TEXT, clicked_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (loan_id, month)
  );
  CREATE TABLE credit_plans (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL UNIQUE REFERENCES loans(id) ON DELETE CASCADE,
    start_score INTEGER, goal_score INTEGER NOT NULL, current_score INTEGER, months INTEGER NOT NULL DEFAULT 6, savings_goal REAL,
    steps TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'active', next_check TEXT, last_check TEXT, notify_client INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE credit_checks (id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL REFERENCES credit_plans(id) ON DELETE CASCADE, score INTEGER, note TEXT, by_name TEXT, at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE reactivations (
    id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, channel TEXT NOT NULL DEFAULT 'email', subject TEXT, body TEXT NOT NULL,
    reason TEXT, ai INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', result TEXT, decided_by INTEGER REFERENCES users(id), decided_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX reactivations_status ON reactivations (status, loan_id);
  CREATE TABLE investor_analyses (id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL, kind TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE open_houses (
    id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, partner_id INTEGER NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
    address TEXT NOT NULL, city TEXT, state TEXT, price REAL NOT NULL, taxes REAL, insurance REAL, hoa REAL, event_date TEXT, event_time TEXT,
    active INTEGER NOT NULL DEFAULT 1, visits INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE loans ADD COLUMN open_house_id INTEGER REFERENCES open_houses(id) ON DELETE SET NULL;
  CREATE TABLE offer_letters (
    id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE, partner_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
    address TEXT NOT NULL, price REAL NOT NULL, amount REAL, notes TEXT, status TEXT NOT NULL DEFAULT 'requested', reason TEXT, letter TEXT,
    requested_at TEXT NOT NULL DEFAULT (datetime('now')), decided_at TEXT, decided_by INTEGER REFERENCES users(id)
  );
  CREATE INDEX offer_letters_status ON offer_letters (status);
  `,
  // 20: social media content calendar (publishes to Facebook / Instagram through Meta) and comments inbox
  `
  CREATE TABLE social_posts (
    id INTEGER PRIMARY KEY, title TEXT, caption TEXT NOT NULL DEFAULT '', platforms TEXT NOT NULL DEFAULT 'facebook,instagram', link TEXT,
    media TEXT NOT NULL DEFAULT '[]', add_footer INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'draft', scheduled_at TEXT,
    results TEXT NOT NULL DEFAULT '{}', error TEXT, ai INTEGER NOT NULL DEFAULT 0, notes TEXT,
    created_by INTEGER REFERENCES users(id), approved_by INTEGER REFERENCES users(id), published_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX social_posts_due ON social_posts (status, scheduled_at);
  CREATE TABLE social_media (id INTEGER PRIMARY KEY, file TEXT NOT NULL UNIQUE, mime TEXT NOT NULL, kind TEXT NOT NULL, size INTEGER NOT NULL, name TEXT, created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE social_comments (
    id INTEGER PRIMARY KEY, platform TEXT NOT NULL, ext_id TEXT NOT NULL UNIQUE, post_ext_id TEXT, post_id INTEGER REFERENCES social_posts(id) ON DELETE SET NULL,
    post_caption TEXT, post_link TEXT, parent_ext_id TEXT, author_id TEXT, author_name TEXT, text TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new', reply_text TEXT, private_text TEXT, replied_by INTEGER REFERENCES users(id), replied_at TEXT, error TEXT,
    commented_at TEXT NOT NULL DEFAULT (datetime('now')), created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX social_comments_status ON social_comments (status, commented_at);
  `,
  // 21: real-estate WhatsApp assistant (TVRE): one conversation state per sender
  `
  CREATE TABLE tvre_bot (
    id INTEGER PRIMARY KEY, sender TEXT NOT NULL UNIQUE, channel TEXT NOT NULL, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL,
    borrower_id INTEGER REFERENCES borrowers(id) ON DELETE SET NULL, status TEXT NOT NULL DEFAULT 'active', state TEXT NOT NULL DEFAULT '{}',
    deal_ids TEXT NOT NULL DEFAULT '[]', reminders INTEGER NOT NULL DEFAULT 0, handoff_reason TEXT,
    last_in_at TEXT, last_out_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX tvre_bot_loan ON tvre_bot (loan_id);
  CREATE INDEX tvre_bot_status ON tvre_bot (status);
  `,
  // 22: devices, licenses per LO, calls, calendar sync
  `
  CREATE TABLE user_devices (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, fingerprint TEXT NOT NULL, label TEXT, ip TEXT,
    first_seen TEXT NOT NULL DEFAULT (datetime('now')), last_seen TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, fingerprint)
  );
  ALTER TABLE sessions ADD COLUMN last_seen TEXT;
  CREATE TABLE user_licenses (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL DEFAULT 'state',
    state TEXT, number TEXT, expires TEXT, notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX user_licenses_user ON user_licenses (user_id);
  CREATE TABLE calls (
    id INTEGER PRIMARY KEY, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    to_number TEXT NOT NULL, agent_number TEXT, sid TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'queued', duration INTEGER, record INTEGER NOT NULL DEFAULT 0,
    recording_sid TEXT, recording_url TEXT, transcript TEXT, summary TEXT, error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX calls_loan ON calls (loan_id);
  CREATE TABLE calendar_links (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL, email TEXT,
    refresh_token TEXT, access_token TEXT, expires_at TEXT, calendar_id TEXT, last_sync_at TEXT, error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, provider)
  );
  CREATE TABLE calendar_events (
    id INTEGER PRIMARY KEY, link_id INTEGER NOT NULL REFERENCES calendar_links(id) ON DELETE CASCADE, appointment_id INTEGER REFERENCES appointments(id) ON DELETE CASCADE,
    ext_id TEXT NOT NULL, title TEXT, starts_at TEXT, ends_at TEXT, busy INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (link_id, ext_id)
  );
  CREATE INDEX calendar_events_start ON calendar_events (starts_at);
  `,
  // 23: per-call webhook secret; calendar OAuth state
  `
  ALTER TABLE calls ADD COLUMN secret TEXT;
  ALTER TABLE calendar_links ADD COLUMN sync_token TEXT;
  `,
  // 24: audit fixes: documents copied to S3, 30-day trash, TCPA consent records, client authorization to share with the Realtor
  `
  CREATE TABLE backup_files (storage_key TEXT PRIMARY KEY, at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE files_trash (
    id INTEGER PRIMARY KEY, loan_id INTEGER, name TEXT, storage_key TEXT NOT NULL, row TEXT NOT NULL,
    deleted_by TEXT, deleted_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE consents (
    id INTEGER PRIMARY KEY, borrower_id INTEGER REFERENCES borrowers(id) ON DELETE CASCADE, loan_id INTEGER REFERENCES loans(id) ON DELETE SET NULL,
    kind TEXT NOT NULL, granted INTEGER NOT NULL DEFAULT 1, text TEXT, page TEXT, ip TEXT, user_agent TEXT, actor TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX consents_borrower ON consents (borrower_id, kind);
  ALTER TABLE loans ADD COLUMN realtor_share INTEGER;
  UPDATE loans SET realtor_share = 1 WHERE realtor_id IS NOT NULL;
  `,
  // 25: lead heat, portal visits, liquid assets from documents, quiet-Realtor reminders, system monitor
  `
  ALTER TABLE loans ADD COLUMN heat INTEGER;
  ALTER TABLE loans ADD COLUMN heat_reasons TEXT;
  ALTER TABLE loans ADD COLUMN heat_at TEXT;
  ALTER TABLE loans ADD COLUMN portal_seen_at TEXT;
  ALTER TABLE loans ADD COLUMN portal_views INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE loans ADD COLUMN liquid_assets REAL;
  CREATE INDEX loans_heat ON loans (status, stage, heat);
  ALTER TABLE partners ADD COLUMN nudged_at TEXT;
  CREATE TABLE monitor_events (id INTEGER PRIMARY KEY, state TEXT NOT NULL, label TEXT NOT NULL, detail TEXT, sent_via TEXT, at TEXT NOT NULL DEFAULT (datetime('now')));
  `,
  // 26: Homes: property catalog on the website, each property with its own 4-step funnel
  `
  CREATE TABLE homes (
    id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, status TEXT NOT NULL DEFAULT 'available', active INTEGER NOT NULL DEFAULT 0,
    sort INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT '{}', created_by_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE home_stats (home_id INTEGER NOT NULL, step TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (home_id, step, day));
  `,
  // 27: funnel builder: the team's own landing funnels, edits of the built-in ones, and their own follow-up sequences
  `
  CREATE TABLE funnel_pages (
    slug TEXT PRIMARY KEY, builtin INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT '{}', created_by_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE sequence_defs (
    key TEXT PRIMARY KEY, name TEXT NOT NULL, goal TEXT, stop_on_reply INTEGER NOT NULL DEFAULT 1, next TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,
];

function migrate() {
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (n INTEGER PRIMARY KEY, at TEXT DEFAULT (datetime(\'now\')))');
  const done = new Set(db.prepare('SELECT n FROM _migrations').all().map((r) => r.n));
  MIGRATIONS.forEach((sql, i) => {
    if (done.has(i)) return;
    db.transaction(() => { db.exec(sql); db.prepare('INSERT INTO _migrations (n) VALUES (?)').run(i); })();
  });
  if (!db.prepare('SELECT 1 FROM templates LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO templates (key, name, channel, subject, body) VALUES (?,?,?,?,?)');
    for (const t of DEFAULT_TEMPLATES) ins.run(t.key, t.name, t.channel, t.subject, t.body);
  }
  {
    const ins = db.prepare('INSERT OR IGNORE INTO templates (key, name, channel, subject, body) VALUES (?,?,?,?,?)');
    for (const t of STAGE_PACK_TEMPLATES) ins.run(t.key, t.name, t.channel, t.subject, t.body);
  }
  {
    const ins = db.prepare('INSERT OR IGNORE INTO templates (key, name, channel, subject, body) VALUES (?,?,?,?,?)');
    for (const t of QUICK_REPLIES) ins.run(t.key, t.name, 'any', t.subject || null, t.body);
  }
  // Default "/" shortcuts for the built-in templates (only where none was set).
  db.exec(`UPDATE templates SET shortcut = CASE key WHEN 'docs' THEN 'docs' WHEN 'followup' THEN 'seguimiento' WHEN 'welcome' THEN 'bienvenida' ELSE substr(key, 4) END
    WHERE shortcut IS NULL AND (substr(key, 1, 3) = 'qr_' OR key IN ('docs','followup','welcome'))`);
  if (!db.prepare('SELECT 1 FROM automations LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO automations (stage, action, title, days, template, recipient) VALUES (?,?,?,?,?,?)');
    for (const a of DEFAULT_AUTOMATIONS) ins.run(a.stage, a.action, a.title || null, a.days || 0, a.template || null, a.to || null);
  }
  // White label (Ajustes → Marca). An install that already had data keeps the original brand exactly as it was;
  // a fresh install starts neutral and the admin completes the setup wizard.
  if (!db.prepare("SELECT 1 FROM settings WHERE key = 'brand_setup_done'").get()) {
    const existing = !!db.prepare('SELECT 1 FROM users LIMIT 1').get() || !!db.prepare("SELECT 1 FROM settings WHERE key = 'company_name'").get();
    const preset = existing
      ? { brand_setup_done: '1', brand_advisor: 'Tony Valdes', brand_advisor_short: 'Tony', brand_advisor_nmls: '1593970', brand_partner: 'Loan Factory', brand_partner_nmls: '320841',
        brand_direct: 'TVL Direct', brand_realestate: 'Tony Valdes Real Estate', brand_prefix: 'TVL', brand_theme: 'gold' }
      : { brand_setup_done: '0', company_name: 'Mi Empresa', company_tagline: '', brand_advisor: '', brand_advisor_short: '', brand_advisor_nmls: '', brand_partner: '', brand_partner_nmls: '',
        brand_direct: '', brand_realestate: '', brand_prefix: 'LN', brand_theme: 'gold', social_hashtags: '#PrestamosHipotecarios #CasaPropia' };
    const insB = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(preset)) insB.run(k, v);
  }
  const defaults = {
    mod_realestate: '1', mod_social: '1', mod_web: '1', mod_investor: '1',
    company_name: 'Tony Valdes Loans', company_tagline: 'Financiamiento inteligente para crecer tu patrimonio',
    company_phone: '', company_email: '', company_nmls: '', company_website: '', company_address: '',
    disclaimer: 'Esto no es un compromiso de préstamo. Sujeto a aprobación de crédito, verificación y evaluación de la propiedad. Equal Housing Opportunity.',
    stale_days: '14', lock_warning_days: '7', goal_monthly_volume: '', goal_monthly_units: '',
    reminders_enabled: '0', reminder_channels: 'email,sms', reminder_docs_days: '3', reminder_closing_days: '3', reminder_hour: '10', reminder_tz: 'America/New_York', inbox_notify_lo: '1', social_autolead: '1', sequences_enabled: '1', review_url: '', site_tools: '1',
    market_rate_30y: '', refi_threshold: '0.75', refi_alerts_auto: '0', referral_reward: '', celebrations_enabled: '0', celebration_channels: 'email,sms', site_pixel_id: '', site_ga4_id: '', site_reviews: '1', ai_chat_enabled: '1', ai_inbox_mode: 'off', ai_inbox_channels: 'whatsapp,messenger,instagram,sms', ai_inbox_start: '9', ai_inbox_end: '18', ai_auto_analyze: '0', flyer_apr: '', notify_realtor_leads: '1', newsletter_reminder: '1',
    equity_reports: '0', equity_day: '5', equity_appreciation: '4', equity_max_cltv: '80', reactivation_enabled: '1', reactivation_days: '60', reactivation_weekly: '20', investor_rate: '', investor_flip_rate: '11',
    social_footer: '{empresa} · NMLS {nmls} · Equal Housing Opportunity', social_hashtags: '#TonyValdesLoans #PrestamosHipotecarios #CasaPropia', social_default_time: '10:00',
    mfa_required: '1', monitor_enabled: '1', monitor_email: '', monitor_phone: '', realtor_nudge: '1', realtor_nudge_days: '45', doc_autofill: '1', ftsa_guard: '1', retention_lead_months: '25', retention_closed_years: '5',
  };
  const ins = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaults)) ins.run(k, v);
}
migrate();

export const getSettings = () => Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((r) => [r.key, r.value]));

export function audit(req, action, entity, entityId, meta) {
  db.prepare('INSERT INTO audit_log (user_id, actor, action, entity, entity_id, ip, meta) VALUES (?,?,?,?,?,?,?)').run(
    req?.user?.id ?? null, req?.actor ?? req?.user?.email ?? null, action, entity ?? null, entityId ?? null,
    req?.ip ?? null, meta ? JSON.stringify(meta) : null,
  );
}

export function nextLoanNumber() {
  const y = new Date().getFullYear();
  const pre = (String(db.prepare("SELECT value FROM settings WHERE key = 'brand_prefix'").get()?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)) || 'LN';
  const row = db.prepare("SELECT number FROM loans WHERE number LIKE ? ORDER BY id DESC LIMIT 1").get(`${pre}-${y}-%`);
  const n = row ? Number(row.number.split('-')[2]) + 1 : 1;
  return `${pre}-${y}-${String(n).padStart(4, '0')}`;
}

// Custom mortgage stages (names, order, hidden, own stages)
try { applyStageConfig(db.prepare("SELECT value FROM settings WHERE key = 'loan_stages'").get()?.value); } catch (e) { console.error('loan_stages', e); }
