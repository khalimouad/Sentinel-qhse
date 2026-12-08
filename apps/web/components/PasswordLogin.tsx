'use client';

import { useEffect, useState } from 'react';
import LoginPortal from './LoginPortal';

export default function PasswordLogin() {
  const [initialTarget, setInitialTarget] = useState<'workspace' | 'admin'>('workspace');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('returnTo') === 'admin') {
      setInitialTarget('admin');
    }
  }, []);

  return <LoginPortal initialTarget={initialTarget} />;
}
