import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '../brand/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';

const LINKS = [
  ['Home', 'home'],
  ['Features', 'features'],
  ['How It Works', 'how-it-works'],
  ['Career Paths', 'career-paths'],
  ['About', 'about'],
];

/** On the landing page the links scroll to sections; elsewhere they navigate back to the landing page section. */
export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navbarRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(()=>{
    if(!open) return;
    const handleOutsideClick = (event) => {
      if(
        navbarRef.current &&
        !navbarRef.current.contains(event.target)
      ){
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    
    return () => {
      document.removeEventListener('pointerdown',handleOutsideClick);
    };
  },[open]);

  // const go = (id) => (e) => {
  //   if(pathname === '/'){
  //     e.preventDefault();
  //     document.getElementById(id)?.scrollIntoView({
  //       behavior: 'smooth',
  //       block: 'start',
  //     });
  //     setOpen(false);
  //   }
  // };

  const go = (id) => (e) => {
    if (pathname === '/') {
      e.preventDefault();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setOpen(false);
    }
  };
  const href = (id) => (id === 'home' ? '/' : `/#${id}`);

  return (
    <header ref={navbarRef} className={`sticky top-0 z-50 border-b transition-colors ${scrolled || open ? 'border-line bg-bg/85 backdrop-blur-xl' : 'border-transparent bg-transparent'}`}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6" aria-label="Main">
        <Logo to="/" className="h-9 w-auto" />
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map(([label, id]) => (
            <li key={id}>
              <a href={href(id)} onClick={go(id)} className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:text-ink">{label}</a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden items-center gap-2 sm:flex">
            {user ? (
              <Button to="/app">Open Dashboard</Button>
            ) : (
              <>
                <Button to="/login" variant="ghost">Login</Button>
                <Button to="/signup">Get Started</Button>
              </>
            )}
          </div>
          <button className="grid h-10 w-10 place-items-center rounded-xl border border-line text-ink lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" className="border-t border-line bg-bg px-4 pb-5 pt-3 lg:hidden">
          <ul className="space-y-1">
            {LINKS.map(([label, id]) => (
              <li key={id}><a href={href(id)} onClick={go(id)} className="block rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-primary/10">{label}</a></li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {user ? <Button to="/app" className="col-span-2">Open Dashboard</Button> : (
              <>
                <Button to="/login" variant="secondary">Login</Button>
                <Button to="/signup">Get Started</Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export { Link };
