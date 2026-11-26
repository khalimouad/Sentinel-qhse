'use client';
import {useEffect,useState} from 'react';
import {api} from '../lib/use-workspace';
type IndicatorAlert={indicatorId:string;indicatorTitle:string;processId:string;processCode:string;processTitle:string;siteName:string;ownerId:string;ownerName:string|null;frequency:string;baselineOn:string;dueOn:string};
const frequencies:Record<string,string>={monthly:'mensuelle',quarterly:'trimestrielle',annual:'annuelle'};
export default function ProcessIndicatorAlerts({tenant,siteId,onOpen}:{tenant:string;siteId?:string;onOpen:(processId:string)=>void}){
 const [items,setItems]=useState<IndicatorAlert[]>([]),[error,setError]=useState(''),[total,setTotal]=useState(0),[page,setPage]=useState(0);
 const [hasMore,setHasMore]=useState(false);
 useEffect(()=>setPage(0),[siteId]);
 useEffect(()=>{const c=new AbortController();const params=new URLSearchParams({limit:'25',offset:String(page*25)});if(siteId)params.set('siteId',siteId);void api<{items:IndicatorAlert[];total:number;hasMore:boolean}>(`processes/indicator-alerts?${params}`,tenant,{signal:c.signal}).then(data=>{if(!c.signal.aborted){setItems(data.items);setTotal(data.total);setHasMore(data.hasMore);if(page>0&&page*25>=data.total)setPage(Math.max(0,Math.ceil(data.total/25)-1));}}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Alertes indisponibles.');});return()=>c.abort();},[tenant,siteId,page]);
 if(error)return <p className="document-error" role="alert">{error}</p>;
 if(!items.length&&total===0)return null;
 return <section className="panel" aria-label="Échéances des indicateurs"><h2>Mesures d’indicateurs à actualiser</h2><p>{total} indicateur(s) à actualiser. Échéance calculée selon la fréquence saisie, à partir de la dernière mesure ou de la création de l’indicateur. Les indicateurs à fréquence « autre » nécessitent un suivi manuel.</p>{items.length?<ul>{items.map(item=><li key={item.indicatorId}><b>{item.processCode} · {item.processTitle}</b> — {item.indicatorTitle} · mesure attendue le {item.dueOn} · responsable : {item.ownerName||'membre habilité'} <button type="button" className="button button-outline" onClick={()=>onOpen(item.processId)}>Ouvrir le processus</button></li>)}</ul>:<p>Aucune échéance sur cette page.</p>}<div className="pagination"><span>Page {page+1} sur {Math.max(1,Math.ceil(total/25))}</span><button type="button" className="button button-outline" disabled={page===0} onClick={()=>setPage(value=>value-1)}>Précédent</button><button type="button" className="button button-outline" disabled={!hasMore} onClick={()=>setPage(value=>value+1)}>Suivant</button></div></section>;
}
