import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Button } from '../components/ui/Button';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4 text-center">
      <div>
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-primary"><Compass className="h-8 w-8" /></span>
        <h1 className="mt-5 text-4xl font-bold text-ink">Off course</h1>
        <p className="mt-2 text-muted">We could not find the page you were looking for.</p>
        <div className="mt-6 flex justify-center gap-3"><Button to="/">Back to home</Button><Link to="/app" className="btn-secondary">Open dashboard</Link></div>
      </div>
    </div>
  );
}
