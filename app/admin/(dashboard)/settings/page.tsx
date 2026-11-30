import { SettingsForm } from '@/components/admin/settings-form';
import { SETTING_DEFINITIONS, SETTING_GROUPS } from '@/lib/settings/definitions';
import { getSettings } from '@/lib/settings';
import { ChangePasswordForm } from '@/components/change-password-form';
import { changeAdminPasswordAction } from './actions';

export const metadata = { title: 'Settings' };

export default async function AdminSettingsPage() {
  const values = await getSettings();
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20 [&>*]:max-w-4xl">
      <div className="mb-1 text-xs text-muted-foreground">Admin · system</div>
      <h1 className="mb-1 text-heading-lg text-ink">Settings</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        The rules the Pool &amp; Save cycle, fees and money switches run on. Every change is recorded in the audit log.
      </p>
      <SettingsForm groups={SETTING_GROUPS} definitions={SETTING_DEFINITIONS} values={values} />
      <section
        aria-labelledby="password-heading"
        className="mt-8 rounded-card bg-card-alt p-5 shadow-[0_0_0_1px_var(--color-hairline)] sm:p-6"
      >
        <h2 id="password-heading" className="mb-4 text-heading-sm text-ink">
          Your password
        </h2>
        <ChangePasswordForm action={changeAdminPasswordAction} />
      </section>
    </div>
  );
}
