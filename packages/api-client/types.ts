export type SubscriptionTier = 'free' | 'hobby' | 'pro' | 'enterprise' | 'admin' | string

export type ReportType = 'RR' | 'BR' | 'KA'
export type EntityType = 'CONSOLIDATED' | 'PARENT'
export type PeriodType = 'year' | 'quarter' | 'ttm' | 'all'
export type SortOrder = 'asc' | 'desc'
export type TransactionType = 'BUY' | 'SELL' | 'GRANT' | 'EXERCISE' | 'OTHER'

export interface Pagination {
  total: number
  limit: number
  offset: number
  has_more?: boolean
}

export interface DataDelayMeta {
  data_delay_days: number
  data_cutoff: string | null
  note?: string
}

export interface ResponseMetaHeaders {
  isSandbox: boolean
  rateLimitLimit: number | null
  rateLimitRemaining: number | null
  rateLimitReset: string | null
  dataDelayDays: number | null
  dataCutoff: string | null
  reportCount: number | null
  status: number
  raw: Record<string, string>
}

export interface ApiResult<T> {
  data: T
  metaHeaders: ResponseMetaHeaders
  endpoint: string
  url: string
}

export interface ApiSnippets {
  curl: string
  typescript: string
  mcpTool: string
}

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export interface Company {
  id: string
  isin: string | null
  name: string
  ticker: string
  sector: string | null
  market: string | null
  is_active: boolean
  delisted_at: string | null
  shares_outstanding: number | null
  country: string
  has_reports: boolean
  report_count: number
}

export interface CompanyAlias {
  type: string
  value: string
  valid_until: string | null
}

export interface CompanyDetail extends Omit<Company, 'has_reports' | 'report_count'> {
  has_reports?: boolean
  report_count?: number
  aliases: CompanyAlias[]
}

export interface CompaniesResponse {
  data: Company[]
  total: number
  limit: number
  offset: number
  pagination: Pagination
  warning?: string
}

export interface ListCompaniesParams {
  search?: string
  ticker?: string
  isin?: string
  sector?: string
  market?: string
  country?: string
  include_mtf?: boolean
  include_delisted?: boolean
  /** Passed to query string; note that callers may also filter `!is_active` locally. */
  only_delisted?: boolean
  limit?: number
  offset?: number
  page?: number
}

// ---------------------------------------------------------------------------
// Financial Reports
// ---------------------------------------------------------------------------

export interface FinancialReport {
  id?: string
  company_id?: string
  period: string
  period_months?: number | null
  report_date: string
  published_at?: string | null
  parsed_at?: string | null
  report_type?: ReportType | string
  entity_type: EntityType | string
  currency: string
  source_is_ytd?: boolean | null
  downloaded_url?: string | null

  // Income Statement (RR)
  revenue?: number | null
  cogs?: number | null
  gross_profit?: number | null
  other_operating_income?: number | null
  other_operating_expenses?: number | null
  other_operating_items?: number | null
  selling_expenses?: number | null
  administrative_expenses?: number | null
  rd_expenses?: number | null
  personnel_expenses?: number | null
  capitalised_work?: number | null
  depreciation_and_amortization?: number | null
  ebitda?: number | null
  operating_income?: number | null
  adjusted_operating_income?: number | null
  items_affecting_comparability?: number | null
  share_of_profit_in_associates?: number | null
  financial_items?: number | null
  finance_income?: number | null
  finance_costs?: number | null
  interest_income?: number | null
  interest_expense?: number | null
  other_financial_items?: number | null
  pre_tax_income?: number | null
  appropriations?: number | null
  tax?: number | null
  result_from_discontinued_operations?: number | null
  net_income?: number | null
  net_income_non_controlling_interests?: number | null
  eps?: number | null
  eps_diluted?: number | null
  dividends_per_share?: number | null
  shares_outstanding?: number | null
  shares_outstanding_average?: number | null

  // Balance Sheet (BR)
  goodwill?: number | null
  intangible_assets?: number | null
  property_plant_equipment?: number | null
  right_of_use_assets?: number | null
  financial_assets?: number | null
  long_term_investments?: number | null
  deferred_tax_assets?: number | null
  other_non_current_assets?: number | null
  total_non_current_assets?: number | null
  inventory?: number | null
  accounts_receivable?: number | null
  other_current_assets?: number | null
  cash_and_equivalents?: number | null
  total_current_assets?: number | null
  total_assets?: number | null
  share_capital?: number | null
  additional_paid_in_capital?: number | null
  retained_earnings?: number | null
  other_equity?: number | null
  equity_non_controlling_interests?: number | null
  total_equity?: number | null
  long_term_debt?: number | null
  lease_liabilities_non_current?: number | null
  pension_liabilities?: number | null
  deferred_tax_liabilities?: number | null
  provisions_non_current?: number | null
  contract_liabilities_non_current?: number | null
  other_non_current_liabilities?: number | null
  total_non_current_liabilities?: number | null
  short_term_debt?: number | null
  lease_liabilities_current?: number | null
  accounts_payable?: number | null
  current_tax_liabilities?: number | null
  accrued_expenses?: number | null
  provisions_current?: number | null
  contract_liabilities_current?: number | null
  other_current_liabilities?: number | null
  total_current_liabilities?: number | null
  total_liabilities?: number | null
  total_equity_and_liabilities?: number | null

  // Cash Flow Statement (KA)
  ka_depreciation_amortization?: number | null
  ka_non_cash_adjustments?: number | null
  change_in_inventory?: number | null
  change_in_receivables?: number | null
  change_in_payables?: number | null
  change_in_working_capital_total?: number | null
  interest_received_cf?: number | null
  interest_paid_cf?: number | null
  paid_income_tax?: number | null
  operating_cash_flow?: number | null
  capex?: number | null
  intangible_asset_investments?: number | null
  financial_asset_investments?: number | null
  acquisition_of_subsidiaries?: number | null
  sale_of_assets?: number | null
  investing_cash_flow?: number | null
  debt_issuance?: number | null
  debt_repayment?: number | null
  lease_payments?: number | null
  share_issue_buyback?: number | null
  dividends_paid?: number | null
  financing_cash_flow?: number | null
  cash_flow_from_discontinued_operations?: number | null
  exchange_rate_effect?: number | null
  net_cash_flow?: number | null
  free_cash_flow?: number | null

  company?: {
    id: string
    name: string
    ticker: string
    isin: string | null
  }
  [key: string]: unknown
}

export interface CompanyReportsResponse {
  data: FinancialReport[]
  total: number
  limit: number
  offset: number
  pagination: Pagination
  meta: DataDelayMeta
}

export interface BulkReportsResponse {
  data: FinancialReport[]
  pagination: Pagination
  meta: DataDelayMeta
}

export interface ListBulkReportsParams {
  report_type?: ReportType
  entity_type?: EntityType
  period_type?: PeriodType
  from_year?: number
  to_year?: number
  from?: string
  to?: string
  since?: string
  limit?: number
  offset?: number
  sort?: 'report_date' | 'created_at' | 'period'
  order?: SortOrder
}

export interface ListCompanyReportsParams {
  report_type?: ReportType
  entity_type?: EntityType
  period_type?: PeriodType
  from_year?: number
  to_year?: number
  merge?: boolean
  limit?: number
  offset?: number
  sort?: 'report_date' | 'period'
  order?: SortOrder
}

// ---------------------------------------------------------------------------
// Fund Ownership (per company)
// ---------------------------------------------------------------------------

export interface FundOwnershipItem {
  fund_id: string
  isin: string
  fund_name: string
  manager_name: string
  category: string | null
  aum_sek: number | null
  estimated_position_value_sek: number | null
  holding_name: string
  holding_isin: string | null
  weight_percent: number
  report_date: string
  currency: string
  latest_nav: number | null
  latest_nav_date: string | null
}

export interface FundOwnershipSummary {
  total_funds: number
  average_weight_percent: number
  max_weight_percent: number
  estimated_total_value_sek: number | null
}

export interface CompanyFundOwnershipResponse {
  company: {
    id: string
    name: string
    ticker: string
    isin: string | null
    market: string | null
  }
  summary: FundOwnershipSummary
  data: FundOwnershipItem[]
  pagination: Pagination
  meta: DataDelayMeta
}

export interface ListCompanyFundOwnershipParams {
  limit?: number
  offset?: number
  order?: SortOrder
  report_date?: string
}

// ---------------------------------------------------------------------------
// Insider Transactions
// ---------------------------------------------------------------------------

export interface InsiderTransaction {
  id: string
  company_id: string
  publication_date: string | null
  transaction_date: string
  pdmr_name: string | null
  pdmr_role: string | null
  related_party: string | null
  is_related_party: boolean
  related_party_name: string | null
  transaction_type: TransactionType | string
  details: string | null
  instrument: string | null
  isin: string | null
  quantity: number | null
  price: number | null
  currency: string | null
  total_value: number | null
  status: string | null
  source: string | null
  // Present on global /api/v1/insider-transactions
  ticker?: string | null
  company_name?: string | null
  company_isin?: string | null
  market?: string | null
}

export interface InsiderTransactionsResponse {
  data: InsiderTransaction[]
  pagination: Pagination
  meta: DataDelayMeta & {
    from?: string | null
    to?: string | null
    from_date?: string | null
    to_date?: string | null
    published_from?: string | null
    published_to?: string | null
    order_by?: string
  }
}

export interface ListInsiderTransactionsParams {
  limit?: number
  offset?: number
  from?: string
  to?: string
  published_from?: string
  published_to?: string
  order_by?: 'transaction_date' | 'publication_date'
  transaction_type?: TransactionType
}

export interface ListCompanyInsiderTransactionsParams {
  limit?: number
  offset?: number
  from?: string
  to?: string
  transaction_type?: TransactionType
  role?: string
}

// ---------------------------------------------------------------------------
// Short Positions
// ---------------------------------------------------------------------------

export interface CompanyShortPosition {
  id: string
  company_id: string
  holder_name: string
  issuer_name: string | null
  isin: string | null
  percentage: number
  position_date: string
  is_active: boolean
}

export interface CompanyShortPositionsResponse {
  data: CompanyShortPosition[]
  pagination: Pagination
  meta: DataDelayMeta
}

export interface ListCompanyShortPositionsParams {
  limit?: number
  offset?: number
  is_active?: boolean
  from?: string
  to?: string
}

export interface ShortPositionHolderSummary {
  holder_name: string
  percentage: number
  position_date: string
}

export interface ShortPositionOverview {
  company: {
    id: string
    name: string
    ticker: string
    isin: string | null
    market: string | null
  }
  total_short_percentage: number
  active_positions_count: number
  positions: ShortPositionHolderSummary[]
}

export interface ShortPositionsOverviewResponse {
  data: ShortPositionOverview[]
  pagination: Pagination
  meta: DataDelayMeta
}

export interface ListShortPositionsParams {
  limit?: number
  offset?: number
  min_percentage?: number
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

export interface CalendarEvent {
  id: string
  company_id: string
  ticker: string | null
  company_name: string | null
  isin: string | null
  market: string | null
  event_type: string
  event_date: string
  period: string | null
  is_confirmed: boolean | null
  extra_data: Record<string, unknown> | null
}

export interface CalendarResponse {
  data: CalendarEvent[]
  pagination: Pagination
  meta: {
    from: string
    to: string
    from_date: string
    to_date: string
    event_type: string | null
    market: string | null
    order: SortOrder
  }
}

export interface ListCalendarParams {
  from?: string
  to?: string
  event_type?: string
  market?: string
  order?: SortOrder
  limit?: number
  offset?: number
}

export interface CompanyCalendarEvent {
  id: string
  event_type: string
  event_date: string
  period: string | null
  is_confirmed: boolean | null
  extra_data: Record<string, unknown> | null
}

export interface CompanyCalendarResponse {
  company: {
    id: string
    name: string
    ticker: string
    isin: string | null
    market: string | null
  }
  data: CompanyCalendarEvent[]
  total: number
}

export interface ListCompanyCalendarParams {
  status?: 'upcoming' | 'past' | 'all'
  event_type?: string
  order?: SortOrder
}

// ---------------------------------------------------------------------------
// Funds
// ---------------------------------------------------------------------------

export interface Fund {
  id: string
  isin: string
  name: string
  manager_name: string
  category: string | null
  total_fee_percent: number | null
  mgmt_fee_percent: number | null
  return_1m: number | null
  return_3m: number | null
  return_6m: number | null
  return_ytd: number | null
  return_1y: number | null
  return_3y: number | null
  return_5y_avg: number | null
  latest_nav: number | null
  latest_nav_date: string | null
  kid_url: string | null
  ppm_id: string | null
  fi_institutnummer: string | null
  aum_sek: number | null
  benchmark_index: string | null
  active_risk: number | null
  std_dev_24m: number | null
  holdings_report_date: string | null
  data_source: string | null
  currency: string
  is_active: boolean
}

export interface FundDetail extends Fund {
  data_delay_days?: number
  data_cutoff?: string | null
  _delay_note?: string
}

export interface FundsResponse {
  data: Fund[]
  pagination: Pagination
  meta: DataDelayMeta
}

export interface ListFundsParams {
  query?: string
  search?: string
  isin?: string
  category?: string
  manager?: string
  include_inactive?: boolean
  has_nav?: boolean
  limit?: number
  offset?: number
  page?: number
  order_by?:
    | 'name'
    | 'manager_name'
    | 'category'
    | 'total_fee_percent'
    | 'return_1m'
    | 'return_3m'
    | 'return_6m'
    | 'return_ytd'
    | 'return_1y'
    | 'return_3y'
    | 'return_5y_avg'
    | 'latest_nav'
    | 'latest_nav_date'
    | 'aum_sek'
  order?: SortOrder
}

export interface FundHolding {
  id: string
  holding_name: string
  holding_isin: string | null
  weight_percent: number
  report_date: string
  companies: {
    id: string
    name: string
    ticker: string
    isin: string | null
    market: string | null
  } | null
}

export interface FundHoldingsResponse {
  fund_id: string
  isin: string
  name: string
  report_date: string | null
  holdings: FundHolding[]
}

export interface FundNavPoint {
  date: string
  nav: number
  currency: string
}

export interface FundNavResponse {
  fund_id: string
  isin: string
  name: string
  currency: string
  data: FundNavPoint[]
  pagination: {
    total: number
    limit: number
    from: string | null
    to: string | null
  }
  meta: DataDelayMeta
}

export interface ListFundNavParams {
  from?: string
  to?: string
  order?: SortOrder
  limit?: number
}

// ---------------------------------------------------------------------------
// Test / Key Info
// ---------------------------------------------------------------------------

export interface TestEndpointUsage {
  plan_type: string
  tier: SubscriptionTier
  is_lifetime: boolean
  limit: number
  used: number
  remaining: number
  usage_30d: number
  monthly_limit: number
  reset_at: string | null
  burst_limit: number
  data_delay_days: number
  data_cutoff: string | null
  free_tier_usage?: number | null
  usage_today?: number
  daily_limit?: number | null
}

export interface TestEndpointResponse {
  success: boolean
  message: string
  userId: string
  tier: SubscriptionTier
  usage: TestEndpointUsage
}
