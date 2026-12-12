import { Icon } from '@/components/landing-icon';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { LandingDemo } from '@/components/landing-demo';
import { project } from '@/lib/config';
import styles from './landing.module.css';

const repository = 'https://github.com/whole-earth/ourtube';
const archive = repository + '/archive/refs/heads/main.zip';
const guide = repository + '/blob/main/docs/setup-status.md';

const features = [
  [
    'friends',
    'See who watched',
    'Look for a friend’s photo on a YouTube thumbnail. Select it to start a private chat.',
  ],
  [
    'send',
    'Share a video',
    'Choose Send beside the player, pick a friend and add a note. They can reply from YouTube Home.',
  ],
  [
    'party',
    'Watch together',
    'Opt in with a friend to get a Watch Party pick. Chat as you watch, each at your own pace.',
  ],
] as const;

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link href="/" className={styles.brand} aria-label="OurTube home">
          <Brand />
        </Link>
        <nav aria-label="Primary">
          <a href="#demo">Demo</a>
          <a href="#features">How it works</a>
          <a href="#privacy">Privacy</a>
        </nav>
        <Link href={project ? '/app' : '#setup-title'} className={styles.setup}>
          {project ? 'Friends' : 'Set up locally'} <Icon name="arrow" size={16} />
        </Link>
      </header>
      <main>
        <section className={styles.hero}>
          <h1>
            YouTube, <em>with friends.</em>
          </h1>
          <p>A Chrome extension for sharing videos and chatting right on YouTube.</p>
          <div className={styles.actions}>
            <a href={project ? '/app?view=settings' : archive} className={styles.primary}>
              {!project && <Icon name="download" size={17} />}
              {project ? 'Get started' : 'Download source'}
            </a>
            <a href={repository}>
              View on GitHub <Icon name="arrow" size={16} />
            </a>
          </div>
        </section>
        <LandingDemo />
        <section id="features" className={styles.features}>
          <h2>How it works</h2>
          <ol>
            {features.map(([icon, title, copy]) => (
              <li key={title}>
                <h3>
                  <Icon name={icon} size={19} />
                  {title}
                </h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className={styles.info} id="privacy">
          <h2>Private by default.</h2>
          <div>
            <p>
              Share videos with tracking off. You choose whether to save watch history, show matches
              to friends or get recommendations.
            </p>
            <p>
              When you both opt in, Watch Party sends shared video titles, channels and IDs to
              OpenAI for search. Your messages stay private.
            </p>
          </div>
        </section>
        <section className={styles.info}>
          <h2 id="setup-title">{project ? 'Install on Chrome.' : 'Run your own copy.'}</h2>
          <div>
            {project ? (
              <p>
                Create a profile in <Link href="/app?view=settings">Settings</Link>. Unzip the{' '}
                <a href="/extension.zip" download>
                  extension
                </a>{' '}
                and open chrome://extensions. Enable Developer mode, choose Load unpacked and select
                the folder. Connect your account from the toolbar.
              </p>
            ) : (
              <p>
                Unzip the source and install Node.js 22.18 or newer. Run <code>npm ci</code> and{' '}
                <code>npm run dev</code> to explore the demo. For live sharing, connect your own
                Supabase project and build the extension.
              </p>
            )}
            <a className={styles.guide} href={guide}>
              Setup guide <Icon name="arrow" size={15} />
            </a>
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <span>Built in 90 minutes at Supabase Builder Day NYC.</span>
        <nav aria-label="Footer">
          <a href={repository + '/blob/main/docs/working-with-agents.md'}>Build notes</a>
          <a href={repository}>GitHub</a>
          <a href={archive}>Download source</a>
        </nav>
      </footer>
    </div>
  );
}
