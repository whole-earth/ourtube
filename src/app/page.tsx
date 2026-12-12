import Link from 'next/link';
import { Brand } from '@/components/brand';
import { LandingDemo } from '@/components/landing-demo';
import { Icon } from '@/components/landing-icon';
import { shares } from '@/lib/demo';
import { project } from '@/lib/config';
import styles from './landing.module.css';

const repository = 'https://github.com/whole-earth/ourtube';
const archive = repository + '/archive/refs/heads/main.zip';
const guide = repository + '/blob/main/docs/setup-status.md';
const privacyGuide = repository + '/blob/main/docs/functional-spec.md#settings-page';

function HowItWorks() {
  return (
    <section id="features" className={styles.features}>
      <h2>
        How it <em>works.</em>
      </h2>
      <ul>
        <li>
          <div className={styles.art} aria-hidden="true">
            {shares.map(({ friend }) => (
              <span
                key={friend}
                className={styles.face}
                style={{ backgroundImage: `url(/demo/avatars/${friend.toLowerCase()}.webp)` }}
              />
            ))}
          </div>
          <div>
            <h3>See who watched</h3>
            <p>
              Friends’ photos appear on videos they’ve seen. Select a photo to start a private chat.
            </p>
          </div>
        </li>
        <li>
          <div className={styles.art} aria-hidden="true">
            <span className={styles.send}>
              <Icon name="send" size={20} />
              Send
            </span>
            <svg className={styles.pointer} width="26" height="30" viewBox="0 0 26 30">
              <path
                d="M3 2 23 15l-9 1 5 9-5 2-4-9-6 6Z"
                fill="white"
                stroke="#101011"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h3>Share a video</h3>
            <p>
              Choose Send below the player, pick a friend and add a note. They can reply from
              YouTube Home.
            </p>
          </div>
        </li>
        <li>
          <div className={styles.art} aria-hidden="true">
            <span className={styles.chat}>
              <span>Ready?</span>
              <span>Hit play!</span>
            </span>
          </div>
          <div>
            <h3>Watch together</h3>
            <p>
              Opt in together for a Watch Party pick. Chat while you watch, each at your own pace.
            </p>
          </div>
        </li>
      </ul>
    </section>
  );
}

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
        <HowItWorks />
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
