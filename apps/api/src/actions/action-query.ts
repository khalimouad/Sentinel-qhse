export const actionColumns = `a.id,CASE WHEN a.hls_diagnostic_clause_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.hls_diagnostic_clauses visible_clause WHERE visible_clause.tenant_id=a.tenant_id AND visible_clause.id=a.hls_diagnostic_clause_id) THEN 'Action de traitement du diagnostic HLS' ELSE a.title END AS title,
  CASE WHEN a.hls_diagnostic_clause_id IS NULL THEN a.origin ELSE 'Diagnostic HLS' END AS origin,a.site_id AS "siteId",s.name AS "siteName",a.owner_id AS "ownerId",
  u.name AS "ownerName",a.priority,a.status,to_char(a.due_date,'YYYY-MM-DD') AS "dueDate",a.version,
  a.report_id AS "reportId",a.risk_id AS "riskId",a.obligation_id AS "obligationId",a.control_test_id AS "controlTestId",
  CASE WHEN EXISTS(SELECT 1 FROM app.hls_diagnostic_clauses visible_clause WHERE visible_clause.tenant_id=a.tenant_id AND visible_clause.id=a.hls_diagnostic_clause_id) THEN a.hls_diagnostic_clause_id END AS "hlsDiagnosticClauseId",
  (SELECT c.clause_ref FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=a.tenant_id AND c.id=a.hls_diagnostic_clause_id) AS "hlsDiagnosticClauseRef",
  (SELECT c.title FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=a.tenant_id AND c.id=a.hls_diagnostic_clause_id) AS "hlsDiagnosticClauseTitle",
  (SELECT d.standard_title FROM app.hls_diagnostics d JOIN app.hls_diagnostic_clauses c ON c.tenant_id=d.tenant_id AND c.diagnostic_id=d.id WHERE d.tenant_id=a.tenant_id AND c.id=a.hls_diagnostic_clause_id) AS "hlsDiagnosticStandardTitle",
  a.ethics_record_id AS "ethicsRecordId",a.ethics_due_diligence_id AS "ethicsDueDiligenceId",a.food_safety_source_kind AS "foodSafetySourceKind",a.food_safety_source_id AS "foodSafetySourceId",a.created_at AS "createdAt",a.updated_at AS "updatedAt"`;
export const actionJoins = 'FROM app.actions a JOIN app.sites s ON s.id=a.site_id JOIN identity.list_members($1) u ON u.id=a.owner_id';
