import { LogOut, MonitorSmartphone } from 'lucide-react';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { FormError } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { initials } from '../../lib/initials.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast } from '../../lib/toast.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from '../auth/AuthContext.jsx';

function LogOutCard({ icon: Icon, title, detail, children }) {
  return (
    <Card className="flex items-start gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-100 text-primary-700">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="text-lg font-extrabold text-ink-950">{title}</h2>
        <p className="mt-0.5 mb-3 text-zinc-600">{detail}</p>
        {children}
      </div>
    </Card>
  );
}

export function AccountPage() {
  usePageTitle('Account');
  const { user, logOut } = useAuth();
  const { run, busy, error } = useAction(logOut);

  return (
    <Page title="Account" hasHero>
      <Hero
        title={user.name}
        detail={user.email}
        aside={
          <span aria-hidden="true">
            <PlateText value={initials(user.name)} tone="highlight" size="md" />
          </span>
        }
      />
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <LogOutCard icon={LogOut} title="This device" detail="You’ll need your password or Google to come back.">
          <Button
            disabled={busy}
            onClick={async () => {
              if (await confirmToast('Are you sure you want to log out?', { confirmLabel: 'Log out', danger: false })) {
                await run();
              }
            }}
          >
            Log out here
          </Button>
        </LogOutCard>
        <LogOutCard icon={MonitorSmartphone} title="Every device" detail="Lost a phone, or used someone else’s? Log out on all devices.">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={async () => {
              if (await confirmToast('Are you sure you want to log out on all devices?', { confirmLabel: 'Log out all' })) {
                await run({ everywhere: true });
              }
            }}
          >
            Log out on all devices
          </Button>
        </LogOutCard>
      </div>
      <FormError>{error?.message}</FormError>
    </Page>
  );
}
