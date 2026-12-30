-- Raise the daily news and thumbnail budget to $1.00.

update public.website_settings
set news_daily_budget_usd = 1.00,
    updated_at = now()
where tenant_id = 'a0000000-0000-4000-8000-000000000001';

alter table public.website_settings
  alter column news_daily_budget_usd set default 1.00;
