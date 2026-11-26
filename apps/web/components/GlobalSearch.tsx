'use client';
import { useEffect,useRef,useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Activity,BookOpenCheck,ClipboardCheck,FileText,Search,X } from 'lucide-react';
import type { GlobalSearchItem,GlobalSearchResponse,WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';

const kindLabel={action:'Action',report:'Incident / NC',audit:'Audit',document:'Document'} as const;
const kindIcon={action:Activity,report:Activity,audit:ClipboardCheck,document:FileText} as const;
export default function GlobalSearch({context,siteName,onSelect}:{context:WorkspaceContext|null;siteName:string;onSelect:(item:GlobalSearchItem)=>void}){
  const [query,setQuery]=useState('');
  const [items,setItems]=useState<GlobalSearchItem[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(0);
  const input=useRef<HTMLInputElement>(null);
  const siteId=context?.sites.find(site=>site.name===siteName)?.id;
  useEffect(()=>{
    const shortcut=(event:globalThis.KeyboardEvent)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();input.current?.focus();input.current?.select();setOpen(true);}};
    document.addEventListener('keydown',shortcut);return()=>document.removeEventListener('keydown',shortcut);
  },[]);
  useEffect(()=>{
    const q=query.trim();setItems([]);setError('');setActive(0);
    if(!context||q.length<2){setLoading(false);return;}
    const controller=new AbortController();setLoading(true);
    const timer=window.setTimeout(()=>{
      const params=new URLSearchParams({q});if(siteId)params.set('siteId',siteId);
      void api<GlobalSearchResponse>(`search?${params}`,context.tenant.id,{signal:controller.signal})
        .then(result=>{if(!controller.signal.aborted)setItems(result.items);})
        .catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'La recherche est momentanément indisponible.');})
        .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    },180);
    return()=>{window.clearTimeout(timer);controller.abort();};
  },[query,context?.tenant.id,siteId]);
  const choose=(item:GlobalSearchItem)=>{onSelect(item);setOpen(false);setQuery('');input.current?.blur();};
  const onKeyDown=(event:ReactKeyboardEvent<HTMLInputElement>)=>{
    if(event.key==='Escape'){setOpen(false);input.current?.blur();}
    else if(event.key==='ArrowDown'&&items.length){event.preventDefault();setActive(index=>(index+1)%items.length);}
    else if(event.key==='ArrowUp'&&items.length){event.preventDefault();setActive(index=>(index-1+items.length)%items.length);}
    else if(event.key==='Enter'&&items[active]){event.preventDefault();choose(items[active]);}
  };
  const status=loading?'Recherche en cours…':error||query.trim().length<2?'Saisissez au moins deux caractères.':items.length?'':`Aucun résultat pour « ${query.trim()} ».`;
  return <div className="global-search">
    <Search className="global-search-icon" size={17} aria-hidden="true"/>
    <input ref={input} type="search" value={query} placeholder="Rechercher incidents, audits, actions, documents…" aria-label="Recherche globale" role="combobox" aria-autocomplete="list" aria-expanded={open&&query.trim().length>=2} aria-controls="global-search-results" aria-activedescendant={items[active]?`global-result-${items[active].kind}-${items[active].id}`:undefined} onFocus={()=>setOpen(true)} onChange={event=>{setQuery(event.target.value);setOpen(true);}} onKeyDown={onKeyDown}/>
    {query?<button type="button" className="global-search-clear" aria-label="Effacer la recherche" onClick={()=>{setQuery('');input.current?.focus();}}><X size={15}/></button>:<kbd>Ctrl K</kbd>}
    {open&&query.trim().length>=2&&<div id="global-search-results" className="global-search-results" role="listbox" aria-label="Résultats de recherche">
      {items.map((item,index)=>{const Icon=kindIcon[item.kind];return <button id={`global-result-${item.kind}-${item.id}`} type="button" role="option" aria-selected={active===index} key={`${item.kind}.${item.id}`} className="global-search-result" onMouseEnter={()=>setActive(index)} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(item)}>
        <span className={`search-result-icon search-result-${item.kind}`}><Icon size={16}/></span><span className="search-result-copy"><b>{item.title}</b><small>{kindLabel[item.kind]} · {item.siteName} · {item.detail}</small></span><BookOpenCheck size={14} className="search-result-open" aria-hidden="true"/>
      </button>;})}
      {!items.length&&<p className={`global-search-message ${error?'search-error':''}`} role={error?'alert':'status'}>{status}</p>}
      {items.length>0&&<div className="global-search-hint"><kbd>↑</kbd><kbd>↓</kbd> naviguer <kbd>↵</kbd> ouvrir <kbd>Esc</kbd> fermer</div>}
    </div>}
  </div>;
}
