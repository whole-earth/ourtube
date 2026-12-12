import { useState } from 'react';
import { avatarUrl, pillColor } from '../../shared/avatar';
import { inviteId, inviteLink } from '@/lib/invites';
import type { Account, AccountActions, Contact, Friendship } from '@/lib/types';
import { Card, Input } from './controls';
import styles from './ourtube.module.css';

function Avatar({ contact, id }: { contact?: Contact; id: string }) {
  const src = avatarUrl(contact?.avatar_url || '');
  return (
    <span className={styles.avatar} style={{ background: pillColor(id) }} aria-hidden="true">
      {[...(contact?.display_name || '?')][0].toUpperCase()}
      {/* Remote profile hosts are validated and never receive the page referrer. */}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          key={src}
          src={src}
          referrerPolicy="no-referrer"
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
    </span>
  );
}

type Props = AccountActions & {
  account: Account;
  invite: string;
  setInvite: (value: string) => void;
};
export function Friends({ account, db, invite, setInvite, run, refresh, busy, setNotice }: Props) {
  const { user, friends, people } = account;
  const [removing, setRemoving] = useState('');
  const [manual, setManual] = useState(false);
  const ownLink = inviteLink(location.origin, user.id);
  const other = (f: Friendship) => (f.requester_id === user.id ? f.addressee_id : f.requester_id);
  const groups = [
    {
      title: 'Requests to review',
      rows: friends.filter((f) => f.status === 'pending' && f.addressee_id === user.id),
    },
    { title: 'Your friends', rows: friends.filter((f) => f.status === 'accepted') },
    {
      title: 'Sent requests',
      rows: friends.filter((f) => f.status === 'pending' && f.requester_id === user.id),
    },
  ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(ownLink);
      setManual(false);
      setNotice('Link copied. Send it to a friend, then accept their request here.');
    } catch {
      setManual(true);
    }
  }
  function clearInvite() {
    setInvite('');
    const url = new URL(location.href);
    url.searchParams.delete('person');
    history.replaceState(history.state, '', url);
  }
  async function request() {
    const id = inviteId(invite, location.origin);
    if (!id) throw new Error('Paste a complete invite link from this OurTube site.');
    if (id === user.id) throw new Error('That’s your link. Ask a friend for theirs.');
    const current = friends.find((f) => other(f) === id);
    if (current) {
      if (current.status === 'accepted') throw new Error('You’re already friends.');
      throw new Error(
        current.requester_id === user.id
          ? 'You’ve already sent this request.'
          : 'They invited you too. Accept their request below.',
      );
    }
    const { error } = await db
      .from('friendships')
      .insert({ requester_id: user.id, addressee_id: id });
    if (error?.code === '23505')
      throw new Error('You already have a connection or pending request.');
    if (error?.code === '23503')
      throw new Error('This invite no longer works. Ask your friend for a new link.');
    if (error) throw error;
    clearInvite();
    setNotice('Request sent. You can share videos once they accept.');
    await refresh();
  }
  function change(f: Friendship, accept: boolean) {
    return run(async () => {
      const table = db.from('friendships');
      const query = accept ? table.update({ status: 'accepted' }) : table.delete();
      const { error, data } = await query.eq('id', f.id).eq('status', f.status).select('id');
      if (error) throw error;
      setRemoving('');
      if (inviteId(invite, location.origin) === other(f)) clearInvite();
      await refresh();
      if (!data.length)
        throw new Error('This request has already changed. Check the updated list.');
      setNotice(
        accept
          ? 'You’re friends. Open a video on YouTube and choose “Send this video”.'
          : f.status === 'accepted'
            ? 'Friend removed.'
            : f.requester_id === user.id
              ? 'Request canceled.'
              : 'Request declined.',
      );
    });
  }
  return (
    <>
      <Card>
        <h1>Friends</h1>
        <p>Send your link to someone you know. You’ll get a request here to accept or decline.</p>
        <button disabled={busy} onClick={() => void run(copy)}>
          Copy your invite link
        </button>
        {manual && (
          <label>
            Copy this link to share it
            <Input readOnly value={ownLink} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(request);
          }}
        >
          <label>
            Have a friend’s link?
            <Input
              value={invite}
              required
              onChange={(e) => setInvite(e.target.value)}
              placeholder="Paste an invite link"
              autoComplete="off"
            />
          </label>
          <button disabled={busy || !invite.trim()} className={invite ? undefined : styles.quiet}>
            Send request
          </button>
        </form>
        <small>Sharing a link never adds someone automatically.</small>
      </Card>
      {groups.map(
        ({ title, rows }) =>
          rows.length > 0 && (
            <Card key={title}>
              <h2>
                {title} <span className={styles.count}>{rows.length}</span>
              </h2>
              {rows.map((f) => {
                const id = other(f);
                const contact = people.find((p) => p.id === id);
                const accepted = f.status === 'accepted';
                const incoming = f.addressee_id === user.id;
                const confirm = removing === f.id;
                return (
                  <div key={f.id} className={styles.friend}>
                    <Avatar contact={contact} id={id} />
                    <div>
                      <strong>{contact?.display_name || 'Friend'}</strong>
                      <small>
                        {confirm
                          ? 'Stop new messages and watch matches? Past conversations stay private.'
                          : accepted
                            ? 'Friends'
                            : incoming
                              ? 'Wants to be friends'
                              : 'Waiting for them to accept'}
                      </small>
                    </div>
                    <div className={styles.actions}>
                      {!accepted && incoming && (
                        <button disabled={busy} onClick={() => void change(f, true)}>
                          Accept
                        </button>
                      )}
                      {confirm && (
                        <button className={styles.quiet} onClick={() => setRemoving('')}>
                          Keep
                        </button>
                      )}
                      <button
                        disabled={busy}
                        className={confirm ? styles.danger : styles.quiet}
                        onClick={() =>
                          accepted && !confirm ? setRemoving(f.id) : void change(f, false)
                        }
                      >
                        {accepted ? 'Remove' : incoming ? 'Decline' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </Card>
          ),
      )}
      {!friends.length && (
        <Card>
          <h2>Your first share</h2>
          <p>
            Once you’re friends, open any video on YouTube and choose{' '}
            <strong>Send this video</strong> above the comments. Pick a friend and add a note.
          </p>
          <a href="/app?view=settings">Set up the Chrome extension →</a>
        </Card>
      )}
    </>
  );
}
