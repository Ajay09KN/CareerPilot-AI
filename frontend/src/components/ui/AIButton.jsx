import { Sparkles } from 'lucide-react';
import { Button } from './Button';

/** Button for AI generation that tells the user it may take a while while loading. */
export function AIButton({ loading, children, loadingText = 'Generating… this can take up to a minute', ...rest }) {
  return (
    <Button icon={Sparkles} loading={loading} {...rest}>
      {loading ? loadingText : children}
    </Button>
  );
}
