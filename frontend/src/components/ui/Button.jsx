import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  outline: 'btn border border-primary/50 text-primary hover:bg-primary/10',
};
const SIZES = { sm: '!min-h-[34px] !px-3 !py-1.5 !text-xs', md: '', lg: '!min-h-[48px] !px-6 !text-base' };

/** Button / link button. `to` renders a router link, `href` an external anchor. */
export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, icon: Icon, children, className, to, href, disabled, type = 'button', ...rest },
  ref
) {
  const cls = clsx(VARIANTS[variant], SIZES[size], className);
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </>
  );
  if (to) return <Link ref={ref} to={to} className={cls} {...rest}>{content}</Link>;
  if (href) return <a ref={ref} href={href} className={cls} target="_blank" rel="noopener noreferrer" {...rest}>{content}</a>;
  return (
    <button ref={ref} type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  );
});
