import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} · CareerPilot AI` : 'CareerPilot AI — Your Future Career Starts Here';
    return () => {
      document.title = prev;
    };
  }, [title]);
}
