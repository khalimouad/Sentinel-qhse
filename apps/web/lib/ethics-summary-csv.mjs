// Neutralize spreadsheet formulas even when a cell starts with whitespace/control characters.
function cell(value){let text=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/u.test(text))text=`'${text}`;return `"${text.replaceAll('"','""')}"`;}
export function ethicsSummaryCsv(summary,siteName,from,to){
 const rows=[
  ['Tiers','Total',summary.thirdParties.total],['Tiers','Avec évaluation',summary.thirdParties.withAssessment],['Tiers','Sans évaluation',summary.thirdParties.withoutAssessment],['Tiers','Risque élevé',summary.thirdParties.highRisk],
  ['Évaluations','Total',summary.assessments.total],['Évaluations','Sans décision',summary.assessments.awaitingDecision],['Évaluations','Revue dépassée',summary.assessments.overdueReview],
  ['Déclarations','Cadeaux et invitations',summary.declarations.gifts],['Déclarations','Conflits d’intérêts',summary.declarations.conflicts],['Déclarations','Dons et parrainages',summary.declarations.donations],['Déclarations','Sans décision',summary.declarations.awaitingDecision],
  ['Contrôles','Total',summary.controls.total],['Contrôles','Essais planifiés',summary.controls.plannedTests],['Contrôles','Essais en retard',summary.controls.overdueTests],['Contrôles','Essais terminés',summary.controls.completedTests],['Contrôles','Essais partiels ou non efficaces',summary.controls.nonEffectiveTests],['Contrôles','Actions correctives ouvertes',summary.controls.openActions],
 ];
 const header=['Périmètre','Catégorie','Indicateur','Valeur','Du','Au','Arrêté au (UTC)'];
 return '\ufeff'+[header,...rows.map(([category,metric,value])=>[siteName||'Tous les sites',category,metric,value,from||'',to||'',summary.asOf])].map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
