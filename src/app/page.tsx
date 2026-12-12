import Link from 'next/link';
import { Brand } from '@/components/brand';
import { LandingDemo } from '@/components/landing-demo';
import { Icon } from '@/components/landing-icon';
import { project } from '@/lib/config';
import styles from './landing.module.css';

const repository = 'https://github.com/whole-earth/ourtube';
const archive = repository + '/archive/refs/heads/main.zip';
const guide = repository + '/blob/main/docs/setup-status.md';
const privacyGuide = repository + '/blob/main/docs/functional-spec.md#settings-page';

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link prefetch={false} href="/" className={styles.brand} aria-label="OurTube home">
          <Brand />
        </Link>
        <nav aria-label="Primary">
          <a href="#demo">Demo</a>
          <a href="#features">How it works</a>
          <a href="#privacy">Privacy</a>
        </nav>
        <Link prefetch={false} href={project ? '/app' : '#setup-title'} className={styles.setup}>
          {project ? 'Friends' : 'Set up locally'} <Icon name="arrow" size={16} />
        </Link>
      </header>
      <main>
        <section className={styles.hero}>
          <h1>
            YouTube, <span>with friends.</span>
          </h1>
          <p>A Chrome extension for sharing videos and chatting right on YouTube.</p>
          <div className={styles.actions}>
            <a href={project ? '/app?view=settings' : archive} className={styles.primary}>
              {!project && <Icon name="download" size={17} />}
              {project ? 'Get started' : 'Download source'}
            </a>
            <a href={repository}>
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 16 16"
                fill="currentColor"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              View on GitHub
            </a>
          </div>
        </section>
        <LandingDemo />
        <div className={styles.info}>
          <section id="privacy">
            <h2>Private by default.</h2>
            <p>
              Share videos with tracking off. Choose whether to save watch history or show matches
              to friends.
            </p>
            <p>
              When you both opt in, Watch Party sends shared video titles, channels and IDs to
              OpenAI for search. Your messages stay private.
            </p>
            <a href={project ? '/app?view=settings' : privacyGuide} className={styles.guide}>
              {project ? 'Privacy settings' : 'How privacy works'} <Icon name="arrow" size={15} />
            </a>
          </section>
          <section id="setup-title">
            <h2>{project ? 'Install on Chrome.' : 'Run your own copy.'}</h2>
            {project ? (
              <>
                <p>
                  Create a profile in <Link href="/app?view=settings">Settings</Link>. Download and
                  unzip the{' '}
                  <a href="/extension.zip" download>
                    extension
                  </a>
                  .
                </p>
                <p>
                  Open <code>chrome://extensions</code>, enable Developer mode and choose Load
                  unpacked. Select the folder, then connect your account from the toolbar.
                </p>
              </>
            ) : (
              <>
                <p>
                  Unzip the source. With Node.js 22.18 or newer, run <code>npm ci</code> and{' '}
                  <code>npm run dev</code> to try the demo.
                </p>
                <p>
                  To share videos with friends, connect your own Supabase project and build the
                  Chrome extension.
                </p>
              </>
            )}
            <a className={styles.guide} href={guide}>
              Setup guide <Icon name="arrow" size={15} />
            </a>
          </section>
        </div>
      </main>
      <footer className={styles.footer}>
        <p>
          Built in 90 minutes for the{' '}
          <a href="https://supabase.com/builderday/city/new-york">Supabase Builder Day</a> hackathon
          in New&nbsp;York&nbsp;City.
        </p>
        <nav aria-label="Footer">
          <a href={repository + '/blob/main/docs/working-with-agents.md'}>Build notes</a>
          <a href={repository}>GitHub</a>
          <a href={archive}>Download source</a>
        </nav>
      </footer>
    </div>
  );
}
