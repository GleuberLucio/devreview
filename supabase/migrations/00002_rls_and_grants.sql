-- Segurança: RLS e permissões de acesso pela API

-- Protege as tabelas
alter table teams enable row level security;
alter table review_rules enable row level security;
alter table review_history enable row level security;
alter table adrs enable row level security;

-- Frontend (chave anônima): somente leitura
grant select on teams, review_rules, review_history, adrs to anon;
create policy "leitura publica" on teams for select to anon using (true);
create policy "leitura publica" on review_rules for select to anon using (true);
create policy "leitura publica" on review_history for select to anon using (true);
create policy "leitura publica" on adrs for select to anon using (true);

-- MCP Server (service_role): leitura e escrita
grant select, insert, update, delete
  on teams, review_rules, review_history, adrs to service_role;
