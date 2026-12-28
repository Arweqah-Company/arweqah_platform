# Database design

All 84 tables of the PostgreSQL database (`arweqah_platform`), generated from the live schema after the last migration (`NodeHeadRoles`, 2026-11-02). Part 1 is the ER diagrams (one per area; a box with no columns is a table that lives in another area); part 2 describes what each table does.

> **Rule (CLAUDE.md):** every new table (or column that changes a relation) is added to this file in the same change as its migration: its columns in the diagram of its area, and one row in the description tables. `README.md` §6 keeps the short overview; this file is the full reference.

Conventions: `PK` primary key · `FK` foreign key · `UK` unique. Every `*_translations` table holds the names of its parent in `ar` and `en` (`lang`). Most tables have `id uuid`, `created_at`, `updated_at`; business entities also carry `revision` for optimistic concurrency.

## Part 1 — ER diagrams

### 1. Identity and sign-in

```mermaid
erDiagram
  users {
    uuid id PK
    character_varying name
    character_varying email UK
    character_varying locale
    character_varying phone
    boolean is_active
    boolean email_verified
    text image
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying theme
    timestamp_with_time_zone first_verified_at
  }
  auth_accounts {
    uuid id PK
    text account_id
    text provider_id
    uuid user_id FK
    text access_token
    text refresh_token
    text id_token
    timestamp_with_time_zone access_token_expires_at
    timestamp_with_time_zone refresh_token_expires_at
    text scope
    text password
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  auth_sessions {
    uuid id PK
    timestamp_with_time_zone expires_at
    text token UK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    text ip_address
    text user_agent
    uuid user_id FK
    timestamp_with_time_zone mfa_verified_at
    timestamp_with_time_zone admin_mode_enabled_at
    timestamp_with_time_zone admin_mode_last_activity_at
    uuid impersonated_by_user_id FK
    uuid impersonator_session_id FK
    timestamp_with_time_zone impersonation_last_activity_at
  }
  auth_verifications {
    uuid id PK
    text identifier
    text value
    timestamp_with_time_zone expires_at
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  authenticators {
    uuid user_id PK,FK
    text secret_enc
    timestamp_with_time_zone enabled_at
    bigint last_used_step
    integer failed_count
    timestamp_with_time_zone locked_until
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  authenticator_backup_codes {
    uuid id PK
    uuid user_id FK
    character_varying code_hash
    timestamp_with_time_zone used_at
    timestamp_with_time_zone created_at
  }
  enrollment_invites {
    uuid id PK
    uuid user_id FK
    character_varying token_hash
    timestamp_with_time_zone expires_at
    timestamp_with_time_zone used_at
    timestamp_with_time_zone created_at
  }
  email_login_codes {
    uuid user_id PK, FK
    character_varying code_hash
    timestamp_with_time_zone expires_at
    integer attempts
    timestamp_with_time_zone created_at
  }
  trusted_devices {
    uuid id PK
    uuid user_id FK
    character_varying token_hash
    character_varying label
    timestamp_with_time_zone created_at
    timestamp_with_time_zone last_used_at
    timestamp_with_time_zone expires_at
  }
  security_settings {
    character_varying key PK
    integer value
    uuid updated_by
    timestamp_with_time_zone updated_at
  }
  agent_conversations {
    uuid id PK
    uuid user_id FK
    character_varying title
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  agent_messages {
    uuid id PK
    uuid conversation_id FK
    character_varying role
    text text
    jsonb draft
    character_varying draft_status
    timestamp_with_time_zone draft_expires_at
    timestamp_with_time_zone executed_at
    jsonb result
    jsonb links
    jsonb form
    character_varying form_status
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  agent_message_files {
    uuid id PK
    uuid message_id FK
    uuid file_id FK,UK
    smallint position
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  allowed_email_domains {
    character_varying domain PK
    uuid created_by
    timestamp_with_time_zone created_at
  }
  users ||--o{ auth_sessions : "user_id"
  users ||--o{ agent_conversations : "user_id"
  agent_conversations ||--o{ agent_messages : "conversation_id"
  agent_messages ||--o{ agent_message_files : "message_id"
  files ||--o| agent_message_files : "file_id"
  users ||--o{ auth_sessions : "impersonated_by_user_id"
  auth_sessions ||--o{ auth_sessions : "impersonator_session_id"
  users ||--o{ auth_accounts : "user_id"
  users ||--o{ authenticators : "user_id"
  users ||--o{ authenticator_backup_codes : "user_id"
  users ||--o{ enrollment_invites : "user_id"
  users ||--o{ trusted_devices : "user_id"
  users ||--o| email_login_codes : "user_id"
```

### 2. Access (roles, groups, permissions)

```mermaid
erDiagram
  roles {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying name_ar
    character_varying name_en
    character_varying description
    boolean is_system
    character_varying assignment
    character_varying auto_rule
    uuid job_title_id FK
    uuid org_node_id FK
  }
  role_permissions {
    uuid role_id PK,FK
    character_varying permission_key PK
    character_varying scope
    text_array fields
  }
  user_roles {
    uuid user_id PK,FK
    uuid role_id PK,FK
    date expires_at
    uuid granted_by FK
    timestamp_with_time_zone granted_at
  }
  role_groups {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying name_ar
    character_varying name_en
    character_varying description
  }
  role_group_roles {
    uuid group_id PK,FK
    uuid role_id PK,FK
  }
  role_group_permissions {
    uuid group_id PK,FK
    character_varying permission_key PK
    character_varying scope
    text_array fields
  }
  user_groups {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying name_ar
    character_varying name_en
    character_varying description
  }
  user_group_members {
    uuid group_id PK,FK
    uuid user_id PK,FK
  }
  user_group_permissions {
    uuid group_id PK,FK
    character_varying permission_key PK
    character_varying scope
    text_array fields
  }
  user_role_groups {
    uuid user_id PK,FK
    uuid group_id PK,FK
    date expires_at
    uuid granted_by FK
    timestamp_with_time_zone granted_at
  }
  user_permissions {
    uuid user_id PK,FK
    character_varying permission_key PK
    character_varying scope
    text_array fields
    date expires_at
    uuid granted_by FK
    timestamp_with_time_zone granted_at
  }
  page_visibility_rules {
    uuid role_id PK,FK
    character_varying page_key PK
  }
  disabled_modules {
    character_varying module_key PK
    uuid disabled_by FK
    timestamp_with_time_zone disabled_at
  }
  list_settings {
    character_varying list_key PK
    jsonb hidden_columns
    jsonb hidden_filters
    timestamp_with_time_zone updated_at
  }
  roles ||--o{ role_permissions : "role_id"
  job_titles ||--o{ roles : "job_title_id"
  org_nodes ||--o{ roles : "org_node_id"
  users ||--o{ user_roles : "granted_by"
  roles ||--o{ user_roles : "role_id"
  users ||--o{ user_roles : "user_id"
  roles ||--o{ page_visibility_rules : "role_id"
  users ||--o{ disabled_modules : "disabled_by"
  role_groups ||--o{ role_group_roles : "group_id"
  roles ||--o{ role_group_roles : "role_id"
  users ||--o{ user_permissions : "granted_by"
  users ||--o{ user_permissions : "user_id"
  users ||--o{ user_role_groups : "granted_by"
  role_groups ||--o{ user_role_groups : "group_id"
  users ||--o{ user_role_groups : "user_id"
  role_groups ||--o{ role_group_permissions : "group_id"
  user_groups ||--o{ user_group_members : "group_id"
  users ||--o{ user_group_members : "user_id"
  user_groups ||--o{ user_group_permissions : "group_id"
```

### 3. Organization

```mermaid
erDiagram
  companies {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    character_varying code
    boolean is_active
  }
  company_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid company_id FK
  }
  org_levels {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    integer sort_order
    boolean is_assignable
    boolean is_active
    character_varying template_code UK
    boolean is_built_in
    character_varying tone
    integer code_slot
  }
  org_level_parents {
    uuid id PK
    uuid parent_level_id FK
    uuid child_level_id FK
  }
  org_level_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid org_level_id FK
  }
  org_level_templates {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    boolean is_assignable
  }
  org_level_template_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid org_level_template_id FK
  }
  org_nodes {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    uuid company_id FK
    uuid org_level_id FK
    uuid parent_id FK
    uuid manager_id FK
    integer sort_order
    boolean is_active
    date start_date
    character_varying code UK
    character_varying management_mode
    jsonb charter
  }
  org_node_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid org_node_id FK
  }
  org_node_closure {
    uuid ancestor_id PK,FK
    uuid descendant_id PK,FK
    integer depth
  }
  job_titles {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    uuid org_node_id FK
    boolean is_active
    character_varying code UK
    smallint grade
    character_varying track
    uuid reports_to_title_id FK
    jsonb responsibilities
    jsonb qualifications
    jsonb kpis
    integer content_version
  }
  job_title_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid job_title_id FK
  }
  development_stage_rules {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    smallint grade
    character_varying track
    character_varying stage
  }
  org_node_versions {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid node_id FK
    date valid_from
    date valid_to
    character_varying name_ar
    character_varying name_en
    character_varying code
    boolean is_active
    jsonb charter
    text reason
    uuid created_by
    timestamp_with_time_zone applied_at
  }
  org_node_leaders {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid node_id FK
    uuid company_id FK
    uuid employee_id FK
    character_varying kind
    date valid_from
    date valid_to
    text reason
    uuid created_by
  }
  companies ||--o{ company_translations : "company_id"
  org_level_templates ||--o{ org_level_template_translations : "org_level_template_id"
  org_levels ||--o{ org_level_translations : "org_level_id"
  org_levels ||--o{ org_level_parents : "parent_level_id"
  org_levels ||--o{ org_level_parents : "child_level_id"
  companies ||--o{ org_nodes : "company_id"
  employees ||--o{ org_nodes : "manager_id"
  org_levels ||--o{ org_nodes : "org_level_id"
  org_nodes ||--o{ org_nodes : "parent_id"
  org_nodes ||--o{ org_node_translations : "org_node_id"
  org_nodes ||--o{ org_node_closure : "ancestor_id"
  org_nodes ||--o{ org_node_closure : "descendant_id"
  org_nodes ||--o{ job_titles : "org_node_id"
  job_titles ||--o{ job_title_translations : "job_title_id"
  job_titles ||--o{ job_titles : "reports_to_title_id"
  org_nodes ||--o{ org_node_versions : "node_id"
  org_nodes ||--o{ org_node_leaders : "node_id"
  companies ||--o{ org_node_leaders : "company_id"
  employees ||--o{ org_node_leaders : "employee_id"
```

### 4. Lookups

```mermaid
erDiagram
  countries {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying iso_code
    character_varying currency_code
  }
  country_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid country_id FK
    character_varying currency_name
  }
  marital_statuses {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  marital_status_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid marital_status_id FK
  }
  residency_statuses {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  residency_status_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid residency_status_id FK
  }
  id_types {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    boolean requires_country
  }
  id_type_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid id_type_id FK
  }
  id_type_rules {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid id_type_id FK
    uuid country_id FK
    character_varying regex
    integer min_length
    integer max_length
    character_varying checksum
  }
  id_type_rule_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid id_type_rule_id FK
  }
  contract_types {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    boolean requires_end_date
    boolean is_other
  }
  contract_type_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid contract_type_id FK
  }
  gosi_systems {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    jsonb conditions
  }
  gosi_system_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid gosi_system_id FK
  }
  termination_reasons {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    boolean is_other
  }
  termination_reason_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid termination_reason_id FK
  }
  relation_types {
    uuid id PK
    character_varying code
    integer sort_order
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    boolean limited_access
  }
  relation_type_translations {
    uuid id PK
    character_varying lang
    character_varying name
    uuid relation_type_id FK
  }
  relation_types ||--o{ relation_type_translations : "relation_type_id"
  countries ||--o{ country_translations : "country_id"
  marital_statuses ||--o{ marital_status_translations : "marital_status_id"
  residency_statuses ||--o{ residency_status_translations : "residency_status_id"
  id_types ||--o{ id_type_translations : "id_type_id"
  countries ||--o{ id_type_rules : "country_id"
  id_types ||--o{ id_type_rules : "id_type_id"
  id_type_rules ||--o{ id_type_rule_translations : "id_type_rule_id"
  contract_types ||--o{ contract_type_translations : "contract_type_id"
  gosi_systems ||--o{ gosi_system_translations : "gosi_system_id"
  termination_reasons ||--o{ termination_reason_translations : "termination_reason_id"
```

### 5. Employees

```mermaid
erDiagram
  employees {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    uuid user_id FK
    boolean is_system_account
    uuid company_id FK
    uuid relation_type_id FK
    uuid org_node_id FK
    uuid job_title_id FK
    uuid manager_id FK
    character_varying work_location
    uuid work_country_id FK
    smallint work_mode
    character_varying work_email
    character_varying personal_email
    character_varying work_phone
    character_varying personal_phone
    character_varying employee_number
    character_varying full_name
    character_varying full_name_en
    smallint gender
    date birth_date
    uuid nationality_id FK
    uuid marital_status_id FK
    uuid residency_status_id FK
    uuid id_type_id FK
    text id_number_enc
    character_varying id_number_hash
    date id_expiry_date
    date start_date
    date end_date
    uuid contract_type_id FK
    character_varying contract_type_other
    uuid contract_company_id FK
    uuid gosi_company_id FK
    uuid health_insurance_company_id FK
    boolean is_gosi_registered
    date gosi_registration_date
    uuid gosi_system_id FK
    character_varying profession
    boolean is_qiwa_contract
    boolean has_medical_insurance
    uuid termination_reason_id FK
    character_varying termination_reason_other
    text monthly_gross_salary_enc
    uuid salary_currency_country_id FK
    text iban_enc
    text notes
    uuid photo_file_id FK
    uuid created_by
    timestamp_with_time_zone access_ended_at
  }
  employee_assignments {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK
    character_varying field
    uuid org_node_id FK
    uuid job_title_id FK
    uuid manager_employee_id FK
    date valid_from
    date valid_to
    character_varying manager_source
    text reason
    uuid created_by
    timestamp_with_time_zone applied_at
  }
  employee_basic_requests {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK
    jsonb changes
    character_varying status
    character_varying rejection_reason
    uuid decided_by
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone submitted_at
  }
  employees ||--o{ employee_basic_requests : "employee_id"
  companies ||--o{ employees : "company_id"
  companies ||--o{ employees : "contract_company_id"
  contract_types ||--o{ employees : "contract_type_id"
  companies ||--o{ employees : "gosi_company_id"
  gosi_systems ||--o{ employees : "gosi_system_id"
  companies ||--o{ employees : "health_insurance_company_id"
  id_types ||--o{ employees : "id_type_id"
  job_titles ||--o{ employees : "job_title_id"
  employees ||--o{ employees : "manager_id"
  marital_statuses ||--o{ employees : "marital_status_id"
  countries ||--o{ employees : "nationality_id"
  org_nodes ||--o{ employees : "org_node_id"
  relation_types ||--o{ employees : "relation_type_id"
  residency_statuses ||--o{ employees : "residency_status_id"
  countries ||--o{ employees : "salary_currency_country_id"
  termination_reasons ||--o{ employees : "termination_reason_id"
  users ||--o{ employees : "user_id"
  files ||--o{ employees : "photo_file_id"
  employees ||--o{ employee_assignments : "employee_id"
  employees ||--o{ employee_assignments : "manager_employee_id"
  org_nodes ||--o{ employee_assignments : "org_node_id"
  job_titles ||--o{ employee_assignments : "job_title_id"
  countries ||--o{ employees : "work_country_id"
```

### 6. Tickets

```mermaid
erDiagram
  ticket_desks {
    uuid org_node_id PK,FK
    character_varying reception_status
    text description_ar
    text description_en
    boolean accepts_personal
    integer default_due_days
    integer min_lead_days
    integer auto_close_days
    integer reopen_window_days
    integer stale_after_days
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  ticket_types {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid desk_id FK
    character_varying name_ar
    character_varying name_en
    text description_ar
    text description_en
    text instructions_ar
    text instructions_en
    integer due_days
    boolean is_personal
    boolean is_active
    jsonb requester_kinds
    integer sort_order
  }
  ticket_type_fields {
    uuid id PK
    uuid type_id FK
    character_varying label_ar
    character_varying label_en
    character_varying kind
    boolean required
    jsonb options
    integer sort_order
    boolean is_active
  }
  ticket_field_values {
    uuid id PK
    uuid ticket_id FK,UK
    uuid field_id FK,UK
    character_varying label_ar
    character_varying label_en
    character_varying kind
    jsonb value
  }
  ticket_type_handlers {
    uuid type_id PK,FK
    uuid user_id PK,FK
  }
  tickets {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    bigint number
    uuid sender_user_id FK
    uuid desk_id FK
    uuid type_id FK
    character_varying title
    text details
    smallint priority
    date needed_by
    uuid assignee_user_id FK
    boolean is_personal
    character_varying status
    character_varying close_reason
    timestamp_with_time_zone first_response_at
    timestamp_with_time_zone close_requested_at
    timestamp_with_time_zone closed_at
    timestamp_with_time_zone last_activity_at
    integer reopen_count
    timestamp_with_time_zone stale_notified_at
    integer revision
    character_varying urgent_reason
    character_varying requester_kind
    uuid requester_unit_id FK
    uuid requester_project_id FK
  }
  ticket_events {
    uuid id PK
    uuid ticket_id FK
    character_varying type
    uuid actor_user_id FK
    text body
    uuid parent_event_id FK
    uuid reply_to_user_id FK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone edited_at
    timestamp_with_time_zone deleted_at
  }
  ticket_event_mentions {
    uuid event_id PK,FK
    uuid user_id PK,FK
  }
  ticket_attachments {
    uuid event_id PK,FK
    uuid file_id PK,FK
    uuid field_id FK
  }
  problem_report_settings {
    smallint id PK
    boolean enabled
    uuid ticket_type_id FK
    boolean analyze_with_ai
    boolean send_image_to_ai
    integer max_per_hour
    uuid updated_by
    timestamp_with_time_zone updated_at
  }
  ticket_ratings {
    uuid id PK
    uuid ticket_id FK,UK
    uuid rater_user_id FK
    uuid rated_user_id FK
    uuid desk_id FK
    smallint stars
    timestamp_with_time_zone created_at
  }
  ticket_archives {
    uuid ticket_id PK,FK
    uuid user_id PK,FK
    timestamp_with_time_zone archived_at
    timestamp_with_time_zone restored_at
  }
  ticket_settings {
    smallint id PK
    integer archive_after_days
    uuid updated_by
    timestamp_with_time_zone updated_at
  }
  problem_fix_settings {
    smallint id PK
    boolean enabled
    character_varying mode
    integer max_runs_per_day
    integer max_files
    integer max_lines
    uuid updated_by
    timestamp_with_time_zone updated_at
  }
  problem_fix_ticket_types {
    uuid ticket_type_id PK,FK
  }
  problem_fix_runs {
    uuid id PK
    uuid ticket_id FK
    uuid started_by FK
    character_varying mode
    character_varying status
    bigint github_run_id
    integer dev_pr_number
    character_varying dev_pr_url
    integer live_pr_number
    character_varying live_pr_url
    character_varying outcome
    text comment_ar
    character_varying log_entry
    text error
    timestamp_with_time_zone started_at
    timestamp_with_time_zone expires_at
    timestamp_with_time_zone finished_at
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  org_nodes ||--o{ ticket_desks : "org_node_id"
  users ||--o{ ticket_type_handlers : "user_id"
  ticket_types ||--o{ ticket_type_handlers : "type_id"
  ticket_desks ||--o{ ticket_types : "desk_id"
  users ||--o{ tickets : "assignee_user_id"
  ticket_desks ||--o{ tickets : "desk_id"
  users ||--o{ tickets : "sender_user_id"
  ticket_types ||--o{ tickets : "type_id"
  users ||--o{ ticket_events : "actor_user_id"
  tickets ||--o{ ticket_events : "ticket_id"
  ticket_events ||--o{ ticket_events : "parent_event_id"
  users ||--o{ ticket_events : "reply_to_user_id"
  ticket_events ||--o{ ticket_event_mentions : "event_id"
  users ||--o{ ticket_event_mentions : "user_id"
  ticket_events ||--o{ ticket_attachments : "event_id"
  files ||--o{ ticket_attachments : "file_id"
  ticket_types ||--o{ ticket_type_fields : "type_id"
  tickets ||--o{ ticket_field_values : "ticket_id"
  ticket_type_fields ||--o{ ticket_field_values : "field_id"
  ticket_type_fields ||--o{ ticket_attachments : "field_id"
  org_nodes ||--o{ tickets : "requester_unit_id"
  projects ||--o{ tickets : "requester_project_id"
  ticket_types ||--o{ problem_report_settings : "ticket_type_id"
  ticket_types ||--o| problem_fix_ticket_types : "ticket_type_id"
  tickets ||--o| ticket_ratings : "ticket_id"
  users ||--o{ ticket_ratings : "rater_user_id"
  users ||--o{ ticket_ratings : "rated_user_id"
  org_nodes ||--o{ ticket_ratings : "desk_id"
  tickets ||--o{ ticket_archives : "ticket_id"
  users ||--o{ ticket_archives : "user_id"
  tickets ||--o{ problem_fix_runs : "ticket_id"
  users ||--o{ problem_fix_runs : "started_by"
```

### 7. Tasks

```mermaid
erDiagram
  tasks {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    timestamp_with_time_zone deleted_at
    bigint number
    uuid company_id FK
    character_varying title
    text description
    uuid assignee_user_id FK
    uuid creator_user_id FK
    uuid reviewer_user_id FK
    uuid approver_user_id FK
    character_varying status
    character_varying priority
    date due_date
    integer estimate_minutes
    uuid tag_id FK
    boolean urgent_manual
    boolean needs_review
    boolean is_personal
    character_varying recurrence
    date recurrence_end
    uuid recurrence_parent_id FK
    character_varying source
    uuid project_id FK
    character_varying project_item_kind
    uuid project_item_id
    uuid ticket_id FK
    timestamp_with_time_zone completed_at
    date completed_on
    timestamp_with_time_zone last_activity_at
    timestamp_with_time_zone archived_at
    timestamp_with_time_zone reminded_at
    timestamp_with_time_zone overdue_notified_at
    timestamp_with_time_zone estimate_notified_at
    integer revision
  }
  task_events {
    uuid id PK
    uuid task_id FK
    character_varying type
    uuid actor_user_id FK
    character_varying from_status
    character_varying to_status
    text note
    timestamp_with_time_zone created_at
  }
  task_followers {
    uuid task_id PK,FK
    uuid user_id PK,FK
    timestamp_with_time_zone created_at
  }
  task_notice_preferences {
    uuid user_id PK,FK
    character_varying channel
    boolean digest_enabled
    smallint digest_hour
    boolean reminders_enabled
    date digest_last_sent_on
    timestamp_with_time_zone updated_at
  }
  task_objections {
    uuid id PK
    uuid task_id FK
    uuid raised_by_user_id FK
    character_varying reason_code
    text note
    timestamp_with_time_zone expires_at
    character_varying status
    uuid answered_by_user_id
    timestamp_with_time_zone created_at
  }
  task_policies {
    uuid company_id PK,FK
    integer objection_working_days
    integer stale_days
    integer backdate_days
    integer urgent_days
    integer reminder_days_before
    integer digest_weekday
    integer standalone_retention_days
    timestamp_with_time_zone updated_at
    integer comment_max_files
    integer comment_edit_minutes
    integer comment_lock_days
  }
  task_tags {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid org_node_id FK
    character_varying name_ar
    character_varying name_en
    boolean is_active
  }
  task_time_entries {
    uuid id PK
    uuid task_id FK
    uuid user_id FK
    integer minutes
    date worked_on
    timestamp_with_time_zone created_at
  }
  org_nodes ||--o{ task_tags : "org_node_id"
  companies ||--o{ task_policies : "company_id"
  users ||--o{ tasks : "approver_user_id"
  users ||--o{ tasks : "assignee_user_id"
  companies ||--o{ tasks : "company_id"
  users ||--o{ tasks : "creator_user_id"
  tasks ||--o{ tasks : "recurrence_parent_id"
  users ||--o{ tasks : "reviewer_user_id"
  task_tags ||--o{ tasks : "tag_id"
  tickets ||--o{ tasks : "ticket_id"
  projects ||--o{ tasks : "project_id"
  users ||--o{ task_events : "actor_user_id"
  tasks ||--o{ task_events : "task_id"
  tasks ||--o{ task_followers : "task_id"
  users ||--o{ task_followers : "user_id"
  users ||--o| task_notice_preferences : "user_id"
  users ||--o{ task_objections : "raised_by_user_id"
  tasks ||--o{ task_objections : "task_id"
  tasks ||--o{ task_time_entries : "task_id"
  users ||--o{ task_time_entries : "user_id"
```

### 8. Task conversations

```mermaid
erDiagram
  task_comments {
    uuid id PK
    uuid task_id FK
    uuid author_user_id FK
    uuid parent_id FK
    uuid reply_to_user_id
    text body
    timestamp_with_time_zone edited_at
    timestamp_with_time_zone deleted_at
    uuid deleted_by_user_id
    timestamp_with_time_zone created_at
  }
  task_comment_files {
    uuid comment_id PK,FK
    uuid file_id PK,FK
  }
  task_files {
    uuid task_id PK,FK
    uuid file_id PK,FK
    character_varying kind
    uuid added_by_user_id FK
    timestamp_with_time_zone created_at
  }
  task_comment_mentions {
    uuid comment_id PK,FK
    uuid user_id PK,FK
  }
  task_comment_rules {
    uuid company_id PK,FK
    character_varying relation PK
    character_varying action PK
    boolean allowed
  }
  conversation_reactions {
    character_varying target_type PK
    uuid target_id PK
    uuid user_id PK,FK
    character_varying reaction
    timestamp_with_time_zone created_at
  }
  users ||--o{ conversation_reactions : "user_id"
  users ||--o{ task_comments : "author_user_id"
  task_comments ||--o{ task_comments : "parent_id"
  tasks ||--o{ task_comments : "task_id"
  tasks ||--o{ task_files : "task_id"
  files ||--o{ task_files : "file_id"
  users ||--o{ task_files : "added_by_user_id"
  task_comments ||--o{ task_comment_files : "comment_id"
  files ||--o{ task_comment_files : "file_id"
  task_comments ||--o{ task_comment_mentions : "comment_id"
  users ||--o{ task_comment_mentions : "user_id"
  companies ||--o{ task_comment_rules : "company_id"
```

### 9. Platform services

```mermaid
erDiagram
  audit_logs {
    uuid id PK
    uuid actor_id
    character_varying action
    character_varying entity_type
    character_varying entity_id
    jsonb changes
    character_varying ip
    timestamp_with_time_zone created_at
    bigint seq
    character_varying prev_hash
    character_varying hash
  }
  files {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid owner_id FK "nullable: a file written by an owner-party person has no platform owner"
    character_varying storage_key UK
    character_varying original_name
    character_varying content_type
    integer size
  }
  outbox_messages {
    uuid id PK
    character_varying topic
    jsonb payload
    timestamp_with_time_zone created_at
    timestamp_with_time_zone published_at
    integer attempts
    text last_error
  }
  processed_messages {
    character_varying consumer PK
    character_varying message_id PK
    timestamp_with_time_zone processed_at
  }
  scheduled_jobs {
    uuid id PK
    character_varying topic
    jsonb payload
    timestamp_with_time_zone run_at
    character_varying status
    character_varying dedupe_key
    integer attempts
    text last_error
    timestamp_with_time_zone created_at
  }
  notifications {
    uuid id PK
    uuid user_id FK
    character_varying title_ar
    character_varying title_en
    text body_ar
    text body_en
    character_varying link
    timestamp_with_time_zone read_at
    timestamp_with_time_zone created_at
  }
  email_logs {
    uuid id PK
    character_varying to_email
    character_varying subject
    character_varying purpose
    character_varying status
    text error
    character_varying message_id
    text provider_response
    timestamp_with_time_zone created_at
    timestamp_with_time_zone sent_at
  }
  integration_providers {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying kind
    character_varying provider_key
    jsonb config
    character_varying verified_hash
    timestamp_with_time_zone verified_at
    boolean is_active
    uuid updated_by
  }
  message_templates {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying kind
    character_varying key
    jsonb content
    jsonb pending
    uuid pending_by
    timestamp_with_time_zone pending_at
    uuid updated_by
  }
  template_settings {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying kind
    boolean require_approval
    uuid updated_by
  }
  workflow_instances {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying definition_key
    integer definition_version
    character_varying entity_type
    uuid entity_id
    character_varying state
    boolean is_done
    jsonb snapshot
    uuid started_by
    integer revision
  }
  workflow_transitions {
    uuid id PK
    uuid instance_id FK
    character_varying event
    character_varying from_state
    character_varying to_state
    uuid actor_id
    character_varying comment
    timestamp_with_time_zone created_at
  }
  tour_step_settings {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying step_key
    boolean enabled
    integer sort_order
    character_varying title_ar
    character_varying title_en
    character_varying body_ar
    character_varying body_en
    uuid updated_by
  }
  user_tour_progress {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid user_id
    character_varying tour
    character_varying status
    ARRAY seen_steps
  }
  migrations {
    integer id PK
    bigint timestamp
    character_varying name
  }
  users ||--o{ files : "owner_id"
  users ||--o{ notifications : "user_id"
  workflow_instances ||--o{ workflow_transitions : "instance_id"
```

### 10. Career path (content of each job title)

```mermaid
erDiagram
  career_title_content {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid title_id FK,UK
    integer version
    character_varying status
    jsonb content
    uuid updated_by
  }
  career_title_content_versions {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid title_id FK,UK
    integer version UK
    jsonb content
    uuid saved_by
  }
  career_acknowledgements {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK,UK
    uuid title_id FK,UK
    integer content_version UK
    timestamp_with_time_zone acknowledged_at
  }
  career_ack_reopenings {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid title_id FK
    character_varying reason
    uuid reopened_by
  }
  career_learning_records {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK,UK
    uuid title_id FK
    uuid unit_id UK
    character_varying status
    character_varying proof_kind
    uuid file_id FK
    character_varying note
    character_varying link
    integer minutes
    timestamp_with_time_zone submitted_at
    uuid decided_by
    timestamp_with_time_zone decided_at
    character_varying rejection_reason
    integer rejection_count
  }
  career_required_progress {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK,UK
    uuid title_id FK,UK
    integer item_index UK
    timestamp_with_time_zone done_at
  }
  career_development_requests {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK
    character_varying course_name
    integer cost
    character_varying plan
    character_varying status
    character_varying level
    uuid approver_user_id
    uuid agreement_file_id FK
    integer budget_cap
    character_varying rejection_reason
    uuid decided_by
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone submitted_at
  }
  career_employee_competency_levels {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid employee_id FK,UK
    character_varying competency UK
    character_varying level
    timestamp_with_time_zone reached_at
    uuid recorded_by
  }
  performance_templates {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    integer stage_no UK
    character_varying name
    jsonb template
    integer source_version
    uuid updated_by
  }
  performance_settings {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying key UK
    jsonb value
    uuid updated_by
  }
  performance_cycles {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    integer fiscal_year UK
    character_varying status
    boolean is_open UK
    uuid opened_by
    timestamp_with_time_zone opened_at
    uuid closed_by
    timestamp_with_time_zone closed_at
    jsonb dates
    jsonb template_snapshot
  }
  performance_catalog_items {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid cycle_id FK
    character_varying kind
    character_varying title
    integer points
  }
  performance_reminders {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    character_varying kind
    boolean is_on
    jsonb days
    character_varying title_ar
    character_varying title_en
    character_varying body_ar
    character_varying body_en
    uuid updated_by
  }
  performance_evaluations {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid cycle_id FK,UK
    uuid employee_id FK,UK
    integer stage_no
    uuid manager_user_id
  }
  performance_self_evaluations {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid evaluation_id FK,UK
    jsonb content
    timestamp_with_time_zone sent_at
  }
  performance_manager_reviews {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid evaluation_id FK,UK
    character_varying level UK
    uuid reviewer_user_id
    jsonb content
    timestamp_with_time_zone sent_at
  }
  performance_cycles ||--o{ performance_evaluations : "cycle_id"
  employees ||--o{ performance_evaluations : "employee_id"
  performance_evaluations ||--o| performance_self_evaluations : "evaluation_id"
  performance_evaluations ||--o{ performance_manager_reviews : "evaluation_id"
  performance_calibrations {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid evaluation_id FK,UK
    numeric adjustment
    text reason
    uuid adjusted_by
  }
  performance_results {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid evaluation_id FK,UK
    numeric final_score
    character_varying level_name
    jsonb breakdown
    uuid approved_by
    timestamp_with_time_zone approved_at
    timestamp_with_time_zone notified_at
    date objection_until
  }
  performance_objections {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid evaluation_id FK,UK
    character_varying item_kind
    character_varying item_ref
    text reason
    character_varying status
    uuid decided_by
    text decision_reason
    timestamp_with_time_zone decided_at
  }
  performance_milestones {
    uuid id PK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    uuid evaluation_id FK,UK
    character_varying milestone_key UK
    text where_we_are
    text obstacle
    text agreed_action
    text note
    uuid recorded_by
    timestamp_with_time_zone acknowledged_at
  }
  performance_evaluations ||--o| performance_calibrations : "evaluation_id"
  performance_evaluations ||--o| performance_results : "evaluation_id"
  performance_evaluations ||--o| performance_objections : "evaluation_id"
  performance_evaluations ||--o{ performance_milestones : "evaluation_id"
  performance_cycles ||--o{ performance_catalog_items : "cycle_id"
  employees ||--o{ career_development_requests : "employee_id"
  files |o--o{ career_development_requests : "agreement_file_id"
  employees ||--o{ career_employee_competency_levels : "employee_id"
  employees ||--o{ career_learning_records : "employee_id"
  job_titles ||--o{ career_learning_records : "title_id"
  files ||--o{ career_learning_records : "file_id"
  employees ||--o{ career_required_progress : "employee_id"
  job_titles ||--o{ career_required_progress : "title_id"
  job_titles ||--o| career_title_content : "title_id"
  job_titles ||--o{ career_title_content_versions : "title_id"
  job_titles ||--o{ career_acknowledgements : "title_id"
  job_titles ||--o{ career_ack_reopenings : "title_id"
  employees ||--o{ career_acknowledgements : "employee_id"
```

### 11. Notices (circulars and policies)

```mermaid
erDiagram
  notice_channels {
    uuid id PK
    character_varying code UK
    character_varying name_ar
    character_varying name_en UK
    uuid org_node_id FK
    uuid writer_role_id FK
    boolean is_active
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  notice_channel_writers {
    uuid id PK
    uuid channel_id FK
    uuid user_id FK
    timestamp_with_time_zone added_at
  }
  notices {
    uuid id PK
    uuid channel_id FK
    character_varying kind
    character_varying status
    uuid author_id FK
    uuid author_unit_id FK
    uuid approver_user_id FK
    timestamp_with_time_zone submitted_at
    timestamp_with_time_zone approved_at
    text reject_reason
    date publish_on
    timestamp_with_time_zone published_at
    boolean is_pinned UK
    timestamp_with_time_zone pinned_at
    timestamp_with_time_zone archived_at
    integer revision
    integer current_version
    integer batches_done
    timestamp_with_time_zone delivery_completed_at
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  notice_versions {
    uuid id PK
    uuid notice_id FK
    integer version UK
    character_varying title_ar
    character_varying title_en
    text body
    boolean is_draft
    timestamp_with_time_zone created_at
  }
  notice_audiences {
    uuid id PK
    uuid notice_id FK
    integer version
    character_varying type
    uuid ref_id
    boolean include_below
  }
  notice_recipients {
    uuid id PK
    uuid notice_id FK
    uuid user_id FK
    timestamp_with_time_zone delivered_at
    timestamp_with_time_zone read_at
    timestamp_with_time_zone acknowledged_at
    integer acknowledged_version
    boolean joined_after_publish
    integer notified_version
  }
  notice_attachments {
    uuid id PK
    uuid notice_id FK
    integer version
    uuid file_id FK
    integer position
  }
  notice_settings {
    smallint id PK
    integer batch_size
    integer batch_interval_minutes
    uuid updated_by FK
    timestamp_with_time_zone updated_at
  }
  roles ||--o{ notice_channels : "writer_role_id"
  org_nodes ||--o{ notice_channels : "org_node_id"
  notice_channels ||--o{ notice_channel_writers : "channel_id"
  users ||--o{ notice_channel_writers : "user_id"
  notice_channels ||--o{ notices : "channel_id"
  users ||--o{ notices : "author_id"
  org_nodes ||--o{ notices : "author_unit_id"
  users ||--o{ notices : "approver_user_id"
  notices ||--o{ notice_versions : "notice_id"
  notices ||--o{ notice_audiences : "notice_id"
  notices ||--o{ notice_recipients : "notice_id"
  users ||--o{ notice_recipients : "user_id"
  notices ||--o{ notice_attachments : "notice_id"
  files ||--o{ notice_attachments : "file_id"
  users ||--o{ notice_settings : "updated_by"
```

### 12. Project management (phase 1)

```mermaid
erDiagram
  clients {
    uuid id PK
    varchar name UK "unique among the live rows"
    varchar email
    varchar phone
    timestamptz deleted_at
  }
  project_document_types {
    uuid id PK
    smallint main_section "0..10, fixed sections"
    int seq "number inside the section, never reused"
    varchar name UK "unique per main section among live rows"
    varchar description
    boolean required
    timestamptz deleted_at
  }
  project_stage_templates {
    uuid id PK
    smallint stage UK "0..4, the five stages; unique with name among live rows"
    varchar name UK
    varchar link_kind "none, document or condition"
    varchar link_ref "document code (no FK) or condition key"
    int seq "order inside the stage"
    timestamptz deleted_at
  }
  portfolios {
    uuid id PK
    uuid org_node_id FK,UK "the unit designated as a portfolio; unique among live rows"
    timestamptz deleted_at
  }
  portfolio_extra_managers {
    uuid id PK
    uuid portfolio_id FK,UK
    uuid user_id FK,UK "one row per person per portfolio"
    varchar role "manager or operations"
  }
  projects {
    uuid id PK
    varchar name
    varchar zoho_code UK "unique among live rows when set"
    uuid manager_user_id FK
    uuid portfolio_id FK
    uuid client_id FK
    date start_date
    date end_date
    smallint stage "0..4"
    smallint plan_last_level "3 or 2"
    varchar plan_date_mode "manual or auto"
    varchar plan_baseline_state "none, proposed, submitted, approved, open"
    date plan_baseline_at "day the baseline was approved"
    varchar plan_baseline_reason "why it was opened again"
    date plan_data_date
    smallint_array plan_work_days "weekdays worked, 0 = Sunday"
    jsonb plan_holidays "day + name"
    jsonb plan_tone_names "names given to the row colours"
    text about "free text: summary and goals, max 4000 (FR-284)"
    timestamptz deleted_at
  }
  project_contracts {
    uuid id PK
    uuid project_id FK,UK "one contract per project"
    varchar contract_no
    date signed_on
    numeric value "before tax, locked once it exists"
    numeric vat_percent "default 15"
    varchar party
    varchar our_role "solo, lead_partner or partner"
  }
  projects ||--o| project_contracts : "has"
  project_members {
    uuid id PK
    uuid project_id FK "UK with user_id"
    uuid user_id FK
    uuid role_id FK "project_roles"
    date starts_on
  }
  project_activity {
    uuid id PK
    uuid project_id FK
    uuid actor_user_id FK "set null"
    varchar action "a code the screens translate"
    jsonb params
    timestamptz created_at
  }
  project_stage_checks {
    uuid project_id PK,FK
    uuid item_id PK "a stage list item or an extra"
    uuid checked_by
    timestamptz checked_at
  }
  project_stage_skips {
    uuid project_id PK,FK
    uuid item_id PK
    varchar reason
    uuid skipped_by
    timestamptz skipped_at
  }
  project_stage_extra_items {
    uuid id PK
    uuid project_id FK
    smallint stage
    varchar name
    varchar link_kind "none, document or condition"
    varchar link_ref
  }
  project_stakeholders {
    uuid id PK
    uuid project_id FK "UK with email while live"
    varchar name
    varchar email
    varchar phone
    timestamptz deleted_at
  }
  project_stakeholder_access {
    uuid stakeholder_id PK,FK
    varchar status "on or off"
    varchar password_hash "scrypt, never logged"
    timestamptz last_login_at
    int failed_count "wrong passwords since the last good one"
    timestamptz locked_until "no sign-in before this"
  }
  project_file_entries {
    uuid id PK
    uuid project_id FK
    varchar doc_code "a document type code"
    varchar kind "file or link"
    uuid file_id FK "files"
    varchar url
    varchar name
    timestamptz deleted_at
  }
  project_invoice_settings {
    uuid project_id PK,FK
    jsonb stage_order "the five stages, each once"
    date effective_from
    int issue_days
    int cert_alert_days
  }
  project_document_required {
    uuid project_id PK,FK
    varchar doc_code PK
    boolean required "for this project only"
  }
  project_plan_items {
    uuid id PK
    uuid project_id FK
    uuid parent_id FK "self"
    int seq "order in the plan"
    smallint level "0 stage, 1 deliverable, 2 general, 3 detailed"
    varchar name
    date planned_start "leaf only"
    date planned_end "leaf only"
    smallint progress
    uuid assignee_user_id FK
    boolean milestone
    date actual_start
    date actual_end
    date no_earlier_than
    date binding_date
    varchar note "free note, 300"
    varchar tone "row colour c1…ctl"
    date baseline_start
    date baseline_end
  }
  project_plan_dependencies {
    uuid id PK
    uuid project_id FK
    uuid item_id FK "the dependent item"
    uuid predecessor_id FK
    varchar type "FS SS FF SF"
    smallint lag "days, negative = lead"
  }
  project_plan_drafts {
    uuid project_id PK,FK
    jsonb items
    uuid saved_by FK
    timestamptz saved_at
  }
  projects ||--o{ project_plan_items : "plan"
  project_plan_items ||--o{ project_plan_items : "children"
  project_plan_items ||--o{ project_plan_dependencies : "depends on"
  project_budget_lines {
    uuid id PK
    uuid project_id FK
    uuid deliverable_id FK
    uuid expense_item_id FK
    varchar description
    numeric planned
    date expected_on
    varchar beneficiary
    varchar stage
    numeric spent
    uuid created_by
  }
  projects ||--o{ project_budget_lines : "budget"
  project_plan_items ||--o{ project_budget_lines : "deliverable"
  expense_categories ||--o{ project_budget_lines : "catalog item"
  project_records {
    uuid id PK
    uuid project_id FK
    varchar type "risk | dec | stake | meet | lesson | corr"
    varchar title
    uuid owner_user_id FK
    date recorded_on
    varchar status "risk: open | closed; decision: open | decided"
    int severity "risk: probability x impact"
    boolean shared_with_owner
    jsonb data "the fields of the kind"
    uuid created_by
  }
  projects ||--o{ project_records : "records"
  project_reports {
    uuid id PK
    uuid project_id FK
    int number "UK with project_id"
    date period_from
    date period_to
    varchar declared_status "on_track | at_risk | off_track"
    text summary
    varchar state "draft | issued"
    boolean shared_with_owner
    jsonb sections "optional sections on, comments, extra views"
    jsonb snapshot "figures frozen at issue"
    timestamptz issued_at
    uuid issued_by
    uuid corrects_report_id "the issued report this corrects"
    uuid created_by
  }
  projects ||--o{ project_reports : "status reports"
  project_report_settings {
    uuid id PK
    uuid project_id FK "UK"
    varchar frequency "weekly | biweekly | monthly"
    varchar owner_detail "summary | detailed"
    jsonb owner_sections
    jsonb thresholds "computed status limits"
  }
  projects ||--o| project_report_settings : "report settings"
  project_saved_reports {
    uuid id PK
    uuid project_id FK
    varchar name "UK with project_id, case and space insensitive"
    jsonb definition "source, columns, filters, groupBy, sort"
    boolean shared "visible to the whole team, else private"
    uuid created_by FK
  }
  projects ||--o{ project_saved_reports : "custom reports"
  users ||--o{ project_saved_reports : "created by"
  project_threads {
    uuid id PK
    uuid project_id FK
    uuid record_id FK "null = the project's own conversation; UK with project_id"
  }
  project_thread_messages {
    uuid id PK
    uuid thread_id FK
    uuid parent_id FK "the message it answers"
    uuid author_user_id FK "null for an owner-party reply"
    varchar side "team or owner"
    uuid author_stakeholder_id "the owner-party person who replied"
    varchar author_name "name of that person"
    text body "mentions as {{mention:id}}"
    boolean shared_with_owner "visible to the client, off by default"
    boolean edited
    boolean deleted
  }
  project_thread_message_files {
    uuid id PK
    uuid message_id FK
    uuid file_id FK
    varchar name
  }
  project_thread_mentions {
    uuid message_id PK
    uuid user_id PK
  }
  project_thread_reads {
    uuid thread_id PK
    uuid user_id PK
    timestamptz read_at
  }
  projects ||--o{ project_threads : "conversations"
  project_records ||--o| project_threads : "one per record"
  project_threads ||--o{ project_thread_messages : "messages"
  project_thread_messages ||--o{ project_thread_messages : "replies"
  project_thread_messages ||--o{ project_thread_message_files : "attachments"
  project_thread_messages ||--o{ project_thread_mentions : "mentions"
  project_threads ||--o{ project_thread_reads : "read marks"
  project_targets {
    uuid id PK
    uuid project_id FK
    varchar name
    varchar kind "main | support"
    varchar indicator
    varchar unit
    int target_value
    varchar source "works | manual"
    uuid owner_user_id FK
    date period_from
    date period_to
    text note
    boolean shared_with_owner "shown in the owner portal"
    uuid created_by
  }
  project_target_works {
    uuid id PK
    uuid target_id FK
    varchar name
    varchar kind
    uuid owner_user_id FK
    date due_on
    varchar status "not_started | in_progress | stalled | done"
    varchar contribution "direct | indirect"
    int planned
    int achieved
    text notes
  }
  project_target_work_updates {
    uuid id PK
    uuid work_id FK
    uuid updated_by FK
    int from_value
    int to_value
    varchar note
  }
  project_target_measurements {
    uuid id PK
    uuid target_id FK
    date measured_on
    int value
    varchar note
    uuid recorded_by FK
  }
  projects ||--o{ project_targets : "targets"
  project_targets ||--o{ project_target_works : "works"
  project_target_works ||--o{ project_target_work_updates : "quantity log"
  project_targets ||--o{ project_target_measurements : "manual measurements"
  project_change_requests {
    uuid id PK
    uuid project_id FK
    int seq "number in the project, never reused (UK with project_id)"
    varchar title
    date requested_on
    numeric value_impact "before tax, plus or minus"
    int duration_impact "days"
    text assessment
    text description
    varchar status "draft | sent | approved | rejected | cancelled"
    uuid created_by
    uuid decided_by
    timestamptz decided_at
    uuid addendum_file_id FK "the signed addendum, once attached"
  }
  project_change_items {
    uuid id PK
    uuid change_id FK
    int position
    varchar title "what the request asks to change"
    jsonb values "one entry per value: kind, record, new value, executedAt / By, appliedValue"
  }
  project_value_changes {
    uuid id PK
    uuid project_id FK
    varchar kind "contract_value | contract_end | payment_percent | target_value"
    uuid record_id "the payment or the target"
    varchar record_name
    varchar before
    varchar after
    varchar reason "change_item | correction"
    uuid item_id FK "the item of an approved request, when reason is change_item"
    text note
    uuid file_id "optional file of a correction"
    uuid changed_by
  }
  project_change_requests ||--o{ project_change_items : "items"
  projects ||--o{ project_value_changes : "log of changed agreed values"
  project_change_emails {
    uuid id PK
    uuid change_id FK
    jsonb to_emails "addresses it was sent to"
    jsonb failed_emails "addresses still to retry"
    varchar subject
    text body
    boolean attach_pdf
    varchar status "sent | failed"
    text error
    uuid sent_by
  }
  project_change_requests ||--o{ project_change_emails : "emailed to the client"
  project_owner_links {
    uuid id PK
    uuid project_id FK, UK "one link per project"
    varchar token_hash UK "sha256 of the secret token"
    text token_cipher "token encrypted (FieldCipher)"
    varchar status "active | disabled"
    timestamptz expires_at
    timestamptz issued_at
    boolean allow_requests
    boolean notify_email
    uuid created_by
    uuid disabled_by
    timestamptz disabled_at
  }
  project_owner_shares {
    uuid project_id PK, FK
    varchar section PK "plan | files | payments | costs ..."
    uuid shared_by
    timestamptz shared_at
  }
  project_portal_sessions {
    varchar id PK "sha256 of the cookie secret"
    uuid project_id FK
    uuid stakeholder_id FK
    timestamptz created_at
    timestamptz last_seen_at "idle limit 30 minutes"
    timestamptz expires_at "12 hours from sign-in"
    varchar ip
    varchar user_agent
  }
  project_portal_actions {
    uuid id PK
    uuid project_id FK
    uuid stakeholder_id FK
    varchar name "snapshot"
    varchar email "snapshot"
    varchar action "request_created | request_step | request_rejected | change_accepted | change_rejected | change_commented | request_message"
    varchar target_kind "request | change"
    uuid target_id
    jsonb payload "title and reason, never a file or a password"
    varchar ip
    varchar user_agent
    timestamptz created_at
  }
  project_portal_reads {
    uuid stakeholder_id PK "no FK"
    uuid request_id PK "no FK"
    timestamptz read_at "when the person last opened the request"
  }
  project_owner_invitations {
    uuid id PK
    uuid project_id FK
    varchar subject
    text body "the message as written, never a password"
    boolean separate_password
    jsonb recipients "stakeholder, name, e-mail, sent"
    varchar status "sent | partial | failed"
    uuid sent_by
    timestamptz created_at
  }
  projects ||--o| project_owner_links : "owner link"
  projects ||--o{ project_portal_actions : "what the owner party did"
  project_stakeholders ||--o{ project_portal_actions : "done by"
  projects ||--o{ project_owner_invitations : "invitation e-mails"
  project_stakeholders ||--o{ project_portal_sessions : "signed in as"
  projects ||--o{ project_portal_sessions : "owner link sessions"
  projects ||--o{ project_owner_shares : "sections shared with the owner party"
  project_change_request_deliverables {
    uuid change_request_id PK, FK
    uuid deliverable_id PK, FK
  }
  projects ||--o{ project_change_requests : "change requests"
  project_change_requests ||--o{ project_change_request_deliverables : "touches"
  project_plan_items ||--o{ project_change_request_deliverables : "deliverable"
  project_payments {
    uuid id PK
    uuid project_id FK
    int position "order in the list"
    varchar name
    numeric percent "share of the contract value, worked out from amount"
    numeric amount "FR-287: the amount before tax that is written (null only before a contract exists)"
    date due_on
  }
  project_payment_deliverables {
    uuid payment_id PK, FK
    uuid deliverable_id PK, FK
  }
  project_payment_steps {
    uuid payment_id PK, FK
    varchar step_key PK "d1…d5, i1…i4, c1, t1, t2 or deliv"
    uuid done_by "who did it"
    timestamptz done_at
    uuid file_id "file of an attaching step"
    varchar file_name
    bool manual "moved by hand"
    bool skipped "the optional step skipped"
  }
  project_payment_draft_revisions {
    uuid id PK
    uuid payment_id FK
    text reason
    uuid requested_by
  }
  project_payments ||--o{ project_payment_steps : "path steps done"
  project_payments ||--o{ project_payment_draft_revisions : "draft changes asked"
  projects ||--o{ project_payments : "payments"
  project_payments ||--o{ project_payment_deliverables : "tied to"
  project_plan_items ||--o{ project_payment_deliverables : "deliverable"
  project_requests {
    uuid id PK
    uuid project_id FK
    int seq "number in the project, never reused (UK with project_id)"
    varchar type "approval | info"
    varchar origin "team | owner"
    varchar priority "high medium low none"
    varchar title
    text description
    timestamptz due_at
    varchar due_reason
    smallint step "index in the flow of origin and type"
    boolean cancelled
    boolean shared_with_owner
    boolean rejected_by_owner
    uuid assignee_user_id FK
    uuid created_by FK
    timestamptz reminded_at "due-tomorrow notice sent"
    timestamptz due_day_notified_at "due-today notice sent"
    timestamptz overdue_notified_at "overdue notice sent"
    timestamptz deleted_at
  }
  project_request_actions {
    uuid id PK
    uuid request_id FK
    uuid actor_user_id FK
    varchar action "created advanced responded rejected due_changed edited cancelled shared unshared assigned attached"
    jsonb params
    varchar side "team | owner"
    timestamptz created_at
  }
  project_request_files {
    uuid id PK
    uuid request_id FK
    uuid file_id FK "core files"
    varchar name
    uuid added_by FK
  }
  projects ||--o{ project_requests : "requests"
  project_requests ||--o{ project_request_actions : "action log"
  project_requests ||--o{ project_request_files : "attachments"
  project_request_messages {
    uuid id PK
    uuid request_id FK
    uuid parent_id FK "self, the message it answers"
    uuid author_user_id FK
    uuid author_stakeholder_id "owner-party writer (no FK: the person may be removed)"
    varchar author_name "owner-party writer's name when written"
    varchar side "team | owner"
    text body
    boolean edited
    boolean deleted "text and files removed, row kept"
  }
  project_request_message_files {
    uuid id PK
    uuid message_id FK
    uuid file_id FK "core files"
    varchar name
  }
  project_request_message_likes {
    uuid message_id PK,FK
    uuid user_id PK,FK
  }
  project_requests ||--o{ project_request_messages : "conversation"
  project_request_messages ||--o{ project_request_messages : "replies"
  project_request_messages ||--o{ project_request_message_files : "attachments"
  project_request_messages ||--o{ project_request_message_likes : "likes"
  projects ||--o| project_plan_drafts : "one draft"
  projects ||--o| project_invoice_settings : "billing path"
  projects ||--o{ project_document_required : "required override"
  projects ||--o{ project_members : "team"
  project_roles ||--o{ project_members : "role"
  users ||--o{ project_members : "is on"
  projects ||--o{ project_activity : "log"
  projects ||--o{ project_stage_checks : "ticks"
  projects ||--o{ project_stage_skips : "skips"
  projects ||--o{ project_stage_extra_items : "extras"
  projects ||--o{ project_stakeholders : "owner people"
  project_stakeholders ||--o| project_stakeholder_access : "link access"
  projects ||--o{ project_file_entries : "files"
  portfolios ||--o{ projects : "gathers"
  clients ||--o{ projects : "owns"
  users ||--o{ projects : "manages"
  org_nodes ||--o| portfolios : "designated as"
  portfolios ||--o{ portfolio_extra_managers : "extra managers"
  users ||--o{ portfolio_extra_managers : "manages"
  project_roles {
    uuid id PK
    varchar name UK "unique among the live rows"
    boolean is_system "the eight seeded roles: renamed, never deleted"
    timestamptz deleted_at
  }
  project_role_keys {
    uuid role_id PK,FK
    varchar permission_key PK "team key of the role (phase 2)"
  }
  project_roles ||--o{ project_role_keys : "has"
  expense_categories {
    uuid id PK
    uuid parent_id FK "self: stamp -> group -> item"
    smallint level "1 stamp, 2 group, 3 item; never changes"
    varchar name UK "unique per parent among live rows"
    int seq "position among the siblings, never reused"
    varchar code UK "1, 1.3, 1.3.2"
    timestamptz deleted_at
  }
  expense_categories ||--o{ expense_categories : "parent_id"
```

## Part 2 — What each table does

### 1. Identity and sign-in

| Table | What it does |
|---|---|
| `users` | One row per person who can sign in: name, e-mail, language, theme, active flag, and when they first completed the code step (`first_verified_at`: until then the sign-in shows the «first time» screen). The root of almost every relation. |
| `auth_accounts` | Better Auth link between a user and a sign-in provider (Microsoft Entra or work e-mail). |
| `auth_sessions` | Active login sessions: token, expiry, when the authenticator code was verified, platform-admin-mode timestamps, and (for «sign in as») the administrator working as the user, the administrator's own session to go back to, and the last activity. |
| `auth_verifications` | Short-lived Better Auth tokens (e-mail verification, sign-in links). |
| `authenticators` | The user's authenticator-app secret (encrypted), replay guard (`last_used_step`), failed-attempt counter and lock time. |
| `authenticator_backup_codes` | One-time backup codes for a user who lost the authenticator app. |
| `enrollment_invites` | E-mailed QR link that lets a new user enroll the authenticator app the first time. |
| `email_login_codes` | The one e-mailed sign-in code a person may hold (HMAC only; 10 minutes, 5 tries, deleted when used). |
| `trusted_devices` | Devices a person chose to «remember», so the code is skipped there until expiry. |
| `security_settings` | Single-row platform security settings (session length, request limit per minute, device trust…). |
| `agent_conversations` | One chat of an employee with the platform assistant; private to its owner. |
| `agent_messages` | A line of a conversation: what the employee wrote, what the assistant answered (with its draft, status, expiry and result, the links to the manual and pages under it, and the form it offered with its `open` / `submitted` state), or data it looked up (`tool`, never shown). |
| `agent_message_files` | A picture (screenshot) sent with a message of the assistant chat (FR-180): the message, the stored file (one message per file; the file itself is not deleted with the chat, so a ticket that attached it keeps it) and the order. Only the owner of the conversation reads it. |
| `allowed_email_domains` | E-mail domains allowed to sign in with a work e-mail. |

### 2. Access

| Table | What it does |
|---|---|
| `roles` | Roles (manual, automatic by rule, per-unit «head of unit» roles via `org_node_id`, collaborator base). |
| `role_permissions` | Permission keys a role holds, each with its scope (own / unit / company / all) and, for «edit employees», the list of fields (`fields`, FR-94; empty = the basic data). |
| `user_roles` | Roles assigned to a person (stored choices, with the grant stamp). |
| `role_groups` | A named bundle of roles (e.g. «HR team»). |
| `role_group_roles` | Which roles are inside a role group. |
| `role_group_permissions` | Extra permission keys given to everyone holding a role group (with `fields` for «edit employees»). |
| `user_groups` | A named group of people. |
| `user_group_members` | Members of a user group. |
| `user_group_permissions` | Permission keys given to every member of a user group (with `fields` for «edit employees»). |
| `user_role_groups` | Role groups assigned to a person. |
| `user_permissions` | Exceptions: a single permission key given to one person, with scope, expiry, who granted it and (for «edit employees») its `fields`. |
| `page_visibility_rules` | Which pages (`page_key`) a role may see in the menu. |
| `disabled_modules` | Modules switched off for everyone from «Page visibility» (`module_key`, who and when); no row = the module is on (FR-282). |
| `list_settings` | Per list: hidden columns and hidden filters (list management). |

### 3. Organization

| Table | What it does |
|---|---|
| `companies` | The group's companies (branches): code and active flag; names in `company_translations`. |
| `company_translations` | Company names in ar / en. |
| `org_levels` | The unit types of the whole group (sector, department, section, unit, office, and types an administrator adds): `template_code` is the stable key, `is_assignable` = accepts job titles and employees, `is_built_in` = cannot be removed, `tone` = colour family, `code_slot` = slot in a unit code (null for the office). No `company_id`: the structure is one for the group. |
| `org_level_parents` | «Who may be created under whom»: one row per allowed (parent type, child type); a null `parent_level_id` is the group root. Edited from the Organization levels window; it only stops new units. |
| `org_level_translations` | Level names in ar / en. |
| `org_level_templates` | The built-in unit types and their defaults (sector, department, section, unit, office), seeded; the group's `org_levels` start from them. |
| `org_level_template_translations` | Template level names in ar / en. |
| `org_nodes` | The group's one organization tree: each sector / department / section / unit / office, with its parent and head. `charter` is the charter in force (jsonb: purpose, outputs, in / out of scope, limits in ar and en). `company_id` is the group company (every unit belongs to it). `code` is the unit code built by type (`OPS.03.03.01`; null until set for units created before codes), `management_mode` is `shared`, `per_company` or null (inherit from the closest ancestor with a value). |
| `org_node_translations` | Node names in ar / en. |
| `org_node_closure` | Ancestor → descendant pairs with depth, so «everything under this unit» is one query (scope checks). |
| `job_titles` | Job titles of a unit (never on a sector). `code` (`OPS.03.03.01-L7P-01`: unit code, grade, track, sequence per unit, grade and track) is built once and never changes or reused (null for titles made before codes, until HR gives a grade and track); `grade` 1–9 and `track` M / P / J / C / S come together and are set once; `reports_to_title_id` is the reporting line (no loops) that finds an employee's manager; `responsibilities`, `qualifications` and `kpis` are ordered lists in ar and en (jsonb) and `content_version` grows with every edit of them. |
| `job_title_translations` | Job title names in ar / en. |
| `development_stage_rules` | Which development stage a grade (and a track, or any track when null) gives: foundation, specialization, mastery, operational or institutional leadership. Seeded from the defaults; read only for now, HR edits later. A rule with a track wins over one for the grade alone. |
| `org_node_versions` | The dated versions of a unit (FR-99): name (ar, en), code, on/off switch and charter (jsonb) from `valid_from` to `valid_to` (open while null), with the reason and who made it. Versions of a unit never overlap (exclusion constraint), a past one is never rewritten; `org_nodes` keeps the one in force as its current values, and a version that starts later waits (`applied_at` empty) until the nightly job copies it. |
| `org_node_leaders` | Who leads a unit for a company and who acts for them (FR-100): `kind` leader or acting, with `valid_from` / `valid_to` and the reason. A shared unit has one leader from the group company; a unit managed per company has one per company. Rows of the same kind for one unit and company never overlap, an acting leader always has an end date. `org_nodes.manager_id` keeps the primary leader in force as a copy; the unit's head role goes to every leader and acting leader in force. |

### 4. Lookups (drop-down lists, each with its `*_translations`)

| Table | What it does |
|---|---|
| `countries` / `country_translations` | Countries and nationalities. |
| `marital_statuses` / `marital_status_translations` | Marital status values. |
| `residency_statuses` / `residency_status_translations` | Residency status values. |
| `id_types` / `id_type_translations` | Kinds of ID (national ID, iqama, passport…). |
| `id_type_rules` / `id_type_rule_translations` | Format rule per ID type and country: regex, min / max length, checksum. |
| `contract_types` / `contract_type_translations` | Employment contract types. |
| `gosi_systems` / `gosi_system_translations` | GOSI (social insurance) systems. |
| `termination_reasons` / `termination_reason_translations` | Reasons an employment ends. |
| `relation_types` / `relation_type_translations` | Relation of a person to the company (employee, collaborator…); `limited_access` marks the collaborator kind with a required end date. |

### 5. Employees

| Table | What it does |
|---|---|
| `employees` | The employee file: company, unit, job title, manager, relation, work location / mode, contact data, ID, contract, GOSI, medical insurance, dates, termination, salary. National ID, salary and IBAN are encrypted (`*_enc`, ID also hashed for lookup). Soft-deleted (`deleted_at`); linked to `users`. |
| `employee_assignments` | The dated placement of an employee (FR-89): one row per period of the unit, the job title or the direct manager (`field`), with `valid_from` / `valid_to`, the reason and who made it. A change closes the open period the day before the new one starts. `applied_at` is empty while a later period waits for its day; `employees` keeps the value in force today. One open period per employee and field. A manager period has a `manager_source`: `manual` (HR chose the person; it stays) or `auto_chain` (the system found the nearest occupied title above the employee's and follows it as people come and go; reason «chain»). |
| `employee_basic_requests` | A request of an employee to change the basic data of their own record (FR-162): `changes` holds only the fields asked for (name, gender, nationality, birth date, marital status), `status` is `pending`, `approved`, `rejected` or `cancelled`, and a rejection may carry `rejection_reason`. At most one `pending` request per employee (a partial unique index). Approving writes `changes` to `employees`; the employee gets a notice either way. |

### 6. Tickets (internal, between departments)

| Table | What it does |
|---|---|
| `ticket_desks` | One per receiving unit (`org_node_id`): reception status, accepts-personal flag, default / minimum due days, auto-close, reopen window and stale-after days. |
| `ticket_types` | Kinds of ticket per desk (names ar / en, instructions for the sender ar / en, due days, personal flag, and `requester_kinds`: whose name its tickets may be raised in, person / unit / project). |
| `ticket_type_fields` | The custom fields of a ticket type (FR-295): names ar / en, kind, required, options, order; a removed field that has values stays with `is_active` false. |
| `ticket_field_values` | What a ticket holds in a custom field, with the field's names, kind and chosen option labels as they were when it was sent; one per ticket and field. |
| `ticket_type_handlers` | The employees of the unit who answer the tickets of a type (one or more; with several, the first to reply takes the ticket). |
| `tickets` | The ticket: sender, desk, type, title, details, priority, needed-by date, assignee, status, close reason, response and activity timestamps, reopen count, `deleted_at` (the delete button hides the ticket, never erases it), `urgent_reason` (FR-297) and whose name it was raised in (`requester_kind`, `requester_unit_id`, `requester_project_id`; FR-296). |
| `ticket_events` | Timeline of a ticket: answers, status changes, assignment, close and reopen. `edited_at` is set when the author changes the text of their own reply (within 15 minutes); `deleted_at` when the author deletes it (the row stays, its text and files go). |
| `ticket_attachments` | Files attached to a ticket (links to `files`); `field_id` marks a file that fills a custom field. |
| `ticket_ratings` | The stars (1 to 5) the sender gave a ticket when confirming its closing (FR-251): one per ticket, who gave them, whom they are for (`rated_user_id`, null = the department only) and the department. |
| `ticket_archives` | A person's own archive mark on a closed ticket (FR-233): `archived_at` when they archived it, `restored_at` when they took it back (the platform's days start again from a restore); no row = the automatic rule (closed longer ago than `ticket_settings.archive_after_days`). One row per ticket and person (`PK` both), removed with the ticket or the user and dropped for every person when the ticket is reopened. |
| `ticket_settings` | One row (`id` = 1) for the tickets module: `archive_after_days`, after how many days a closed ticket leaves every list (30 at first, never below the longest reopen window of a department). |
| `problem_report_settings` | One row (`id` = 1): the «report a problem» button's switch, the ticket type reports become (`ticket_type_id`, cleared if the type is deleted), whether the AI analyses a report and sees its screenshot, and the reports one employee may send an hour. |
| `problem_fix_settings` | One row (`id` = 1): the switch of «Solve with Claude», its mode (`dry_run` stops after the pull request, `dev_only` merges into `dev`, `dev_and_live` also into `main`), the runs allowed a day and the largest fix (files, lines) the workflow may merge on its own. |
| `problem_fix_ticket_types` | The ticket types «Solve with Claude» is offered on (FR-248): one row per picked type (`ticket_type_id`, deleted with its type). An open ticket of a picked type can be sent to Claude, a problem report or an ordinary one; no row = the button shows nowhere. The migration copies the problem-report type in so existing installs keep working. |
| `problem_fix_runs` | One try of the automatic fix of a problem report (`ticket_id`, who pressed `started_by`, the `mode` and `status` of the run, the GitHub run number, the dev and live pull requests, what the workflow answered, the log entry's path, why it stopped, and `expires_at` after which its token stops working). At most one run per ticket is active (a partial unique index). |
| `ticket_event_mentions` | The people a reply names with `@` (they may read and answer the ticket). `ticket_events` also holds `parent_event_id` (the first reply an answer sits under) and `reply_to_user_id` (whom it answers). |

### 7. Tasks

| Table | What it does |
|---|---|
| `tasks` | The task: company, creator, assignee, reviewer, approver, status, priority, due date, estimate, tag, recurrence, source (manual / ticket / project), `is_personal` (a personal task: only its owner sees it), completion and archive dates, reminder markers (before the due date, on it, overdue), what it belongs to (`ticket_id` or `project_id`, never both, FR-299; `project_item_kind` + `project_item_id` = one plan item, target, record or request of that project, no foreign key since it points at four tables), `deleted_at` (the delete button hides the task, never erases it). |
| `task_events` | Timeline of a task: type, actor, from / to status and note. |
| `task_followers` | People who follow a task and are notified. |
| `task_notice_preferences` | What one person chose for the task summary and reminders: channel (app / e-mail / both), summary on or off and its Riyadh hour, reminders on or off, and the last day the summary was handled. No row = the defaults. |
| `task_objections` | An objection raised on a task: reason code, note, expiry, status and who answered. |
| `task_policies` | Per-company task settings: objection working days, stale days, back-date days, reminder days, digest weekday, retention, comment limits. |
| `task_tags` | Tags per unit (`org_node_id`) that a task can carry. |
| `task_time_entries` | Time logged against a task. |

### 8. Task conversations

| Table | What it does |
|---|---|
| `task_comments` | Comments and replies on a task. |
| `task_comment_files` | Files attached to a comment (links to `files`). |
| `task_files` | The files kept with a task (FR-212…FR-214): its work files (`kind = reference`, attached by who gives or edits the task) and the delivery files the doer hands in (`kind = delivery`, also with the move to done or review): the task, the stored file, who attached it and when. |
| `task_comment_mentions` | `@` mentions in a comment, used for notifications. |
| `task_comment_rules` | Per-company matrix: which relation (owner, assignee, follower…) may do which comment action. |
| `conversation_reactions` | One reaction (like, love, care, haha, wow, sad) of one person on one reply of a ticket (`target_type = 'ticket_event'`, `target_id` = the `ticket_events` row) or one comment of a task (`'task_comment'`, the `task_comments` row); the key `(target_type, target_id, user_id)` keeps one per person per reply. `target_id` has no foreign key (it points at either table). |

### 9. Platform services

| Table | What it does |
|---|---|
| `audit_logs` | Tamper-evident audit trail: a hash chain (`seq`, `prev_hash`, `hash`); a trigger refuses update and delete, except a delete inside the purge transaction (FR-246), which also writes an `audit.entries_purged` entry naming the hashes the chain must still accept. |
| `files` | Metadata of every stored file (original name, content type, size, owner, storage key). |
| `outbox_messages` | Transactional outbox: messages to publish to RabbitMQ, written in the same transaction as the change. |
| `processed_messages` | Idempotency record: consumers skip a message already handled. |
| `scheduled_jobs` | Durable timers (reminders, timeouts) run by the scheduler. |
| `notifications` | In-app notifications per user: bilingual title and body, link, read time. |
| `email_logs` | Every e-mail sent or failed, for support. |
| `integration_providers` | External services (e-mail, translation, Turnstile, AI…; `kind` = `translation`, `email`, `captcha`, `ai`): provider key, encrypted config, last verified test, active flag. |
| `message_templates` | Editable e-mail / message templates. |
| `template_settings` | Per template kind: whether changes need approval. |
| `workflow_instances` | Running XState approval workflows: definition, state, entity, snapshot. |
| `workflow_transitions` | History of each workflow instance's transitions. |
| `tour_step_settings` | Welcome-tour steps the admin edited: enabled flag, order, texts in ar / en. |
| `user_tour_progress` | Which tour steps each user has seen or dismissed. |
| `migrations` | TypeORM bookkeeping: which migrations already ran. |

### 10. Career path

| Table | What it does |
|---|---|
| `career_title_content` | The career-path content of one job title (one row per title): `content` (jsonb: summary, indicators, responsibilities, ladder, level path, competencies, required actions, acknowledgement sentence), `version` (grows by one per save), `status` (`draft` or `ready`: only a ready path is shown to the title's holders). |
| `career_title_content_versions` | A snapshot of the content at each version (`title_id` + `version` unique), kept so what an employee acknowledged can be shown again. |
| `career_acknowledgements` | An employee's acknowledgement of the career path of a title at a content version (`employee_id` + `title_id` + `content_version` unique; acknowledging the same version again only refreshes the time). The platform is held back until the latest one of the employee's title is later than the latest reopening. |
| `career_learning_records` | The state of one learning unit for one employee (`employee_id` + `unit_id` unique; `unit_id` is the id of the unit inside the title's content document): the proof they sent (`proof_kind`, `file_id`, `note`), the unit's minutes at that time, and the decision (`status` wait / referred / done / rej, `decided_by`, `decided_at`, `rejection_reason`, `rejection_count`). A rejected proof is replaced by the next one; no row means «not started». |
| `career_required_progress` | An employee ticked an item of «required» (`employee_id` + `title_id` + `item_index` unique; unticking deletes the row). |
| `career_development_requests` | A development request (FR-116): the course, its cost in whole riyals, `plan` (`in` the learning plan or `out` of it), the `level` that decides it now (`direct`, `sector`, `ceo`) and `approver_user_id` (the person who holds that post for the employee; changes when the request goes up), `status` (`pending`, `approved`, `rejected`), the retention agreement (`agreement_file_id`), the yearly cap of the employee's stage on the day it was sent (`budget_cap`), the decision (who, when, the reason of a rejection). The workflow `career.development_request` carries its state and the seven-day deadline of the direct manager. |
| `career_employee_competency_levels` | The level (`أساسي` or `خبير`) of one technical competency of the employee's title that their manager recorded (`employee_id` + `competency` unique; the competency is the one of the title's content, by name; taking the record back deletes the row). |
| `performance_templates` | The template of one development stage as the evaluation file gave it (FR-118): one row per stage (`stage_no` unique), the whole template in `template` (weights, extra components, cap, results criteria, behaviours), and `source_version`, which grows with each upload of the stage. |
| `performance_settings` | A setting shared by every stage, by `key`: `grade_scale` (the five bands with their ranges), `fiscal_card` (the twelve months and their notes), `cycle_dates` (the dates HR prepared for the next cycle, with the fiscal year they are for; the cycle that opens for that year takes them). |
| `performance_cycles` | An evaluation cycle, one per fiscal year (`fiscal_year` unique): `status` is the stage of the machine `performance.cycle` (self, mgr, cal, appr, notif, obj, closed), who opened and closed it and when, `is_open` (true until closed; a partial unique index lets only one cycle be open), `dates` (the date of each stage) and `template_snapshot` (the templates frozen when it opened). |
| `performance_catalog_items` | An item of the extra component HR offers (`kind` init or growth, `title`, `points` 1 to 10). `cycle_id` is null while the item waits for the next cycle, which takes it when it opens. |
| `performance_reminders` | An automatic reminder of the evaluation cycle that HR keeps (FR-124): `kind` (`self` the employee before the self-evaluation deadline, `mgr` the manager about an evaluation waiting, `mile` a milestone, `appr` the holder of calibration and approval), `days` (the days before the date, or the one number of «every N days»), `is_on`, and the words HR wrote, `title_ar` / `body_ar` required and `title_en` / `body_en` optional (the Arabic is sent when they are empty). Up to 30 rows; the migration seeds the four of the concept while the table is empty. Only the list lives here; the sending is a later delivery. `last_sent_on` is the Riyadh day it was last sent (never twice a day; «every N days» counts from it). |
| `performance_evaluations` | One employee's evaluation in one cycle (`cycle_id` + `employee_id` unique): the stage they are evaluated by (from their grade and track when the cycle opened or when they first asked) and the user of their direct manager at that time. |
| `performance_self_evaluations` | What the employee wrote about themselves, one document per evaluation (`content`: the level and note of each behaviour, the achievements per criterion, the catalog items picked) and `sent_at` (null until the first send). |
| `performance_manager_reviews` | What a manager wrote about one evaluation, one document per reviewer level (`level`: `direct`, then `upper`; unique with the evaluation) so the direct manager's copy is never lost when the upper manager changes it: `content` (the score of each results criterion, the level and note of each behaviour, the catalog items picked) and `sent_at` (null while it is a draft). The first save of the direct level is what stops the employee from changing their self-evaluation. |
| `performance_calibrations` | The calibration holder's adjustment of one evaluation (`evaluation_id` unique): a number of half points from −10 to +10 and the written reason (empty when the adjustment is zero). The audit keeps the change, never the reason. |
| `performance_results` | The frozen result of one evaluation, written at the approval: the final score and its level, the whole breakdown (parts of the score, the manager's form, the calibration and its reason), who approved and when, `notified_at` (the score is hidden from the employee while it is null) and `objection_until` (the last day an objection may be raised). An accepted objection replaces the score and breakdown. |
| `performance_objections` | The one objection an employee may raise against an item of their result (`evaluation_id` unique): the item (`item_kind`: criterion, behaviour or extra; `item_ref`), the reason, and its status (`open`, `returned` to the manager, `reevaluated`, `finalized`, `rejected`) with who decided, the reason and when. |
| `performance_milestones` | The minutes of one milestone of the year for one evaluation (`evaluation_id` + `milestone_key` unique): where we are, the obstacle, the agreed action, the short note of a pulse, who recorded it and when the employee acknowledged reading it (cleared when the minutes change). |
| `career_ack_reopenings` | HR asked the holders of a title to acknowledge again, with the reason: whoever acknowledged before it is asked once more. |

### 11. Notices (circulars and policies)

| Table | What it does |
|---|---|
| `notice_channels` | The publishing channels of units (FR-177): a stable `code` slug (unique), the Arabic and English names (each unique), `org_node_id` (the unit that owns it and whose head manages its writers; never changes; empty = company-wide, managed by a platform administrator), `writer_role_id` (the system role, `roles.auto_rule = 'notice_writer'`, made with the channel and deleted with it) and `is_active` (a disabled channel keeps its notices, takes no new one and its writers lose the role). The first two rows (`hr`, `corporate_comms`) are seeded by the migration. |
| `notice_channel_writers` | Who may write in a channel (`channel_id` + `user_id` unique). The membership limits the channel; the keys come from the channel's role, given and taken back in the same transaction. Who added a writer is in the audit log, not here. |
| `notices` | A circular or a policy: `kind` (`announcement` or `policy`), `status` (draft, pending_approval, rejected, approved, published, revising, archived), the author and the unit they sat in, the approver and the times, the publish day, the pin (a partial unique index lets one row be pinned), `revision` for optimistic concurrency, `current_version` (the last published version) and the progress of the delivery in batches. |
| `notice_versions` | The title (Arabic, English) and the sanitized text of each version (`notice_id` + `version` unique). A published version never changes; the draft of a new version is removed when the change is cancelled. |
| `notice_audiences` | The audience rules of one version (`all`, a `unit` with or without the units below, a job `title`, a group of people): rules, not people. |
| `notice_recipients` | A person the notice reached (`notice_id` + `user_id` unique): when, whether and when they read it, the version they acknowledged, whether they joined the audience after the publication, and the version they were notified about. |
| `notice_attachments` | The files of one version (links to `files`). |
| `notice_settings` | One row (id 1): how many people each delivery batch reaches and the minutes between batches. |

### 12. Project management (phase 1)

| Table | What it does |
|---|---|
| `clients` | The owner parties of projects (FR-258): `name` (unique among the live rows, compared without case or edge spaces), an optional e-mail and phone, soft-deleted. A client with projects is not deleted. Its people are the stakeholders of each project (phase 2), not contacts here. |
| `project_document_types` | The catalog of the document types uploaded inside every project (FR-259): `main_section` (0…10, the eleven fixed sections), `seq` (the number inside the section; with `main_section` it is the code `3.4` and is unique even across deleted rows, so a code is never reused), `name` (unique inside its section among the live rows, compared without case or edge spaces), an optional `description`, and `required`. Seeded once with the owner's 54 types. |
| `project_stage_templates` | The items of the five stage lists of a project (FR-260): `stage` (0 setup … 4 closing), `name` (unique inside its stage among the live rows), `link_kind` (`none`, `document` or `condition`) with `link_ref` (the document type code such as `0.1`, stored as text, not a foreign key, so a catalog row is not tied to it; or a condition key such as `plan`) and `seq` (order inside the stage; a new item goes last). Seeded once with the owner's 21 items. |
| `portfolios` | The organization units designated as portfolios (FR-263): `org_node_id` (unique among the live rows). The portfolio's name, path and head come from the unit itself, so nothing is copied here. Ending a designation soft-deletes the row. |
| `portfolio_extra_managers` | People added as manager or operations manager of one portfolio (FR-263): `portfolio_id`, `user_id` (unique together) and `role`. They take that role's permissions on the portfolio and its projects; their title in the organization does not change. |
| `projects` | The projects (FR-264; FR-265 adds `plan_last_level` (3 detailed activity, 2 general) and `hidden_sections`): `name`, an optional unique `zoho_code`, the manager (a user), the `portfolio_id` and `client_id` (restricted: a portfolio or client with projects is not removed), the planned `start_date` and `end_date` and the `stage` (0 setup … 4 closing). The plan keeps its settings here (FR-266): `plan_date_mode`, `plan_baseline_state` with `plan_baseline_at` (approval day) and `plan_baseline_reason` (why it was reopened), `plan_data_date`, and the calendar: `plan_work_days` (default Sunday–Thursday) and `plan_holidays` (`{day, name}` list). `about` (FR-284) is the free text «Summary and goals» of the overview's details tab (max 4000, null when empty). Phase 1 holds only this; the interior of a project (contract, plan, budget…) comes with phase 2. |
| `project_contracts` | The contract of a project (FR-264), written from the optional «Contract details» box of the project form and edited later in the phase-2 tab «Payments and contract»: one row per project (`project_id` unique, removed with the project), `contract_no`, `signed_on`, `value` before tax (numeric 14,2; once the row exists the API refuses to change it, `PROJECT_CONTRACT_VALUE_LOCKED`: it moves only by an approved change request), `vat_percent` (default 15), `party` and `our_role` (`solo`, `lead_partner`, `partner`). The number and the value are given together or not at all. |
| `project_members` | The team of a project (FR-265): `project_id`, `user_id` (unique together), the `role_id` of the project role and the day it starts (`starts_on`). The manager joins with the first seeded role when a project is made or the manager changes (and by the migration for projects that existed). |
| `project_activity` | The project log (FR-265): one row per event on a project: who (`actor_user_id`), a code the screens translate (`action`, e.g. `member_added`) with its `params`, and when. Rows are only added. |
| `project_stage_checks`, `project_stage_skips`, `project_stage_extra_items` | The stage lists inside one project (FR-265): items marked complete, items skipped (with an optional reason), and exceptional items made for that project alone (a stage, a name and an optional link to a document type or a condition). An item is a stage-list item or an extra; a deleted extra takes its ticks and skips with it. |
| `project_stakeholders`, `project_stakeholder_access` | The people of the owner party in a project and their access to the owner link (FR-265): name, e-mail (unique among the live ones of the project) and phone; the access row says `on` or `off`, keeps only a scrypt hash of the one-time password and the last sign-in. |
| `project_invoice_settings` | The billing path of one project (FR-265): the order of the five fixed stages (`stage_order`, each once), the day it is effective from and the two durations; no row = the defaults. |
| `project_plan_items` | The published plan of a project (FR-266): one row per stage, deliverable, general activity or detailed activity (`level` 0–3) in plan order (`seq`) with its `parent_id`. Only an item with nothing under it keeps `planned_start` / `planned_end`, `progress`, one `assignee_user_id`, the `milestone` mark, the actual dates, `no_earlier_than`, `binding_date` and the `baseline_*` dates (every row, parent or not, keeps its `note` and its `tone`, one of eight row colours; the names the project gave the colours are `projects.plan_tone_names`); the others are totalled from their leaves when shown. |
| `project_plan_dependencies` | The links between plan items (FR-266): `item_id` depends on `predecessor_id` by `type` (FS, SS, FF, SF) with a `lag` in days (negative = lead); unique per pair, removed with either row. Only items with nothing under them take part. |
| `project_plan_drafts` | The one saved working copy of a project's plan (FR-266): the rows as the screen sent them (`items`, jsonb), who saved it and when; publishing the plan deletes it. |
| `project_document_required` | «Required» of a document type changed for one project only (FR-265); no row = the default of the document types page. |
| `project_budget_lines` | A budget line of a project (FR-270): one catalog item (`expense_item_id`) on one deliverable of the plan (`deliverable_id`, unique together), with the planned amount (tax included), the expected date, the beneficiary and the stage (`planned`, `due`, `spent`, `unsettled`, `cancelled`); `spent` is the amount actually spent for the last two. It is also the spending item. A deliverable or catalog item with lines cannot be deleted (RESTRICT). |
| `project_records` | A record of a project (FR-273) of one `type` (risk, decision, lesson, correspondence now; meeting and stakeholder later): title, owner from the team, `recorded_on`, `status`, the risk's `severity` (probability × impact), the flag that shares a risk with the owner party, and the fields that belong to the kind in the `data` jsonb (a risk's probability, impact, category, mitigation and closing outcome; a lesson's category, phase, what happened and recommendation; a correspondence's kind and linked deliverable). Deleting the project deletes its records. |
| `project_reports` | A periodic status report of a project (FR-276), numbered per project (`UNIQUE (project_id, number)`): period, declared status, summary, `state` draft or issued, `shared_with_owner` (shown in the owner portal only), optional sections, their comments and up to five uploaded files (`files`) in `sections`, and the figures (with what the owner party is asked for and the data of the optional sections) frozen at issue in `snapshot`; a correction is a new draft pointing at the issued one (`corrects_report_id`). |
| `project_report_settings` | One row per project (made on first save): how often reports are made, what the owner party's copy holds and the thresholds of the computed status (FR-276). |
| `project_saved_reports` | A custom report a person designed and saved by name (FR-278): the definition (source, columns, filters, grouping, sort) in `definition`, private to its creator or shared with the project team (`shared`); the name is unique per project ignoring case and spaces. |
| `project_targets` | A target of a project (FR-274) (with the flag `shared_with_owner`, off by default, that shows it in the owner portal): name, `kind` (`main` or `support`), indicator and unit (free text), the whole `target_value` to reach, the `source` of its progress chosen when it is added (`works`: the sum of the achieved quantity of its direct works; `manual`: the latest measurement by date), an owner from the team, a period and a note. The achieved value and the percent are never stored. There is no baseline column. Deleting the project or the target deletes everything under it. |
| `project_target_works` | A work under a target (FR-274): name, free-text kind, owner, due date, `status` (`not_started`, `in_progress`, `stalled`, `done`), `contribution` (`direct` adds its `achieved` quantity to the target, `indirect` only supports it), the `planned` and `achieved` quantities and notes. |
| `project_target_work_updates` | The update log of a direct work (FR-274): who moved the achieved quantity, from what to what, a note and when. |
| `project_target_measurements` | The dated readings of a manually measured target (FR-274): `measured_on`, `value`, a note and who recorded it; the latest by date is the target's achieved value. |
| `project_change_items` | An item of a change request (FR-275): its title and, in `values`, the agreed values it covers (contract value, contract end, a payment's percent, a target's value) each with its new value and, once the manager executes it, when, by whom and the value applied (a differing value makes the item «partly executed»). Deleting the request deletes its items. |
| `project_value_changes` | The log of every change of an agreed value (FR-275): which value, its record, before and after, why (an item of an approved change request, or an entry correction with a note and an optional file), who and when. Read by the corrections page of operations management. Deleting the project deletes its log. |
| `project_change_requests` | A change request on the project's contract (FR-271): its number in the project (`seq`, unique with `project_id`, never reused), title, date, effect on the contract value before tax and on the days, assessment, description and status (`draft`, `sent`, `approved`, `rejected`); approved ones add to the contract's current value (since FR-275 the values are edited by the manager with a reason, nothing is applied by itself); `cancelled` and the signed addendum file were added by FR-275. |
| `project_change_emails` | One «send to the client» of a change request (FR-271 b-4): the addresses it went to (the client's and the project's stakeholders), the subject and message (variables already filled), whether the PDF was attached, `sent` or `failed`, the failure reason and the addresses still failing (a retry sends only to them). |
| `project_owner_links` | The secret link of a project's owner party (FR-272 j-1): one row per project, the token kept only as a sha256 hash (for the lookup) and encrypted (so the team can copy the link again), `active` or `disabled`, the day it expires, and its two switches (the client may create requests, e-mail the client on updates). A new link replaces the row's token. |
| `project_portal_sessions` | A signed-in person of the owner party (FR-272 j-2): the id is the sha256 of the cookie's secret (the secret itself is never stored), with the project, the stakeholder, the last time it was used (a 30-minute idle limit), its end time (12 hours) and the address and browser. Deleted whenever the person's password changes or their access is withdrawn; ignored when the link is disabled or expired. `project_stakeholder_access` gained `failed_count` and `locked_until` (five wrong passwords lock the person for 15 minutes). |
| `project_portal_reads` | When each person of the owner party last opened each shared request (FR-272 j-8): what the team did after that time is «new» for them. One row per person and request, rewritten on every opening; the team's preview never writes it. |
| `project_portal_actions` | What a person of the owner party did in the portal (FR-272 j-4): the person (a snapshot of their name and e-mail), the action (answered a request step, asked for changes, started a request, accepted / rejected / commented on a change request), the record it was done on, the title and the reason, the address and the browser, and when. Rows are only added; an action is final. |
| `project_owner_invitations` | An invitation e-mail sent to people of the owner party (FR-272 j-5): the subject and the message as the manager wrote it (never a password), whether the password went in a separate message, the recipients with whether each mail went, the result, who sent it and when. Every recipient got a new password at that moment (kept only as a hash on the stakeholder). |
| `project_owner_shares` | The sections of a project shared as a whole with the owner party (FR-272 j-1): a row per shared section (`plan`, `files`, `payments`, `costs`…); no row means closed, the default. Requests keep their own per-request flag. |
| `project_change_request_deliverables` | The plan deliverables (level-1 items) a change request touches: one row per pair, deleted with the request or with the plan item. |
| `project_payments` | A payment of the project's contract (FR-271): its place in the list (`position`), name, amount before tax (`amount`, what is written, FR-287), the share of the contract value worked out from it (`percent`) and due date. |
| `project_payment_steps` | The steps of a payment's billing path that were done (FR-271): one row per payment and step (`d1…d5` draft, `i1…i4` invoice, `c1` certificate, `t1` client confirmation, `t2` treasury, or `deliv` when the first stage was moved by hand): who, when, the file of an attaching step, `manual` (moved by hand) and `skipped`. The stage and the next step are worked out from these rows; a step taken back is deleted. |
| `project_payment_draft_revisions` | The requests to change an issued invoice draft (FR-271): the reason, who asked and when; kept for good (a step taken back never deletes them). |
| `project_payment_deliverables` | The plan deliverables (level-1 items) a payment is tied to: one row per pair, deleted with the payment or with the plan item. |
| `project_requests` | A request of a project (FR-267): approval or information, from the team (or, later, the owner party); its `seq` is the number shown as «ط-001» and never repeats, the `step` is an index in the flow of its `origin` and `type` (who holds it comes from the flow), and the due moment, the priority, the share flag, the owner party's rejection flag and the person in charge are kept on it; soft-deleted; three `*_at` marks record which due-date notices were sent (cleared when the due date changes). Its `project_request_actions` are the action log (what, by whom, on which side, when) and its `project_request_files` the attachments (core `files`). |
| `project_threads` | A conversation of a project (FR-277): the project's own (`record_id` null) or the one of an item of the records tab (`UNIQUE (project_id, record_id)`), made with its first message (two writers at once get the same row, under a lock on the project row). |
| `project_thread_messages` | A message of a thread: author, text (a mention is `{{mention:<user id>}}`), optionally a reply (`parent_id`), `side` (`team`, or `owner` for a reply the owner party wrote in its portal, with `author_stakeholder_id` and `author_name` and no `author_user_id`), `shared_with_owner` (the team's «visible to the client» mark, off by default; only these reach the owner portal; an owner reply is always shared), `edited` and `deleted` (a deleted message keeps its row, with no text, files or mention). |
| `project_thread_message_files` | A file attached to a message (the stored file of the core files module, with the name it was sent under). |
| `project_thread_mentions` | The team people a message mentions with `@` (`PK (message_id, user_id)`): the «mentions of me» chip and counts. |
| `project_thread_reads` | When a person last read a thread (`PK (thread_id, user_id)`): what came after, from others, is unread for them. |
| `project_request_messages` | The conversation inside a request (FR-268): a message with its author and side, optionally a reply to another message (`parent_id`); a message of the owner party has `side = 'owner'`, its writer's `author_stakeholder_id` and `author_name` and no `author_user_id` (FR-272); a deleted message keeps its row with no text so its replies stay. Its `project_request_message_files` are the files on it (core `files`) and `project_request_message_likes` one row per person who liked it. |
| `project_file_entries` | A file or an https link added under a document type of one project (FR-265): the document type's `doc_code`, the `kind`, the stored file (the core `files` table) or the link, the name, who added it; soft-deleted so it can be restored. |
| `project_roles` | The team roles granted per project to members (FR-262): `name` (unique among the live rows, compared without case or edge spaces) and `is_system` (the eight roles seeded once: they can be renamed but never deleted). A role held by a project member cannot be deleted (checked through a port until the project team exists). |
| `project_role_keys` | The team keys of a role (FR-262): one row per (`role_id`, `permission_key`). The keys come from the catalog of team keys of a project (`projects.<section>.<action>`, in `packages/shared`); the seeder gives each seeded role its defaults once, and `project_roles.set_keys` replaces the set. Deleted with its role. |
| `expense_categories` | The expense catalog shared by every project (FR-261), one table for the three levels: `parent_id` (self FK; null for a stamp), `level` (1 stamp, 2 group, 3 item; fixed when created), `name` (unique among the live siblings: per parent, and among the stamps), `seq` (position among the siblings, never reused after a delete) and `code` (`1`, `1.3`, `1.3.2`, unique, built from the parent's code and `seq`; shown in the export only). Seeded once with the owner's 3 stamps, 31 groups and 70 items. A group with no items is itself selectable. |
