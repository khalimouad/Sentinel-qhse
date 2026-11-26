const headers=['intitule','unite','objectif','sens','frequence','referentiel'];
function parseCsv(text){const rows=[];let row=[],value='',quoted=false,line=1,rowLine=1;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++;}else if(!quoted&&value.length===0)quoted=true;else if(quoted)quoted=false;else throw new Error(`Ligne ${line}: guillemet mal placé.`);}else if(c===';'&&!quoted){row.push(value.trim());value='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value.trim());if(row.some(cell=>cell!==''))rows.push({cells:row,line:rowLine});row=[];value='';line++;rowLine=line;}else{value+=c;if(c==='\n')line++;}}if(quoted)throw new Error(`Ligne ${rowLine}: guillemet non fermé.`);row.push(value.trim());if(row.some(cell=>cell!==''))rows.push({cells:row,line:rowLine});return rows;}
export function parseProcessIndicatorsCsv(text,ownerId){if(new TextEncoder().encode(text).length>1_000_000)throw new Error('Le fichier dépasse 1 Mo.');const rows=parseCsv(text.replace(/^\uFEFF/,''));if(!rows.length)throw new Error('Le fichier est vide.');if(rows[0].cells.map(x=>x.toLocaleLowerCase('fr')).join('|')!==headers.join('|'))throw new Error(`Colonnes requises : ${headers.join(';')}.`);const data=rows.slice(1);if(!data.length)throw new Error('Aucune ligne à importer.');if(data.length>500)throw new Error('500 indicateurs maximum par import.');return data.map(({cells:row,line})=>{if(row.length!==6)throw new Error(`Ligne ${line}: 6 colonnes sont requises.`);const [title,unit,target,directionRaw,frequencyRaw,standard]=row;const directions={'au_moins':'at_least','au_plus':'at_most','at_least':'at_least','at_most':'at_most'},frequencies={'mensuelle':'monthly','trimestrielle':'quarterly','annuelle':'annual','autre':'other','monthly':'monthly','quarterly':'quarterly','annual':'annual','other':'other'};const direction=directions[directionRaw.toLocaleLowerCase('fr')],frequency=frequencies[frequencyRaw.toLocaleLowerCase('fr')];if(!title||!unit||!(/^-?\d{1,14}(?:\.\d{1,4})?$/).test(target)||!direction||!frequency)throw new Error(`Ligne ${line}: valeur obligatoire ou format invalide.`);return {title,unit,target,direction,frequency,standard,ownerId};});}
export const processIndicatorsCsvHeader=headers.join(';');
export function exportCurrentProcessIndicatorsCsv(items){
 const cell=value=>{let text=String(value??'');if(/^[\t\r ]*[=+@-]/.test(text)&&!/^\s*-?\d+(?:\.\d+)?$/.test(text))text=`'${text}`;return `"${text.replaceAll('"','""')}"`;};
 const rows=[headers,...items.map(item=>[item.title,item.unit,item.target,item.direction,item.frequency,item.standard||''])];
 return `\uFEFF${rows.map(row=>row.map(cell).join(';')).join('\r\n')}\r\n`;
}
const historyColumns=[
 ['processCode','code_processus'],['processTitle','processus'],['siteName','site'],['indicatorId','id_indicateur'],['indicatorTitle','intitule_indicateur'],
 ['unit','unite'],['target','objectif'],['direction','sens'],['frequency','frequence'],['standard','referentiel'],['revisionNo','revision'],['supersedesId','revision_precedente'],
 ['ownerId','id_responsable'],['ownerName','responsable'],['createdBy','id_createur'],['createdAt','cree_le'],['measurementId','id_mesure'],['measuredOn','date_mesure'],
 ['measuredValue','valeur_mesuree'],['measurementNote','note_mesure'],['targetMet','objectif_atteint'],
];
export function exportProcessIndicatorHistoryCsv(items){
 const cell=value=>{let text=String(value??'');if(/^[\t\r ]*[=+@-]/.test(text)&&!/^\s*-?\d+(?:\.\d+)?$/.test(text))text=`'${text}`;return `"${text.replaceAll('"','""')}"`;};
 const rows=[historyColumns.map(([,label])=>label),...items.map(item=>historyColumns.map(([key])=>item[key]))];
 return `\uFEFF${rows.map(row=>row.map(cell).join(';')).join('\r\n')}\r\n`;
}
