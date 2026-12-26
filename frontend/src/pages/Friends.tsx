import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ChevronIcon, FlameIcon, PlusIcon } from '../components/icons';
import PillarHeatmap, { HeatmapLegend } from '../components/PillarHeatmap';
import Tabs from '../components/Tabs';
import {
  acceptFriendRequest,
  getFriendProgress,
  getFriendships,
  removeFriend,
  removeFriendRequest,
  searchProfiles,
  sendFriendRequest,
} from '../lib/database';
import type { Enums } from '../lib/database.types';
import { cellClass, getDueStreaks, mergeCells, PERIODS } from '../lib/heatmaps';
import { plural } from '../lib/text';
import '../styles/friends.css';

const VISIBLE_WEEKS = 13;

type Section = 'friends' | 'requests';
type Relationship = Enums<'friendship_status'> | 'none';

type Friendships = Awaited<ReturnType<typeof getFriendships>>;
type People = Awaited<ReturnType<typeof searchProfiles>>;

type FriendshipsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; friendships: Friendships };

/** The submitted search. While there is one, its results replace the tabs. */
type SearchState =
  | { status: 'loading'; query: string }
  | { status: 'error'; query: string }
  | { status: 'ready'; query: string; people: People };

type Progress = NonNullable<Awaited<ReturnType<typeof getFriendProgress>>>;

type ProgressState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'no-goal' }
  | { status: 'ready'; progress: Progress };

/* ---------- Pieces of the page ---------- */

const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  friends: 'Friend',
  sent: 'Request sent',
  received: 'Sent you a request',
  none: 'Not friends yet',
};

/** Up to two initials, e.g. "Maya Chen" -> "MC". */
const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

function PersonSummary({ name, sub }: { name: string; sub: string }) {
  return (
    <>
      <span className="friend-avatar" aria-hidden="true">
        {initials(name)}
      </span>
      <span className="person__text">
        <span className="person__name">{name}</span>
        <span className="person__sub">{sub}</span>
      </span>
    </>
  );
}

function Streak({ count, unit }: { count: number; unit: string }) {
  return (
    <span className="friend-streak">
      <FlameIcon />
      <span>{plural(count, unit)}</span>
    </span>
  );
}

/** The main thing to do with a person: view, cancel, accept or add. */
function RelationshipButton({
  name,
  relationship,
  disabled,
  onClick,
}: {
  name: string;
  relationship: Relationship;
  disabled: boolean;
  onClick: () => void;
}) {
  const { text, label, primary } = {
    friends: {
      text: 'View',
      label: `View ${name}’s heatmaps`,
      primary: false,
    },
    sent: {
      text: 'Cancel',
      label: `Cancel friend request to ${name}`,
      primary: false,
    },
    received: {
      text: 'Accept',
      label: `Accept friend request from ${name}`,
      primary: true,
    },
    none: { text: 'Add', label: `Add ${name} as a friend`, primary: true },
  }[relationship];

  return (
    <button
      className={`btn btn--sm ${primary ? 'btn--primary' : 'btn--ghost'}`}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {relationship === 'none' && <PlusIcon size={16} />}
      {text}
    </button>
  );
}

/**
 * A pillar's streak and its latest days, weeks or months, shaded like the heatmap: greener for
 * more tasks done.
 */
function PillarStrip({ pillar }: { pillar: Progress['pillars'][number] }) {
  const { title, frequency, periods } = pillar;
  const { unit, visible } = PERIODS[frequency];
  const tiles = periods.slice(-visible);
  const dueCount = tiles.filter((tile) => tile.expected > 0).length;
  const doneCount = tiles.filter((tile) => tile.counted).length;

  return (
    <li className="friend-pillar">
      <span className="friend-pillar__top">
        <span className="friend-pillar__name">{title}</span>
        <Streak count={getDueStreaks(periods).current} unit={unit} />
      </span>
      {tiles.length > 0 ? (
        <>
          <span
            className="friend-strip"
            style={{
              gridTemplateColumns: `repeat(${visible}, minmax(0, 1fr))`,
            }}
            role="img"
            aria-label={`${title}, last ${plural(visible, unit)}: every task done in ${doneCount} of ${plural(dueCount, unit)} with tasks due. The current ${unit} is outlined.`}
          >
            {tiles.map((tile, i) => (
              <span
                key={i}
                className={cellClass(tile, i === tiles.length - 1)}
                // A new pillar has fewer tiles: start further right, so the current one is last.
                style={
                  i === 0
                    ? { gridColumn: visible - tiles.length + 1 }
                    : undefined
                }
              />
            ))}
          </span>
          <span className="friend-pillar__range" aria-hidden="true">
            Last {plural(visible, unit)}
          </span>
        </>
      ) : (
        <span className="friend-pillar__range">No tasks have started yet</span>
      )}
    </li>
  );
}

/** A friend's active goal, with the average of its pillars as one heatmap, then a strip for each. */
function FriendProgress({
  name,
  progress,
}: {
  name: string;
  progress: Progress;
}) {
  const { goal, pillars } = progress;
  const cells = mergeCells(pillars.map((pillar) => pillar.cells));
  const streaks = getDueStreaks(cells);

  return (
    <>
      <div className="friend__goal-full">
        <span className="friends-label">Lead goal</span>
        <span>{goal}</span>
      </div>
      {cells.length > 0 ? (
        <>
          <dl className="stats">
            <div className="stat">
              <dt>Current streak</dt>
              <dd>{plural(streaks.current, 'day')}</dd>
            </div>
            <div className="stat">
              <dt>Longest</dt>
              <dd>{plural(streaks.longest, 'day')}</dd>
            </div>
          </dl>
          <PillarHeatmap title={name} cells={cells} weeks={VISIBLE_WEEKS} />
          <div className="map-foot">
            <span>A day counts when any task due that day is done.</span>
            <HeatmapLegend />
          </div>
        </>
      ) : (
        <p className="friends-note">No progress to show yet.</p>
      )}
      {pillars.length > 0 && (
        <div className="friend-pillars">
          <h3 className="friends-label">Pillars</h3>
          <ul>
            {pillars.map((pillar) => (
              <PillarStrip key={pillar.id} pillar={pillar} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** A friend's row, which expands to show their goal, heatmap and pillars. */
function FriendRow({
  id,
  name,
  open,
  saving,
  onToggle,
  onRemove,
}: {
  id: string;
  name: string;
  open: boolean;
  saving: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const panelId = `friend-${id}`;
  const [state, setState] = useState<ProgressState>({ status: 'loading' });
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getFriendProgress(id)
      .then((progress) => {
        if (cancelled) return;
        setState(
          progress ? { status: 'ready', progress } : { status: 'no-goal' },
        );
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const summary = {
    loading: 'Loading…',
    error: 'Could not load their progress',
    'no-goal': 'No active goal',
    ready: state.status === 'ready' ? state.progress.goal : '',
  }[state.status];

  const toggle = () => {
    setConfirming(false);
    onToggle();
  };

  return (
    <li>
      <button
        className="friend__toggle"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span className="friend-avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="person__text">
          <span className="person__name">{name}</span>
          <span className="friend__goal">{summary}</span>
        </span>
        {state.status === 'ready' && (
          <Streak
            unit="day"
            count={
              getDueStreaks(
                mergeCells(state.progress.pillars.map(({ cells }) => cells)),
              ).current
            }
          />
        )}
        <ChevronIcon className="collapse__chevron" />
      </button>

      <div className="friend__panel" id={panelId} hidden={!open}>
        {state.status === 'loading' && <p role="status">Loading progress…</p>}
        {state.status === 'error' && (
          <p role="alert">
            Could not load {name}’s progress. Please refresh the page.
          </p>
        )}
        {state.status === 'no-goal' && (
          <p className="friends-note">{name} has no active goal right now.</p>
        )}
        {state.status === 'ready' && (
          <FriendProgress name={name} progress={state.progress} />
        )}
        {confirming ? (
          <div
            className="confirm"
            role="group"
            aria-labelledby={`${panelId}-confirm`}
          >
            <p className="confirm__title" id={`${panelId}-confirm`}>
              Remove {name}?
            </p>
            <p className="confirm__text">
              You’ll stop seeing each other’s progress. To be friends again, one
              of you will need to send a new request.
            </p>
            <div className="confirm__actions">
              <button
                className="btn btn--ghost"
                type="button"
                autoFocus
                disabled={saving}
                onClick={() => setConfirming(false)}
              >
                Keep
              </button>
              <button
                className="btn btn--primary"
                type="button"
                disabled={saving}
                onClick={onRemove}
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            className="link-danger"
            type="button"
            onClick={() => setConfirming(true)}
          >
            Remove friend
          </button>
        )}
      </div>
    </li>
  );
}

/** The button that failed can be far down the page, so bring the error into view. */
const scrollIntoView = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: 'center' });

/* ---------- Page ---------- */

export default function Friends() {
  const { session } = useAuth();
  const userId = session?.user.id;

  const [section, setSection] = useState<Section>('friends');
  const [openFriendId, setOpenFriendId] = useState<string | null>(null);
  const [state, setState] = useState<FriendshipsState>({ status: 'loading' });
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<SearchState | null>(null);
  /** Counts searches, so the results of one that was replaced or cleared are ignored. */
  const searchCount = useRef(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getFriendships()
      .then((friendships) => {
        if (!cancelled) setState({ status: 'ready', friendships });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const friendships = state.status === 'ready' ? state.friendships : [];
  const friends = friendships.filter(({ status }) => status === 'friends');
  const received = friendships.filter(({ status }) => status === 'received');
  const sent = friendships.filter(({ status }) => status === 'sent');

  const relationshipTo = (personId: string): Relationship =>
    friendships.find(({ user_id }) => user_id === personId)?.status ?? 'none';

  const handleSearch = async (event: FormEvent) => {
    event.preventDefault();
    const submitted = query.trim();
    const searchId = ++searchCount.current;
    setSaveError('');
    setSearch({ status: 'loading', query: submitted });

    try {
      // Reload the friendships too, so each result shows the right button.
      const [people, latest] = await Promise.all([
        searchProfiles(submitted),
        getFriendships(),
      ]);
      if (searchId !== searchCount.current) return;
      setState({ status: 'ready', friendships: latest });
      setSearch({ status: 'ready', query: submitted, people });
    } catch {
      if (searchId !== searchCount.current) return;
      setSearch({ status: 'error', query: submitted });
    }
  };

  const clearSearch = () => {
    searchCount.current += 1;
    setQuery('');
    setSearch(null);
    setSaveError('');
  };

  /** Save a change to a request, then reload the friendships whether or not it worked. */
  const save = async (change: Promise<void>, errorMessage: string) => {
    setSaving(true);
    setSaveError('');
    try {
      await change;
    } catch {
      setSaveError(errorMessage);
    }
    try {
      setState({ status: 'ready', friendships: await getFriendships() });
    } catch {
      // Keep the old list: an empty one would offer to add people who are already friends.
      setSaveError('Could not reload your friends. Please refresh the page.');
    }
    setSaving(false);
  };

  const decline = (personId: string, name: string) => {
    if (!userId) return;
    void save(
      removeFriendRequest(personId, userId),
      `Could not decline ${name}’s request. Please try again.`,
    );
  };

  const unfriend = (friendId: string, name: string) => {
    if (!userId) return;
    void save(
      removeFriend(userId, friendId),
      `Could not remove ${name}. Please try again.`,
    );
  };

  /** What a person's RelationshipButton does. */
  const act = (personId: string, name: string, relationship: Relationship) => {
    if (!userId) return;
    if (relationship === 'friends') {
      clearSearch();
      setSection('friends');
      setOpenFriendId(personId);
    } else if (relationship === 'sent') {
      void save(
        removeFriendRequest(userId, personId),
        `Could not cancel your request to ${name}. Please try again.`,
      );
    } else if (relationship === 'received') {
      void save(
        acceptFriendRequest(personId),
        `Could not accept ${name}’s request. They may have cancelled it.`,
      );
    } else {
      void save(
        sendFriendRequest(personId),
        `Could not send a request to ${name}. Please try again.`,
      );
    }
  };

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">
            Share streaks with people you trust
          </span>
          <h1 className="page-head__title">Friends</h1>
        </div>
      </header>

      <form className="friend-search" role="search" onSubmit={handleSearch}>
        <label className="visually-hidden" htmlFor="friend-search">
          Search people by name
        </label>
        <div className="friend-search__field">
          <svg
            className="friend-search__icon"
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <input
            className="friend-search__input"
            id="friend-search"
            type="search"
            placeholder="Search by name"
            autoComplete="off"
            enterKeyHint="search"
            minLength={2}
            required
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button className="btn btn--primary" type="submit">
          Search
        </button>
      </form>

      {saveError && (
        <div className="card error-banner" role="alert" ref={scrollIntoView}>
          {saveError}
        </div>
      )}

      {search ? (
        <section className="section" aria-labelledby="results-title">
          <div className="friends-results__head">
            <h2 className="section-title" id="results-title" aria-live="polite">
              Results for “{search.query}”
            </h2>
            <button
              className="text-link friends-results__clear"
              type="button"
              onClick={clearSearch}
            >
              Clear
            </button>
          </div>
          {search.status === 'loading' && <p role="status">Searching…</p>}
          {search.status === 'error' && (
            <div className="card error-banner" role="alert">
              Could not search. Please try again.
            </div>
          )}
          {search.status === 'ready' &&
            (search.people.length > 0 ? (
              <ul className="task-group">
                {search.people.map(({ user_id, display_name }) => {
                  const relationship = relationshipTo(user_id);
                  return (
                    <li className="person" key={user_id}>
                      <PersonSummary
                        name={display_name}
                        sub={RELATIONSHIP_LABELS[relationship]}
                      />
                      <RelationshipButton
                        name={display_name}
                        relationship={relationship}
                        disabled={saving}
                        onClick={() => act(user_id, display_name, relationship)}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="card friends-empty">
                No one’s name starts with “{search.query}”. Check the spelling,
                or try fewer letters.
              </p>
            ))}
        </section>
      ) : (
        <>
          <Tabs<Section>
            label="Friends sections"
            tabs={[
              { id: 'friends', title: 'Friends' },
              {
                id: 'requests',
                title: 'Requests',
                hasNew: received.length > 0,
              },
            ]}
            selectedId={section}
            onSelect={setSection}
            panelId="friends-panel"
          />

          <div
            className="friends-panel"
            id="friends-panel"
            role="tabpanel"
            aria-labelledby={`tab-${section}`}
          >
            {state.status === 'loading' && (
              <p role="status">Loading your friends…</p>
            )}

            {state.status === 'error' && (
              <div className="card error-banner" role="alert">
                Could not load your friends. Please refresh the page.
              </div>
            )}

            {state.status === 'ready' &&
              section === 'friends' &&
              (friends.length > 0 ? (
                <ul className="task-group">
                  {friends.map(({ user_id, display_name }) => (
                    <FriendRow
                      key={user_id}
                      id={user_id}
                      name={display_name}
                      open={user_id === openFriendId}
                      saving={saving}
                      onRemove={() => unfriend(user_id, display_name)}
                      onToggle={() =>
                        setOpenFriendId((openId) =>
                          openId === user_id ? null : user_id,
                        )
                      }
                    />
                  ))}
                </ul>
              ) : (
                <p className="card friends-empty">
                  No friends yet. Search for someone by name to send a request.
                </p>
              ))}

            {state.status === 'ready' && section === 'requests' && (
              <>
                {received.length > 0 && (
                  <section
                    className="section"
                    aria-labelledby="incoming-requests-title"
                  >
                    <h2 className="section-title" id="incoming-requests-title">
                      Friend requests
                    </h2>
                    <ul className="task-group">
                      {received.map(({ user_id, display_name: name }) => (
                        <li className="friend-request" key={user_id}>
                          <span className="friend-request__who">
                            <PersonSummary
                              name={name}
                              sub="Wants to share heatmaps with you"
                            />
                          </span>
                          <span className="friend-request__actions">
                            <button
                              className="btn btn--ghost"
                              type="button"
                              aria-label={`Decline friend request from ${name}`}
                              disabled={saving}
                              onClick={() => decline(user_id, name)}
                            >
                              Decline
                            </button>
                            <button
                              className="btn btn--primary"
                              type="button"
                              aria-label={`Accept friend request from ${name}`}
                              disabled={saving}
                              onClick={() => act(user_id, name, 'received')}
                            >
                              Accept
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {sent.length > 0 && (
                  <section
                    className="section"
                    aria-labelledby="sent-requests-title"
                  >
                    <h2 className="section-title" id="sent-requests-title">
                      Sent by you
                    </h2>
                    <ul className="task-group">
                      {sent.map(({ user_id, display_name: name }) => (
                        <li className="person" key={user_id}>
                          <PersonSummary
                            name={name}
                            sub="Waiting for them to accept"
                          />
                          <RelationshipButton
                            name={name}
                            relationship="sent"
                            disabled={saving}
                            onClick={() => act(user_id, name, 'sent')}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <p className="friends-note">
                  Friends can see your active goal, its pillars and heatmaps.
                  They can’t see your task names or past goals.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
