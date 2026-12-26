import { LogOut, MonitorSmartphone } from 'lucide-react';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Page } from '../../components/Page.jsx';
import { FormError } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { initials } from '../../lib/initials.js';
import { useAction } from '../../lib/useAction.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function AccountPage() {
  usePageTitle('Account');
  const { user, logOut } = useAuth();
  const { run, busy, error } = useAction(logOut);

  return (
    <Page title="Account">
      <Card className="max-w-2xl divide-y divide-slate-200">
        <div className="flex items-center gap-4 pb-4">
          <span aria-hidden="true">
            <PlateText value={initials(user.name)} tone="ink" size="md" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-extrabold break-words text-ink-950">{user.name}</p>
            <p className="break-all text-slate-600">{user.email}</p>
          </div>
        </div>
        <div className="space-y-3 pt-4">
          <h2 className="text-lg font-extrabold text-ink-950">Log out</h2>
          <p className="text-slate-600">Lost a phone, or used someone else’s? Log out on all devices.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => run()}>
              <LogOut size={18} aria-hidden="true" />
              Log out here
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => run({ everywhere: true })}>
              <MonitorSmartphone size={18} aria-hidden="true" />
              Log out on all devices
            </Button>
          </div>
          <FormError>{error?.message}</FormError>
        </div>
      </Card>
    </Page>
  );
}
