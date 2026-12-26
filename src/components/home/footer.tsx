import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { Icon } from '@/components/ui/icon';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-container footer-main">
        <div className="footer-brand"><Logo /><p>Create a smile.<br /><em>Share a memory.</em></p><span className="handwritten">Made for the moments that matter.</span></div>
        <div className="footer-links"><p className="footer-label">Find your feeling</p><Link href="/templates">Explore templates</Link><Link href="/#categories">Categories</Link><a href="/pricing">Editing plans</a></div>
        <div className="footer-links"><p className="footer-label">Your space</p><Link href="/dashboard">My Websites</Link><Link href="/login">Login</Link><Link href="/signup">Sign up</Link></div>
        <div className="footer-note"><span><Icon name="heart" /></span><p>Big questions.<br />Little joys.<br /><em>All of them matter.</em></p></div>
      </div>
      <div className="site-container footer-bottom"><span>© 2026 MAKE SMILE</span><span>Create a smile. Share a memory.</span><a href="/#top">Back to top <Icon name="arrow-up-right" /></a></div>
    </footer>
  );
}
