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
    'See who watched',
    'A small avatar on a thumbnail shows which friends have seen the video. Click it to start a private conversation.',
  ],
  [
    'Send a video',
    'Choose Send beside the YouTube controls, pick a friend and add a note. They can reply from Home or beside the player.',
  ],
  [
    'Start a Watch Party',
    'Get a pick based on videos you both watched. Chat as you watch, with each of you in control of playback.',
  ],
];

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
          {project ? 'Friends' : 'Set up locally'} <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <main>
        <section className={styles.hero}>
          <h1>
            YouTube, <em>with friends.</em>
          </h1>
          <p>See who’s watched, share videos and chat with friends directly on YouTube.</p>
          <div className={styles.actions}>
            <a href={project ? '/app?view=settings' : archive} className={styles.primary}>
              {!project && (
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
                </svg>
              )}
              {project ? 'Get started' : 'Download source'}
            </a>
            <a href={repository}>
              View on GitHub <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
        <LandingDemo />
        <section id="features" className={styles.features}>
          {features.map(([title, copy], i) => (
            <div key={title}>
              <small>0{i + 1}</small>
              <h2>{title}</h2>
              <p>{copy}</p>
            </div>
          ))}
        </section>
        <section className={styles.info} id="privacy">
          <h2>Private by default.</h2>
          <div>
            <p>
              Sending a video works with tracking off. Choose separately whether to save watches,
              show matches to friends or get recommendations.
            </p>
            <p>
              Watch Party recommendations require both friends to opt in. Only shared titles,
              channels and video IDs go to OpenAI for search. Your conversations stay out of it.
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
              Setup guide ↗
            </a>
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <span>Built at Supabase Builder Day NYC, a 90-minute hackathon.</span>
        <nav aria-label="Footer">
          <a href={repository + '/blob/main/docs/working-with-agents.md'}>Build notes</a>
          <a href={repository}>GitHub</a>
          <a href={archive}>Download source</a>
        </nav>
      </footer>
    </div>
  );
}
