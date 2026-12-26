import Link from 'next/link';
import { Icon } from '@/components/ui/icon';

export function AuthSetupNotice() {
  return (
    <div className="auth-setup-notice" role="status">
      <span className="notice-icon"><Icon name="lock" /></span>
      <h2>Authentication is not configured yet</h2>
      <p>
        Add your Supabase project URL and publishable key to <code>.env.local</code> to enable real account creation and sign-in.
        No account has been created and no demo data has been saved.
      </p>
      <Link href="/" className="text-link">Back to the templates <Icon name="arrow-right" /></Link>
    </div>
  );
}
