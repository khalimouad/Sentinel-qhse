'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

export default function RecordWorkspace({ children, recordId }: {
  children: [ReactNode, ReactNode];
  recordId?: string;
}) {
  const [showRecord, setShowRecord] = useState(Boolean(recordId));
  const viewing = showRecord && Boolean(recordId);
  const back = useRef<HTMLButtonElement>(null);
  const scroll = useRef(0);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (recordId) setShowRecord(true);
  }, [recordId]);

  useEffect(() => {
    if (viewing) back.current?.focus();
    else if (trigger.current?.isConnected) {
      window.scrollTo({ top: scroll.current });
      trigger.current.focus({ preventScroll: true });
    }
  }, [viewing]);

  return <div className="record-workspace">
    <div className="record-register" hidden={viewing} onClick={event => {
      if (!(event.target instanceof Element)) return;
      const row = event.target.closest<HTMLElement>('button[data-record-id]:not(:disabled)');
      if (!row) return;
      trigger.current = row;
      scroll.current = window.scrollY;
      if (row.dataset.recordId === recordId) setShowRecord(true);
    }}>{children[0]}</div>
    <div className="record-view" hidden={!viewing}>
      <button ref={back} type="button" className="button button-outline record-back" onClick={() => setShowRecord(false)}>
        <ArrowLeft size={16}/> Retour au registre
      </button>
      {children[1]}
    </div>
  </div>;
}
