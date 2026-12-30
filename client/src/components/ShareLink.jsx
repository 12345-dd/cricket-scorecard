import { Check, Copy, RefreshCw } from 'lucide-react';
import { confirmToast, toast } from '../lib/toast.jsx';
import { useState } from 'react';
import { Button, buttonClass, IconButton } from './Button.jsx';

// A link to send to people. message: the words that go before it on WhatsApp.
// onReset: makes a new link, for links that can be replaced.
export function ShareLink({ path, message, busy, onReset }) {
  const [copied, setCopied] = useState('');
  const link = `${window.location.origin}${path}`;
  const CopyIcon = copied === link ? Check : Copy;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
    } catch {
      // Not allowed here, so let the person copy it themselves.
      window.prompt('Copy this link', link);
    }
  }

  return (
    <div className="space-y-2">
      <p title={link} className="truncate rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-semibold text-ink-950 select-all">
        {link}
      </p>
      <div className="flex gap-2">
        <Button onClick={copy} className="px-4">
          <CopyIcon size={17} aria-hidden="true" />
          <span role="status">{copied === link ? 'Copied' : 'Copy link'}</span>
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${message}: ${link}`)}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Send on WhatsApp"
          className={`px-4 ${buttonClass('secondary')}`}
        >
          WhatsApp
        </a>
        {onReset && (
          <IconButton
            icon={RefreshCw}
            label="Make a new link"
            disabled={busy}
            onClick={async () => {
              if (await confirmToast('Make a new link? The old link will stop working.', { confirmLabel: 'Reset link' })) {
                await onReset();
                toast.success('New link generated');
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
