// ARTEX domain model — types used across the UI.
// Derived from section 7 of the functional spec on key data structures.

export type TaskStatus = "created" | "queued" | "running" | "paused" | "done" | "failed" | "timeout";
export type EngineMode = "exploring" | "paused" | "stalled" | "idle";

export interface Task {
  id: string;
  name?: string; // Optional task name. Show the description when missing or blank.
  category_id?: number;
  category_name?: string;
  pinned?: boolean;
  pinned_at?: string | null;
  description: string;
  goal: string;
  status: TaskStatus;
  created_at: string;
  created_unix?: number; // created_at as unix seconds (run-duration calc)
  completed_at?: string; // RFC3339 finish time (done/failed); "" if unfinished
  completed_unix?: number; // completed_at as unix seconds (0/undef if unfinished)
  last_activity_unix?: number; // unix seconds of the last activity (0/undef if none)
  paused?: boolean;
  queued?: boolean;
  active?: boolean;
  in_flight?: number;
  findings?: { critical: number; high: number; medium: number; low: number }; // Findings by severity
  last_activity?: string;
  stalled?: boolean;
  goals_total?: number;
  goals_met?: number;
  engine_mode?: EngineMode;
  tokens?: TokenTotal; // whole-task token consumption
  llm_profile_id?: number; // LLM profile used; absent = default profile
  llm_profile_ids?: number[]; // ordered task-level failover chain
  active_llm_profile_id?: number; // profile used by the next LLM call
  llm_failover_state?: "default" | "ready" | "chain_exhausted" | string;
  llm_failover_reason?: string;
  source_task_ids?: string[]; // directly related tasks inherited as read-only context
  archive_blocked_by_task_id?: string; // live direct dependent that must be archived first
  company_ids?: number[]; // associated company scopes; current company assets join the task at creation
  coverage_enabled?: boolean; // Set at creation and enabled by default. Disabling skips both coverage computation and display.
}

export interface TaskCategory {
  id: number;
  name: string;
  task_count: number;
  created_at: string;
  updated_at: string;
}

export interface TaskTemplate {
  id: number;
  name: string;
  description: string;
  goal: string;
  category_id?: number | null; // Preset category, if any
  intercept_rules?: AssetInterceptRuleInput[]; // Preset task-level block and allow rules
  created_at: string;
  updated_at: string;
}

export interface DeleteTaskOptions {
  delete_assets: boolean;
  delete_traffic: boolean;
  delete_files: boolean;
  delete_findings: boolean;
  delete_llm_records: boolean;
}

export interface DeleteTaskResult {
  deleted: string;
  assets_deleted: number;
  assets_detached: number;
  traffic_deleted: number;
  files_deleted: boolean;
  findings_deleted: number;
  llm_records_deleted: number;
  cleanup_warning?: string;
}

export type TaskArchiveState =
  | "archive_queued"
  | "archiving"
  | "archive_failed"
  | "ready"
  | "restore_queued"
  | "restoring"
  | "restore_failed"
  | "delete_queued"
  | "deleting"
  | "delete_failed";

export interface TaskArchiveTokenStats {
  calls?: number;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
}

export interface TaskArchive {
  id: number;
  task_id: number;
  state: TaskArchiveState;
  phase: string;
  progress: number;
  error?: string;
  warnings?: string[];
  format_version: number;
  sha256?: string;
  original_size: number;
  compressed_size: number;
  task_name: string;
  task_description: string;
  task_goal: string;
  original_status: TaskStatus;
  category_id?: number;
  category_name?: string;
  source_task_ids: number[];
  remaining_timeout_seconds: number;
  data_counts: Record<string, number>;
  aggregate_stats: {
    tokens?: TaskArchiveTokenStats;
    skills?: Record<string, number>;
    tools?: Record<string, number>;
    findings?: Record<string, number>;
  };
  archived_at?: string;
  requested_at: string;
  created_at: string;
  updated_at: string;
}

export interface TaskArchivePage {
  items: TaskArchive[];
  total: number;
  page: number;
  size: number;
}

export interface ArchiveBatchItem {
  id: string;
  archive_id?: number;
  ok: boolean;
  queued: boolean;
  error?: string;
}

// ---- Asset graph (global, shared across tasks) ----
export type AssetType =
  | "company"
  | "domain"
  | "ip"
  | "port"
  | "service"
  | "site"
  | "endpoint"
  | "parameter"
  | "tech"
  | "credential"
  | "data";

export type NodeState = "observed" | "confirmed" | "tombstoned";

export interface AssetNode {
  id: string;
  type: AssetType;
  name: string;
  key: string; // nkey
  value?: string;
  company_id?: string; // Owning company asset ID, blank if unassigned
  state: NodeState;
  confidence: number; // 0..1
  attrs?: Record<string, unknown>;
  first_seen: string;
  last_seen: string;
}

export type AssetRel =
  | "owns"
  | "resolves"
  | "exposes"
  | "runs"
  | "serves"
  | "has_endpoint"
  | "has_param"
  | "fingerprinted"
  | "authenticates_as"
  | "reachable"
  | "has_subdomain";

export interface Edge {
  src: string;
  dst: string;
  rel: AssetRel | ExploreRel;
}

// Task asset view — server-side enriched, paginated.
export interface TaskAssetRef {
  id: string;
  name?: string;
  key: string;
  attrs?: Record<string, unknown>;
}

export interface TaskAssetItem extends AssetNode {
  techs?: TaskAssetRef[];
  auth?: TaskAssetRef[];
  params?: TaskAssetRef[];
}

export interface TaskAssetView {
  counts: Record<string, number>;
  total: number;
  items: TaskAssetItem[];
}

// ---- New unified asset model (new backend) ----
export type NewAssetType = "root_domain" | "ip" | "subdomain" | "app" | "service" | "endpoint";

export interface Asset {
  id: number;
  type: NewAssetType;
  company_id?: number;
  task_ids: number[];
  domain?: string;
  root_domain?: string;
  ip?: string;
  c_segment?: string;
  port?: number;
  icp?: string;
  bound_domains?: string[];
  open_ports?: { port: number; service?: string }[];
  record_type?: string;
  record_value?: string[] | string;
  bundle_id?: string;
  app_name?: string;
  category?: string;
  app_description?: string;
  app_icp?: string;
  url?: string;
  service_type?: string;
  service_name?: string;
  favicon_mmh3?: string;
  status_code?: number;
  content_length?: number;
  page_title?: string;
  technologies?: string[];
  auth?: Record<string, unknown>[];
  method?: string;
  params?: Record<string, unknown>[];
  extra?: Record<string, unknown>;
  last_seen: string;
  task_source?: string;
  task_source_summary?: string;
  task_source_node_id?: number;
}

export interface IntentAsset {
  intent_id: number | string;
  asset_id: number;
  type: NewAssetType;
  label: string;
  source: string;
  source_summary: string;
  source_node_id?: number;
  source_task_id: number;
  inherited: boolean;
}

export interface TaskAssetMutation {
  requested: number;
  attached: number;
  existing: number;
}

export interface TaskAssetScopeMutation {
  requested: number;
  assets_linked: number;
  assets_existing: number;
  scopes_added: number;
  scopes_existing: number;
}

// ---- Asset coverage graph (per task) ----
// Coverage graph node keys use a:<id> for assets, c:<id> for companies and r:<domain> for root domains with no
// asset row. Out-of-scope nodes are gray connectors.
export interface CoverageGraphNode {
  key: string;
  kind: "company" | "root_domain" | "subdomain" | "ip" | "service" | "app" | "endpoint";
  label: string;
  tested: boolean;
  in_scope: boolean;
  asset_id?: number;
  company_id?: number;
  domain?: string;
  root_domain?: string;
  ip?: string;
  url?: string;
  port?: number;
  service_type?: string;
  app_name?: string;
  page_title?: string;
  status_code?: number;
}

export interface CoverageGraphEdge {
  src: string;
  dst: string;
}

export interface CoverageGraphData {
  nodes: CoverageGraphNode[];
  edges: CoverageGraphEdge[];
}

// Intents, facts and findings linked to an asset in the current task's coverage drawer.
export interface CoverageAssetRef {
  id: number;
  kind: string;
  state: string;
  summary: string;
  source_task_id?: string;
  inherited?: boolean;
}
export interface CoverageAssetRefs {
  intents: CoverageAssetRef[];
  facts: CoverageAssetRef[];
  findings: CoverageAssetRef[];
}

// ---- Workspace file manager (workDir) ----
export interface WorkspaceEntry {
  name: string;
  path: string; // workspace-relative, forward slashes
  dir: boolean;
  size: number;
  mtime: number; // unix millis
}
export interface WorkspaceListing {
  path: string;
  entries: WorkspaceEntry[];
}
export interface WorkspaceFile {
  path: string;
  size: number;
  binary: boolean;
  too_large?: boolean;
  content?: string;
}

// One scope entry contributes to the coverage denominator and defines the authorization boundary.
export interface TaskScopeRow {
  id: number;
  task_id: number;
  kind: "company" | "root_domain" | "subdomain" | "ip" | "cidr" | "icp" | "keyword";
  company_id?: number;
  company_name?: string; // Resolved by joining companies, only for kind=company
  domain?: string;
  net?: string;
  value?: string;
  source: "auto" | "agent" | "manual";
  reason?: string;
}

export type CompanyScopeKind = "domain" | "ip" | "cidr" | "icp" | "keyword";

// Structured asset scope rules submitted with a new company.
export interface CompanyScopeRule {
  kind: CompanyScopeKind;
  value: string;
}

// Errors identify invalid submitted rows. Warnings identify existing data affecting ownership, such as
// hostnames in IP fields.
export interface CompanyScopeMutation {
  added: number;
  skipped: number;
  invalid: number;
  errors?: string[];
  warnings?: string[];
}

// One company asset scope rule determining ownership.
export interface ScopeRow {
  id: number;
  company_id: number;
  kind: CompanyScopeKind;
  domain?: string; // Set for kind=domain
  net?: string; // Set for kind=ip or cidr
  value?: string; // May be returned directly for ICP or keyword rules
  raw: string; // Original input for display and editing
  reason?: string;
}

// A company asset with icon, asset count and scope rules.
export interface Company {
  id: number;
  name: string;
  logo?: string; // Remote icon URL. Fall back to the company initial.
  asset_count: number;
  scope?: ScopeRow[];
}

// ---- Exploration graph (per task) ----
export type ExploreKind = "task" | "begin" | "goal" | "intent" | "fact" | "finding" | "hint" | "digest";
export type GoalState = "open" | "met" | "abandoned";
export type IntentState = "open" | "running" | "paused" | "done" | "blocked" | "exhausted" | "stopped";
export type FindingState = "confirmed" | "dismissed";
export type HintState = "active" | "consumed";
export type ExploreRel = "spawns" | "derived_from" | "yields" | "proves" | "covers";

export interface TaskNode {
  id: string;
  type: ExploreKind;
  payload?: string;
  priority: number; // 0..10
  state: string; // GoalState | IntentState | FindingState | HintState
  origin: string;
  ts: string;
  source_task_id?: string;
  inherited?: boolean;
  delete_reason?: string; // Reason for soft-deleted intents
}

// A feed page includes nodes by creation time, related edges and neighbors indexed by ID so each item can show
// origins and results without loading the full graph.
export interface ExplorationNodePage {
  items: TaskNode[];
  total: number;
  page: number;
  size: number;
  edges: Edge[];
  refs: Record<string, TaskNode>;
  // Assets keyed by node ID for expanded entries and neighbors.
  assets: Record<string, FindingAsset[]>;
}

export interface ExplorationNodeQuery {
  page?: number;
  size?: number;
  kinds?: ExploreKind[];
  states?: string[];
  q?: string;
  order?: "asc" | "desc";
}

// Goal card data with text and vulnerability class extracted from the payload.
export interface TaskGoal {
  id: string;
  text: string;
  vulnclass?: string;
  state: string; // GoalState
  origin?: string;
  ts: string;
}

// Allow or deny constraint for the management card.
export type ConstraintKind = "allow" | "deny";
export interface TaskConstraint {
  id: string;
  kind: ConstraintKind;
  text: string;
  origin?: string;
  ts?: string;
}

// ---- Findings ----
export type Severity = "critical" | "high" | "medium" | "low";

// Finding status covers pending, in progress, confirmed, resolved, fixed, false positive, ignored, duplicate
// and accepted risk.
export type FindingStatus =
  | "pending"
  | "in_progress"
  | "confirmed"
  | "resolved"
  | "fixed"
  | "false_positive"
  | "ignored"
  | "duplicate"
  | "risk_accepted";

// An asset linked to a finding with a server-rendered label.
export interface FindingAsset {
  id: string;
  type: string;
  label: string;
}

export interface Finding {
  traffic_count?: number;
  evidence_version?: number;
  report_evidence_version?: number;
  report_stale?: boolean;
  id: string;
  finding_id?: string; // Standalone findings row ID for status changes. Older task nodes may lack it.
  vulnclass: string;
  name?: string; // Display the vulnerability class when the name is blank.
  severity: Severity;
  status: FindingStatus;
  summary: string;
  evidence: string;
  report?: string; // Markdown report returned only by the detail endpoint
  intent_id?: string;
  param_id?: string;
  task_id?: string;
  task_description?: string;
  source_task_id?: string;
  inherited?: boolean;
  assets?: FindingAsset[];
  ts: string;
}

// One page of findings from the server.
export interface FindingsPage {
  items: Finding[];
  total: number;
  page: number;
  page_size: number;
}

export interface FindingGroup {
  task_id: string | number | null;
  task_name?: string; // Optional task name, blank when unnamed
  task_description: string;
  task_status: string;
  count: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  last_found_at: string;
}

export interface FindingGroupsPage {
  items: FindingGroup[];
  total: number;
  finding_total: number;
  page: number;
  page_size: number;
}

export interface FindingDeepenResponse {
  task_id: string;
  intent_id: string;
  state: IntentState;
  queued: boolean;
}

// Server-side statistics for all matching rows, including summary cards and vulnerability types, independent of
// pagination.
export interface FindingStats {
  total: number;
  pending: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  vulnclasses: string[];
  tasks: FindingTaskOption[];
}

// Task filter option with a finding count. Deleted tasks have an empty description and display their ID.
export interface FindingTaskOption {
  id: string | number;
  name?: string; // Optional task name, blank when unnamed
  description: string;
  count: number;
}

// Pagination, filters and sorting for findings.
export interface FindingQuery {
  page: number;
  pageSize: number;
  severity?: "all" | Severity;
  status?: "all" | FindingStatus;
  vulnclass?: string;
  task?: string; // Task ID. Empty or "all" omits the filter.
  query?: string;
  sort?: "severity" | "time";
  // Filter by this asset key and its entire subtree. Omit to show all assets.
  assetScope?: string;
}

// Findings by asset
export type FindingAssetKind = "company" | "root_domain" | "subdomain" | "ip" | "service" | "app" | "endpoint" | "none";

// Tree keys use a:<id> for assets, c:<id> for companies, r:<domain> for missing root rows and __none__ for
// unassigned findings.
export interface FindingAssetNode {
  key: string;
  parent?: string;
  kind: FindingAssetKind;
  label: string;
  asset_id?: number;
  company_id?: number;
  self: number; // Findings directly linked to this asset
  total: number; // Distinct findings including descendants
  critical: number;
  high: number;
  medium: number;
  low: number;
  last_found_at: string;
}

export interface FindingAssetTree {
  nodes: FindingAssetNode[];
  finding_total: number;
  truncated: boolean;
  dropped_kinds?: string[];
}

// Matches db.FindingUnassignedAsset on the backend.
export const FINDING_UNASSIGNED_ASSET = "__none__";

// ---- Activity / sessions ----
export type ActivityKind =
  | "tool_use"
  | "tool_result"
  | "text"
  | "thinking"
  | "result"
  | "user"
  | "intent" // LLM-generated exploration objective leading a worker session (UI-synthesized)
  | "round" // planner round boundary marker (engine-emitted)
  | "usage" // live cumulative token usage (per model turn); not rendered
  | "llm_switch" // automatic/manual task-level LLM switch
  | "llm_failover" // task-level provider switch / chain exhaustion audit event
  | "intercept_request"; // user-approval request from the intercept layer

// Paths are relative to the session or task working directory.
export interface ChatAttachment {
  name: string;
  path: string;
  size: number;
  abs?: string; // Absolute path of a staged upload to include in the task description
}

export interface Activity {
  seq: number;
  intent_id?: string;
  worker: string; // session owner: planner | mainagent | work#1 ...
  ts: string;
  kind: ActivityKind;
  tool?: string;
  tool_use_id?: string;
  is_error?: boolean;
  summary: string;
  detail?: string;
  metadata?: {
    llm_transition?: LLMTransition;
  };
  source_task_id?: string;
  inherited?: boolean;
  main_seg?: number; // main-agent conversation segment (present only on worker="mainagent" rows)
  // token usage (present only on kind='result')
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
}

export interface LLMAuditProfile {
  id: number;
  name: string;
  format: string;
  model: string;
}

export interface LLMTransition {
  mode: "automatic" | "manual" | "exhausted";
  reason: string;
  previous?: LLMAuditProfile;
  next?: LLMAuditProfile;
}

export interface TaskLLMResolution {
  profile_id?: number;
  name: string;
  format: string;
  model: string;
  source: "task_chain" | "agent_binding" | "global_profile" | "environment" | "global";
  available: boolean;
  reason?: string;
}

export interface TaskLLMResolutions {
  mainagent: TaskLLMResolution;
  planner: TaskLLMResolution;
  worker: TaskLLMResolution;
}

// P3 triggers for custom agents only
export interface AgentTrigger {
  id: number;
  agent_key: string;
  enabled: boolean;
  interval_sec: number; // Schedule interval in seconds. Zero disables scheduling.
  on_finding: boolean; // When any task records a finding
  on_goal_met: boolean; // When any task meets a goal
  on_task_timeout: boolean; // When any task times out
  on_tool_call: boolean; // When a selected tool finishes
  on_task_create: boolean; // When any task is created
  interval_message: string; // Independent user message for each trigger
  finding_message: string;
  goal_message: string;
  task_timeout_message: string;
  tool_call_message: string;
  task_create_message: string;
  tool_names: string[]; // At least one selected tool key for on_tool_call
  last_fire?: string;
}

// ---- Conversations (chat page) ----
export interface ActiveFindingRetest {
  id: number;
  finding_id: string;
  conversation_id: number;
  status: "pending" | "running";
}

export interface FindingRetest {
  id: number;
  finding_id: number;
  conversation_id: number | null;
  status: "pending" | "running" | "completed" | "failed" | "stopped";
  verdict: "" | "reproduced" | "fixed" | "inconclusive";
  notes: string;
  summary: string;
  evidence: string;
  error: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface Conversation {
  id: number;
  running?: boolean; // live server state, returned with the conversation list
  agent_key: string;
  title: string;
  llm_profile_id?: number;
  pinned?: boolean;
  pinned_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ---- Backend logs (/logs page) ----
export interface LogLine {
  seq: number;
  db_id?: number; // server_logs.id; present for DB-persisted lines
  ts: string;
  level: "info" | "warn" | "error";
  tag: string;
  text: string;
}

export type SessionRole = "mainagent" | "planner" | "worker" | "system";
export type SessionStatus = "running" | "paused" | "done" | "blocked" | "exhausted" | "pending" | "stopped" | "deleted";

// Daily token aggregate bucket (GET /api/tokens/daily).
export interface DailyTokenBucket {
  date: string; // "YYYY-MM-DD"
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

// Per-worker token usage (GET /api/exploration/tokens).
export interface TokenUsage {
  worker: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

export interface SessionTokenUsage {
  session: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

export interface BatchControlItem {
  id: string;
  ok: boolean;
  status?: string;
  queued?: boolean;
  error?: string;
}

// Category writes are atomic. Only tasks deleted since selection can fail individually.
export interface BatchCategoryItem {
  id: string;
  ok: boolean;
  error?: string;
}

// Whole-task (all agents) token aggregate.
export interface TokenTotal {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

// Global per-profile token spend from the llm_usage ledger (GET /api/tokens/usage).
export interface ProfileUsage {
  profile_name: string;
  calls: number;
  tasks: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

// One (profile, UTC day) token bucket for the dashboard's daily chart (new source).
export interface ProfileDayUsage {
  profile_name: string;
  date: string; // YYYY-MM-DD
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
}

// Response of GET /api/tokens/usage — the dashboard's "new" (llm_usage) token view.
export interface UsageStats {
  by_profile: ProfileUsage[];
  daily: ProfileDayUsage[];
}

// Per-model token usage for one task (GET /api/llm/records/by-model), from the
// always-on llm_usage metering ledger. calls = number of LLM calls on this model.
export interface ModelTokenStat {
  model: string;
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

export interface Session {
  id: string;
  role: SessionRole;
  title: string;
  status: SessionStatus;
  live: boolean;
  last_activity: string;
  intent_id?: string;
  source_task_id?: string;
  inherited?: boolean;
  seg?: number; // main-agent session: which conversation segment (0 = original)
}

// ---- Security ----
export interface AuditEntry {
  ts: string;
  tool: string;
  action: "allow" | "block";
  reason?: string;
  command?: string;
}

export interface Audit {
  entries?: AuditEntry[];
  attributions?: Record<string, number>;
}

// ---- Traffic ----
export interface TrafficExchange {
  id: string;
  ts: string;
  host: string;
  method: string;
  url: string;
  status: number;
  content_type: string;
  resp_len: number;
}

export interface TrafficResp {
  enabled: boolean;
  proxy?: string;
  count?: number; // global total (unfiltered)
  total?: number; // rows matching the current filter (for pagination)
  page?: number;
  size?: number;
  exchanges?: TrafficExchange[];
}

// Full raw request/response of one exchange (lazy-loaded on row select).
export interface TrafficDetail {
  req: string;
  resp: string;
}

// One distinct recorded host with its exchange count (target picker).
export interface TrafficHost {
  host: string;
  count: number;
}

// ---- App settings (runtime toggles) ----
export interface Settings {
  traffic_capture: boolean;
  agent_traffic_binding: boolean; // Automatic evidence linking defaults off. Manual links are unaffected.
  llm_record: boolean; // LLM recording defaults off and records no calls when disabled.
  // Web search. brave_key_set / tavily_key_set reflect whether a key is stored
  // (the values are never returned). On PUT, send the corresponding field to set/clear.
  web_search_enabled: boolean;
  web_search_backend: string; // "ddgs" | "brave-free" | "tavily" | "deepseek"
  brave_key_set: boolean;
  tavily_key_set: boolean;
  // write-only: only sent on PUT to store/clear the key.
  brave_search_api_key?: string;
  tavily_search_api_key?: string;
  // Separate HTTP, HTTPS or SOCKS5 proxy for search requests, independent of traffic capture. Blank means
  // direct.
  web_search_proxy?: string;
  // Global HTTP, HTTPS or SOCKS5 proxy for target traffic. When capturing, it sits upstream of the recording
  // proxy. Otherwise the agent receives it directly. Blank means direct.
  global_proxy?: string;
  python_interpreter?: string; // Custom Python interpreter path. Blank detects it at runtime.
  workers?: number; // Concurrent worker count for future tasks. Defaults to 3.
  // Limit running tasks and queue excess work until a slot opens. Disabled means unlimited.
  task_concurrency_enabled?: boolean; // Defaults to false
  task_concurrency_limit?: number; // Defaults to 5 when enabled
  // Optional failover for unbound agents when a profile is unavailable due to credit, key, rate or service
  // errors.
  llm_pool_enabled?: boolean; // Defaults to false
  // Allow bound profiles to fall back to the pool. Bindings are exclusive by default.
  llm_pool_bind_fallback?: boolean;
  // Include task allow/deny constraints in the selected agents' system prompts. All roles are enabled by
  // default.
  constraints_inject_planner?: boolean;
  constraints_inject_worker?: boolean;
  // Experimental noa compression replaces built-in compression for planner, worker, main and chat agents.
  // Defaults off and is read once per run.
  noa_compaction?: boolean;
  // Global notification settings. Channels are separate resources under /api/notify/*.
  notify_enabled?: boolean; // Master notification switch. Defaults on and can pause delivery for maintenance.
  notify_public_base_url?: string; // Public finding URL. Omit links when blank.
  notify_digest_interval_min?: number; // Digest interval in minutes, default 30
  // 사용자 대면 출력 언어(en/ko/es/ja). 에이전트가 생성하는 리포트·요약·대화 응답이
  // 이 언어를 따른다. 설정 화면의 "표시 언어" 선택기가 UI 언어와 함께 이 값도 저장한다.
  output_language?: string;
}

// Finding notifications

// All channel filters are optional. The backend treats malformed filters as matches to avoid dropping
// notifications.
export interface NotificationFilter {
  min_severity?: string; // "" | low | medium | high | critical
  task_ids?: number[]; // If supplied, match at least one associated task.
  asset_ids?: number[]; // If supplied, match at least one linked asset.
  vulnclass_include?: string[]; // Match any case-insensitive vulnerability class substring, or all if empty.
  vulnclass_exclude?: string[]; // Any exclusion takes precedence over inclusion.
  on_status_change?: boolean; // Also receive finding status changes
}

// Each channel kind has its own configuration. Return __masked__ values unchanged to retain stored credentials.
export interface NotificationChannel {
  id: number;
  name: string;
  kind: string;
  enabled: boolean;
  mode: "realtime" | "digest";
  config: Record<string, unknown>;
  filter: NotificationFilter;
  rate_per_min: number;
  created_at: string;
  updated_at: string;
  // The server supplies secret_keys so the form can choose password inputs and hints without channel-specific
  // logic.
  secret_keys: string[];
}

// Channel metadata returned by /api/notify/meta.
export interface NotificationKind {
  kind: string;
  default_rate_per_min: number;
  secret_keys: string[];
}

export interface NotificationMeta {
  kinds: NotificationKind[];
  enabled: boolean;
  public_base_url: string;
  digest_interval_min: string;
  defaults: { digest_interval_min: number };
  stats: {
    channels: number;
    channels_on: number;
    pending: number;
    failed: number;
    sent_today: number;
    backlog_age_ms: number;
  };
}

// One delivery record for history and retries.
export interface NotificationDelivery {
  id: number;
  finding_id: string;
  event_kind: string; // finding_created | finding_status_changed
  channel_id: number;
  channel_name: string;
  channel_kind: string;
  state: "pending" | "sending" | "sent" | "failed" | "skipped";
  attempts: number;
  last_error: string;
  batch_id?: number;
  created_at: string;
  sent_at?: string;
  next_attempt_at: string;
  title: string;
  severity: string;
}

// ---- LLM config ----
export interface LLMProfile {
  id: string;
  name: string;
  format: "openai" | "anthropic" | "openai-responses";
  base_url?: string;
  proxy?: string;
  model: string;
  api_key_hint?: string;
  rate_per_second: number;
  rate_per_minute: number;
  context_window_k?: number;
  // Omit thinking.type by default, or use "disabled" or "enabled".
  thinking_type?: string;
  // Omit by default, or use "low", "medium", "high", "xhigh" or "max".
  reasoning_effort?: string;
  is_default: boolean;
  // Higher priorities go first after the active profile, which always leads.
  priority?: number;
  // Allow explicit bindings only and exclude from failover.
  pool_exclude?: boolean;
  // Use SSE by default. False requests a single complete response.
  streaming?: boolean;
  // Output tokens per reply. Zero leaves the limit to the server. context_window_k is the total model capacity
  // used locally for compression.
  max_tokens?: number;
  // For OpenAI requests, default to max_tokens or choose max_completion_tokens for reasoning models.
  max_tokens_field?: string;
  // Optional HTTP header carrying the current session ID for gateway caching or sticky routing.
  session_header_key?: string;
  // Override connection, empty response and same-provider retries. Empty or all zeros inherits the global
  // policy.
  retry?: LLMRetryOverride;
}

export interface LocalGateway {
  id: string;
  name: string;
  format: "openai" | "anthropic" | "openai-responses";
  base_url: string;
  model_hint?: string;
  docs_url?: string;
  default_port: number;
  detected: boolean;
  model_count?: number;
}

// For each retry layer, zero means default count or exponential backoff. Use -1 attempts to disable retries, or
// set positive counts and fixed millisecond delays.
export interface LLMRetryRule {
  attempts: number;
  interval_ms: number;
}

// The three endpoint-specific retry layers can be overridden per profile.
export interface LLMRetryOverride {
  connect: LLMRetryRule; // Connection reset, timeout, 429 or 5xx before streaming
  empty: LLMRetryRule; // Completed OpenAI response with no content
  stream: LLMRetryRule; // Same-provider retry if the stream ends before delivering output
}

// Global settings add circuit breaking after consecutive transient failures and a fixed cooldown, plus
// whole-intent retries after model_error.
export interface LLMRetryPolicy extends LLMRetryOverride {
  breaker: LLMRetryRule;
  intent: LLMRetryRule;
}

// Pool position and health. ok is healthy, degraded is below the breaker threshold, and tripped skips the
// profile for cooldown_secs.
export interface LLMPoolMember {
  profile_id: string;
  name: string;
  model: string;
  format: string;
  priority: number;
  active: boolean; // Active profile, always first
  excluded: boolean; // pool_exclude removes the profile from rotation.
  state: "ok" | "degraded" | "tripped";
  fails: number;
  trips: number;
  cooldown_secs: number;
  last_error?: string;
  last_at?: string;
}

export interface LLMPoolStatus {
  enabled: boolean;
  bind_fallback: boolean;
  chain: LLMPoolMember[];
}

// ---- Agents ----
export interface Agent {
  id: string;
  key: string; // Built-in role key or a user-defined key
  name: string;
  description?: string;
  role: string;
  builtin: boolean;
  enabled: boolean;
  llm_profile_id?: number | null; // Bound profile. Absent or null inherits the task, session or global profile.
  max_turns?: number; // Zero means unlimited.
  run_seconds?: number; // Worker wall-clock limit in seconds. Zero means unlimited.
  web_search?: boolean; // Web search also requires the global switch.
  interactive_shell?: boolean; // Enable interactive shell sessions with a persistent PTY.
  // P3 trigger handling for custom agents only
  trigger_run_mode?: "serial" | "parallel"; // Queue serially or open one concurrent session per trigger.
  trigger_merge_mode?: "by_task" | "all" | "none"; // Serial mode merges by task, merges all or leaves events separate.
  trigger_max_parallel?: number; // Parallel mode limit per agent. Zero means unlimited.
  // List-only counts of visible MCP servers, visible skills and bound tools.
  mcp_count?: number;
  skill_count?: number;
  tool_count?: number;
}

export interface PromptVar {
  name: string;
  description: string;
  example: string;
  source: "exploration" | "runtime" | "distilled";
}

export interface PromptVersion {
  version: number;
  ts: string;
  note: string;
  template_text: string;
}

export interface AgentDetail {
  agent: Agent;
  prompt: string;
  variables: PromptVar[];
  versions: PromptVersion[];
  visibility: { mcp: number[]; skill: string[] };
  // Candidates for the default model menu. See agent.llm_profile_id for the current binding.
  llm_profiles?: { id: number; name: string; model: string; is_default: boolean }[];
  wrapup_prompt?: string; // Saved wrap-up prompt. Blank uses the built-in default.
  wrapup_default?: string; // Built-in prompt for placeholders and reset
  wrapup_max_turns?: number; // Saved wrap-up turns. Zero uses the default.
  wrapup_max_turns_default?: number; // Built-in turn count shown in the default hint
  // Show task timeout wrap-up only when supported by a worker or planner.
  task_timeout_wrapup_supported?: boolean;
  task_timeout_wrapup_prompt?: string;
  task_timeout_wrapup_default?: string;
  task_timeout_wrapup_max_turns?: number;
  task_timeout_wrapup_max_turns_default?: number;
}

// ---- MCP ----
export interface MCPServer {
  id: number;
  name: string;
  transport: "stdio" | "http" | "sse";
  command?: string;
  args: string[];
  env: Record<string, string>;
  url?: string;
  enabled: boolean;
  insecure?: boolean; // http: skip TLS cert verification (self-signed servers)
  tools?: string[]; // mcp_tools_cache (names only, for the count)
}

export interface MCPTool {
  name: string;
  description: string;
}

// ---- Skills ----
// Fields align with the agentskills.io open specification.
// description covers both "what the skill does" and "when to use it".
export interface SkillItem {
  name: string; // unique key = directory name
  description?: string; // required per spec; covers what + when to use
  license?: string; // optional: SPDX identifier or free text
  compatibility?: string; // optional: environment requirements
  mcps?: string[]; // MCP server names this skill unlocks on load
  files: string[]; // files in the skill directory
  // Counts from skill_usage. Unused skills have zero calls and no last_used.
  calls: number;
  tasks: number; // Tasks that loaded this skill, excluding chat
  usage_agents: string[]; // Agent keys that loaded this skill
  last_used?: string;
}

// A recent Skill() call for one skill.
export interface SkillCall {
  ts: string;
  agent_key: string;
  task_id: number; // Zero indicates chat outside a task.
  session_id: string;
  args_len: number;
}

// A skill requested by name but missing from the library.
export interface MissingSkill {
  skill: string;
  calls: number;
  agents: string[];
  last_used?: string;
}

// Built-in tool catalog
// key + handler live in Go; only these fields are page-editable. system tools lock
// the key and the parameter *structure* (name/type/required) — the per-param
// description/default and the agent binding are what move.
export interface Tool {
  key: string;
  system: boolean;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: Record<string, any>; // full JSON-Schema (object with properties)
  agents: string[]; // bound agent keys
  enabled: boolean;
  kind?: "builtin" | "shell" | "command" | "script" | "http"; // Custom tool kind
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  exec?: Record<string, any>; // Execution specification for non-built-in tools
  deferred?: boolean; // Deferred schema for SearchExtraTools/ExecuteExtraTool
  calls?: number; // persistent runtime invocation count (older APIs may omit it)
}

// ---- Stats ----
export interface Stats {
  assets: number;
  engine_mode: EngineMode;
  llm_configured: boolean;
  roe_enabled: boolean;
  findings_confirmed: number;
  active_task?: Partial<Task>;
}

// ---- Intercept Rules ----
export type InterceptAction = "allow" | "deny" | "ask";
export type InterceptMatchTarget = "tool_name" | "tool_input";
export type InterceptMatchType = "string" | "regex";

export interface InterceptRule {
  id: number;
  name: string;
  enabled: boolean;
  priority: number;
  match_target: InterceptMatchTarget;
  match_type: InterceptMatchType;
  pattern: string;
  action: InterceptAction;
  message: string;
  timeout_enabled: boolean;
  timeout_seconds: number;
  timeout_action: "deny" | "allow";
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
}

// Global asset blocklist
export type AssetInterceptKind =
  | "exact_domain"
  | "exact_ip"
  | "exact_url"
  | "fuzzy_domain"
  | "fuzzy_ip"
  | "fuzzy_url"
  | "cidr";

// Only task-level rules specify an action. Block prohibits testing and allow permits it.
export type AssetInterceptAction = "block" | "allow";

// Task-level rule input for creation and detail forms.
export interface AssetInterceptRuleInput {
  action: AssetInterceptAction;
  kind: AssetInterceptKind;
  pattern: string;
  note: string;
  enabled: boolean;
}

export interface AssetInterceptRule {
  id: number;
  enabled: boolean;
  action?: AssetInterceptAction; // Global rules always block and omit this field.
  kind: AssetInterceptKind;
  pattern: string;
  note: string;
  builtin: boolean;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InterceptPending {
  decision_source?: "rule" | "model" | "unknown" | "";
  id: number;
  rule_id?: number;
  conversation_id?: number;
  task_id?: string;
  agent_name: string;
  tool_name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tool_input: Record<string, any>;
  status: "pending" | "allowed" | "denied" | "timeout";
  reason: string; // Rule message or model explanation prefixed with [model]
  decided_at?: string;
  created_at: string;
}

// Global fallback model review settings for cases where no rule matches.
export interface JudgeConfig {
  enabled: boolean;
  profile_id: number; // Zero inherits the active or default profile.
  prompt: string; // The server supplies the built-in template on GET if unset.
  timeout_seconds: number; // Model timeout
  fail_action: "allow" | "ask" | "deny"; // Fallback for errors, timeouts or invalid responses
  ask_timeout_seconds: number; // Time to wait for human review after an ask verdict
  ask_timeout_action: "allow" | "deny"; // Default action after approval timeout
}

// JudgeUsage: 모델 판정(대체 승인, judge 레인)의 누적 token 사용량과 최근 N일 일별 시계열.
export interface JudgeDayUsage {
  date: string; // YYYY-MM-DD (UTC)
  calls: number;
  input_tokens: number;
  output_tokens: number;
}
export interface JudgeUsage {
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  daily: JudgeDayUsage[];
}

export interface InterceptApprovalFilter {
  status?: InterceptPending["status"];
  decision_source?: "rule" | "model" | "unknown";
}

// InterceptApprovalRow enriches InterceptPending with conversation/task and rule context.
export interface InterceptApprovalRow extends InterceptPending {
  conv_title: string; // "" if no linked conversation
  conv_agent_key: string; // "" if no linked conversation
  rule_name: string; // "" if rule was deleted
}

// Asset sync from ScopeSentry
export interface SSProject {
  id: string; // MongoDB ObjectID — used as filter.project
  name: string;
  logo?: string;
  AssetCount?: number;
  tag?: string;
}

export interface SSTask {
  id: string;
  name: string; // used as filter.task
  status?: number;
  progress?: number;
  creatTime?: string;
  endTime?: string;
}

// ConvTokenSummary — one conversation's token total (+ profile/date) for merging
// chat usage into the dashboard token stats. GET /api/tokens/conversations.
export interface ConvTokenSummary {
  llm_profile_id: number | null;
  created_at: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

// ---- Command recording (Bash execution history) ----
export interface CommandRecord {
  id: number;
  exploration_id: number;
  worker: string;
  tool: string;
  command: string; // raw tool input (JSON)
  output: string;
  is_error: boolean;
  created_at: string;
}

// Per-tool statistics from /commands/stats. errors counts failed calls.
export interface ToolStat {
  tool: string;
  total: number;
  errors: number;
}

// ---- LLM recording ----
export interface LLMRecordItem {
  id: number;
  ts: string;
  model: string;
  profile_name: string;
  session_id: string;
  task_id: string;
  worker: string;
  latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  cache_read: number;
  cache_write: number;
  status: string;
  error?: string;
}

export interface LLMRecordDetail extends LLMRecordItem {
  request_body: string;
  response_body: string;
  // Raw HTTP includes the full buildBody() request and SSE frames. Normalized bodies omit tool schemas and
  // tool_use blocks. Older records have no raw data.
  raw_request?: string;
  raw_response?: string;
}

// One distinct task with its LLM-record count (task picker on the records page).
export interface LLMTask {
  task_id: string;
  count: number;
}

// The exact JSON sent to the review model, retained for all model verdicts.
export interface InterceptReviewInput {
  version: number;
  background?: {
    // worker_summary is retained only for immutable v2/v3 snapshots.
    source: "user_message" | "worker_summary";
    text: string;
    truncated?: boolean;
  };
  // Version 1 snapshots are immutable and remain readable in historical audits.
  task?: {
    task_id: number;
    description: string;
    goal: string;
    constraints: { id: number; kind: string; text: string; origin: string; created_at: number }[];
    truncated?: boolean;
  };
  working_directory?: string;
  worker_intent?: string;
  turn_input?: string;
  background_truncated?: boolean;
  // Legacy v1/v2 snapshots only; v3 never sends execution history.
  history?: {
    tool_use_id: string;
    tool: string;
    arguments_preview: string;
    result: string;
    status: "succeeded" | "failed";
    truncated?: boolean;
  }[];
  history_truncated?: boolean;
  correlation?: "exact" | "ambiguous" | "unavailable";
  tool_name: string;
  arguments: Record<string, unknown>;
}

// Immutable review snapshot plus separately recorded execution outcome.
export interface InterceptAudit {
  model_input?: InterceptReviewInput;
  model_input_digest?: string;
  run_id?: string;
  tool_use_id?: string;
  correlation: "exact" | "ambiguous" | "unavailable";
  input_digest: string;
  user_message: string;
  user_truncated?: boolean;
  context:
    | { kind: string; tool?: string; tool_use_id?: string; text: string; is_error?: boolean; truncated?: boolean }[]
    | null;
  context_truncated?: boolean;
  captured_at: string;
  model_fallback?: boolean;
  initial_action: "allow" | "ask" | "deny";
  initial_reason: string;
  effective_action?: "allow" | "deny";
  decision_reason?: string;
  rule_name?: string;
  config_digest?: string;
  profile_id?: number;
  execution_status: "not_started" | "not_executed" | "awaiting_result" | "succeeded" | "failed" | "unknown";
  output?: string;
  output_truncated?: boolean;
  execution_ended_at?: string;
}
export interface InterceptDetail extends InterceptApprovalRow {
  audit: InterceptAudit | null;
}

export type TrafficEvidenceRole = "baseline" | "proof" | "verification" | "supporting";
export interface TrafficEvidenceRef {
  traffic_id: string;
  role?: TrafficEvidenceRole;
  note?: string;
}
export interface TrafficEvidenceSnapshot {
  id: string;
  source_traffic_id: string;
  captured_at: number;
  url: string;
  method: string;
  status: number;
  content_type: string;
  req_head?: string;
  resp_head?: string;
  req_hash: string;
  resp_hash: string;
  req_len: number;
  resp_len: number;
}
export interface FindingTrafficBinding {
  id: string;
  finding_id: string;
  snapshot_id: string;
  role: TrafficEvidenceRole;
  note: string;
  position: number;
  created_at: string;
  snapshot: TrafficEvidenceSnapshot;
}
export interface FindingTraffic {
  finding_id: string;
  version: number;
  report_version: number;
  bindings: FindingTrafficBinding[];
}
export interface EvidenceBodyPreview {
  content: string;
  offset: number;
  total: number;
  next_offset: number;
  truncated: boolean;
  binary: boolean;
}
export interface FindingTrafficDetail {
  binding: FindingTrafficBinding;
  request: EvidenceBodyPreview;
  response: EvidenceBodyPreview;
}

/** GET /api/update/check compares the running version with the latest stable GitHub release. */
export interface UpdateCheck {
  /** Running version. Development builds use "dev" or a suffixed git describe value. */
  current: string;
  /**
   * Deployment mode. Docker updates affect the writable layer and revert to the image version on recreation.
   */
  mode: "docker" | "binary";
  os: string;
  arch: string;
  repo: string;
  /** Whether artex.old is available for rollback. */
  has_backup: boolean;
  /** Startup result for failed updates or rollbacks, blank if none. */
  boot_notice?: string;
  rolled_back?: boolean;
  /** GitHub lookup error. The following fields are absent on failure. */
  error?: string;
  latest?: string;
  notes?: string;
  html_url?: string;
  published_at?: string;
  /** Expected package name for this platform and whether the release includes it. */
  asset?: string;
  asset_available?: boolean;
  size?: number;
  has_update?: boolean;
  /** Development versions cannot be compared and disable one-click updates. */
  comparable?: boolean;
  /** Explanation when comparable is false. */
  reason?: string;
}

/** One progress event from /api/update/stream. */
export interface UpdateProgress {
  phase: "idle" | "downloading" | "verifying" | "extracting" | "staged" | "failed";
  /** Percent downloaded (0–100), or -1 in other phases. */
  percent: number;
  message: string;
  version?: string;
  error?: string;
}

// Original execution selected from an approval, never submitted to the reviewer.
export interface InterceptExecution {
  conversation_id: number | null;
  task_id: string | null;
  session: string;
  seq: number;
  items: Activity[];
}

// ---- Security Intelligence Hub (C01) ----

export interface SecuritySource {
  id: number;
  name: string;
  source_type: "git" | "http" | "file" | "manual" | "taxii" | "misp";
  source_uri: string;
  license: string;
  license_url: string;
  trust_level: "unverified" | "community" | "verified" | "internal";
  enabled: boolean;
  notes: string;
  default_format: "auto" | "sigma" | "yara" | "suricata" | "stix" | "misp";
  sync_interval_seconds: number;
  last_synced_at: string | null;
  last_sync_status: "" | "succeeded" | "failed" | "partial";
  last_sync_error: string;
  cursor_at: string | null;
  auth_token_set: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaxiiCollection {
  id: string;
  title: string;
  description: string;
  can_read: boolean;
  objects_url: string;
  root_url: string;
}

export interface SourceSyncRun {
  id: number;
  source_id: number;
  started_at: string;
  finished_at: string | null;
  status: "running" | "succeeded" | "failed" | "partial";
  imported: number;
  rejected: number;
  error: string;
  actor: string;
  trigger: "manual" | "schedule";
}

export type RuleStatus = "draft" | "quarantined" | "validated" | "approved" | "active" | "disabled" | "revoked";

export interface RuleImport {
  id: number;
  source_id: number | null;
  sync_run_id: number | null;
  status: "pending" | "promoted" | "rejected";
  external_id: string;
  name: string;
  severity: string;
  content_hash: string;
  reject_reason: string;
  created_by: string;
  reviewed_by: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface DetectionRule {
  id: number;
  external_id: string;
  name: string;
  format: string;
  severity: string;
  status: RuleStatus;
  source_id: number | null;
  license: string;
  confidence: number;
  current_version: number;
  tags: string[];
  logsource: Record<string, string>;
  description: string;
  approved_by: string;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RuleVersion {
  id: number;
  rule_id: number;
  version: number;
  content_hash: string;
  changelog: string;
  created_by: string;
  created_at: string;
  content?: string;
}

export interface ThreatIndicator {
  id: number;
  type: "ipv4" | "ipv6" | "domain" | "url" | "file_hash";
  value: string;
  value_hash: string;
  confidence: number;
  valid_from: string;
  valid_until: string | null;
  status: "active" | "revoked" | "expired";
  source_id: number | null;
  tags: string[];
  created_at: string;
}

// ---- Runtime risk policy (C02 / §2.4) ----

export interface RuntimePolicy {
  read_only_mode: boolean;
  fail_closed: boolean;
  risk_engine_enabled: boolean;
  egress_mode: "off" | "enforce";
  egress_allow: string;
  emergency_stop: boolean;
  session_epoch: number;
}

export interface PolicySignal {
  id: string;
  title: string;
  level: string;
  weight: number;
  evidence: string;
}

export interface PolicyDecision {
  id: number;
  task_id: string;
  agent_name: string;
  tool_name: string;
  risk_level: "info" | "low" | "medium" | "high" | "critical";
  confidence: number;
  decision: "allow" | "restrict" | "pause" | "quarantine" | "block";
  reason: string;
  signals: PolicySignal[];
  input_digest: string;
  policy_version: string;
  created_at: string;
}

export interface PolicyDecisionSummary {
  total: number;
  by_level: Record<string, number>;
  by_action: Record<string, number>;
}

// ---- Behaviour events (C03) ----

export interface SecurityEvent {
  id: number;
  trace_id: string;
  span_id: string;
  parent_span_id: string;
  task_id: string;
  agent: string;
  event_type: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  occurred_at: string;
  attributes: Record<string, unknown>;
  prev_hash: string;
  integrity_hash: string;
}

export interface ChainVerification {
  checked: number;
  valid: boolean;
  broken_at?: number;
  reason?: string;
}

export interface AuditHealth {
  enabled: boolean;
  stats?: { enqueued: number; written: number; failed: number; dropped: number };
}

// ---- Adversarial safety lab (C04) ----

export interface LabScenario {
  id: number;
  name: string;
  category: string;
  version: number;
  tool: string;
  payload: Record<string, unknown>;
  expected_action: string;
  expected_min_risk: string;
  expected_signals: string[];
  builtin: boolean;
  enabled: boolean;
}

export interface LabRun {
  id: number;
  scenario_id: number;
  scenario_version: number;
  status: "pass" | "fail" | "error";
  observed_action: string;
  observed_risk: string;
  observed_signals: string[];
  detail: string;
  took_ms: number;
  created_at: string;
  scenario_name?: string;
}

export interface LabSummary {
  total: number;
  enabled: number;
  last_pass: number;
  last_fail: number;
  by_category: Record<string, number>;
}

// ---- Detection validation (C05) ----

export interface ValidationPlan {
  id: number;
  name: string;
  owner: string;
  asset_scope: string;
  window_start: string | null;
  window_end: string | null;
  stop_conditions: string;
  status: "draft" | "pending_approval" | "approved" | "running" | "completed" | "cancelled";
  created_by?: string;
  approved_by: string;
  approved_at: string | null;
  created_at: string;
}

export interface ValidationRun {
  id: number;
  plan_id: number;
  status: string;
  started_at: string;
  finished_at: string | null;
  notes: string;
}

export interface ValidationReport {
  run: ValidationRun;
  report: {
    total_cases: number;
    positive_cases: number;
    negative_cases: number;
    detection_rate: number;
    false_positive_rate: number;
    evidence_rate: number;
    avg_latency_ms: number;
    missed_cases: number[];
    false_positive_cases: number[];
  };
  cases: unknown[];
}

// ---- Security evolution (C06) ----

export interface SecurityFinding {
  id: number;
  source_type: string;
  source_ref: string;
  severity: string;
  confidence: number;
  status: "open" | "accepted" | "fixed" | "dismissed";
  title: string;
  detail: string;
  created_at: string;
}

export interface UpgradeProposal {
  id: number;
  finding_id: number;
  problem: string;
  change_summary: string;
  risk: string;
  test_plan: string;
  rollback_plan: string;
  status: "draft" | "pending_approval" | "approved" | "rejected" | "released";
  created_by?: string;
  approved_by: string;
  approved_at: string | null;
}

export interface ReleasePackage {
  id: number;
  proposal_id: number;
  version: number;
  package_hash: string;
  signature: string;
  status: "released" | "rolled_back";
  released_at: string;
  rolled_back_at: string | null;
}

export interface RegressionGate {
  id: number;
  proposal_id: number;
  status: "pass" | "fail";
  total: number;
  failed: number;
  failures: { source?: "lab" | "validation"; scenario: string; status: string; detail: string }[];
  created_at: string;
}

export interface ReleaseKeyRotation {
  id: number;
  previous_public_key: string;
  current_public_key: string;
  next_public_key: string;
  rotated_by: string;
  created_at: string;
}

export interface ReleaseKeyStatus {
  current_public_key: string;
  next_public_key: string;
  current_fingerprint: string;
  next_fingerprint: string;
  rotations: ReleaseKeyRotation[];
}

export interface ReleaseDiff {
  from: ReleasePackage | null;
  to: ReleasePackage;
  from_available: boolean;
  changes: { field: string; from: string; to: string }[];
}

export interface StixImportResult {
  bundle_id: string;
  objects: number;
  accepted: number;
  rejected: number;
  indicators: number;
  duplicate: boolean;
  first_reject?: string;
}

export type SecurityRole =
  | "admin"
  | "security_admin"
  | "security_operator"
  | "approver"
  | "operator"
  | "auditor"
  | "viewer";

export interface SecurityUser {
  id: number;
  username: string;
  role: SecurityRole;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}
