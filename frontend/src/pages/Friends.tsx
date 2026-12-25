import { useState, type FormEvent } from 'react';
import { ChevronIcon, FlameIcon, PlusIcon } from '../components/icons';
import PillarHeatmap, { HeatmapLegend } from '../components/PillarHeatmap';
import Tabs from '../components/Tabs';
import type { HeatmapCell, Level } from '../lib/heatmaps';
import { plural } from '../lib/text';
import '../styles/friends.css';

const VISIBLE_WEEKS = 13;

type Section = 'friends' | 'requests';
type Relationship = 'friend' | 'none' | 'requested';

interface Person {
  id: string;
  name: string;
}

interface FriendPillar {
  id: string;
  title: string;
  streak: number;
  /** One entry per day, oldest first and ending today. */
  days: boolean[];
}

interface Friend extends Person {
  goal: string;
  streaks: { current: number; longest: number };
  cells: HeatmapCell[];
  pillars: FriendPillar[];
}

/* ---------- Placeholder data, to be replaced with real queries ---------- */

/** One digit (heat level) per day, for the 13 weeks from Sunday, July 19, 2026. */
const SAMPLE_LEVELS =
  '4203443' +
  '3211120' +
  '0144242' +
  '2223122' +
  '1334231' +
  '0210414' +
  '4133113' +
  '0414223' +
  '2233123' +
  '3034033' +
  '2332113' +
  '4112221' +
  '2241141';

const SAMPLE_CELLS: HeatmapCell[] = [...SAMPLE_LEVELS].map((digit, i) => {
  const level = Number(digit) as Level;
  return {
    date: new Date(Date.UTC(2026, 6, 19 + i)).toISOString().slice(0, 10),
    count: level,
    level,
    expected: 4,
    complete: level === 4,
  };
});

const sampleDays = (days: string) => [...days].map((day) => day === '1');

const SAMPLE_PILLARS: FriendPillar[] = [
  {
    id: 'running',
    title: 'Running',
    streak: 23,
    days: sampleDays('11111111111111'),
  },
  {
    id: 'sleep',
    title: 'Sleep',
    streak: 6,
    days: sampleDays('00100000111111'),
  },
  {
    id: 'food',
    title: 'Food',
    streak: 2,
    days: sampleDays('01001011000011'),
  },
];

const FRIENDS: Friend[] = [
  {
    id: 'maya',
    name: 'Maya Chen',
    goal: 'Run a 5K in under 25 minutes by March.',
    streaks: { current: 23, longest: 23 },
    cells: SAMPLE_CELLS,
    pillars: SAMPLE_PILLARS,
  },
  {
    id: 'leo',
    name: 'Leo Park',
    goal: 'Ship my first indie game on Steam.',
    streaks: { current: 7, longest: 12 },
    cells: SAMPLE_CELLS,
    pillars: SAMPLE_PILLARS,
  },
  {
    id: 'priya',
    name: 'Priya Shah',
    goal: 'Read 24 books this year.',
    streaks: { current: 2, longest: 9 },
    cells: SAMPLE_CELLS,
    pillars: SAMPLE_PILLARS,
  },
];

const INCOMING_REQUESTS: Person[] = [{ id: 'sam', name: 'Sam Ortiz' }];
const SENT_REQUESTS: Person[] = [{ id: 'ava', name: 'Ava Brooks' }];

const SEARCH_RESULTS: (Person & { relationship: Relationship })[] = [
  { id: 'maya', name: 'Maya Chen', relationship: 'friend' },
  { id: 'maya-r', name: 'Maya Rodriguez', relationship: 'none' },
  { id: 'mark', name: 'Mark Jensen', relationship: 'none' },
  { id: 'marta', name: 'Marta Silva', relationship: 'requested' },
];

/* ---------- Pieces of the page ---------- */

const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  friend: 'Friend',
  none: 'Not friends yet',
  requested: 'Request sent',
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

function Streak({ days }: { days: number }) {
  return (
    <span className="friend-streak">
      <FlameIcon />
      <span>{plural(days, 'day')}</span>
    </span>
  );
}

function RelationshipButton({
  name,
  relationship,
}: {
  name: string;
  relationship: Relationship;
}) {
  if (relationship === 'friend') {
    return (
      <button
        className="btn btn--ghost btn--sm"
        type="button"
        aria-label={`View ${name}’s heatmaps`}
      >
        View
      </button>
    );
  }
  if (relationship === 'requested') {
    return (
      <button
        className="btn btn--ghost btn--sm"
        type="button"
        aria-label={`Cancel friend request to ${name}`}
      >
        Cancel
      </button>
    );
  }
  return (
    <button
      className="btn btn--primary btn--sm"
      type="button"
      aria-label={`Add ${name} as a friend`}
    >
      <PlusIcon size={16} />
      Add
    </button>
  );
}

function PillarStrip({ pillar }: { pillar: FriendPillar }) {
  const { title, streak, days } = pillar;
  const doneCount = days.filter(Boolean).length;

  return (
    <li className="friend-pillar">
      <span className="friend-pillar__top">
        <span className="friend-pillar__name">{title}</span>
        <Streak days={streak} />
      </span>
      <span
        className="friend-strip"
        role="img"
        aria-label={`${title}: done on ${doneCount} of the last ${days.length} days`}
      >
        {days.map((done, i) => (
          <span
            key={i}
            className={`friend-strip__day${done ? ' friend-strip__day--done' : ''}${i === days.length - 1 ? ' friend-strip__day--today' : ''}`}
          />
        ))}
      </span>
    </li>
  );
}

/** A friend's row, which expands to show their goal, heatmap and pillars. */
function FriendRow({
  friend,
  open,
  onToggle,
}: {
  friend: Friend;
  open: boolean;
  onToggle: () => void;
}) {
  const { id, name, goal, streaks, cells, pillars } = friend;
  const panelId = `friend-${id}`;

  return (
    <li>
      <button
        className="friend__toggle"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="friend-avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="person__text">
          <span className="person__name">{name}</span>
          <span className="friend__goal">{goal}</span>
        </span>
        <Streak days={streaks.current} />
        <ChevronIcon className="collapse__chevron" />
      </button>

      <div className="friend__panel" id={panelId} hidden={!open}>
        <div className="friend__goal-full">
          <span className="friends-label">Lead goal</span>
          <span>{goal}</span>
        </div>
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
          <span>Today is outlined</span>
          <HeatmapLegend />
        </div>
        <div className="friend-pillars">
          <h3 className="friends-label">Pillars · last 14 days</h3>
          <ul>
            {pillars.map((pillar) => (
              <PillarStrip key={pillar.id} pillar={pillar} />
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

/* ---------- Page ---------- */

export default function Friends() {
  const [section, setSection] = useState<Section>('friends');
  const [openFriendId, setOpenFriendId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** The submitted search. While set, results replace the tabs. */
  const [search, setSearch] = useState('');

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(query.trim());
  };

  const clearSearch = () => {
    setQuery('');
    setSearch('');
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
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button className="btn btn--primary" type="submit">
          Search
        </button>
      </form>

      {search ? (
        <section className="section" aria-labelledby="results-title">
          <div className="friends-results__head">
            <h2 className="section-title" id="results-title" aria-live="polite">
              Results for “{search}”
            </h2>
            <button
              className="text-link friends-results__clear"
              type="button"
              onClick={clearSearch}
            >
              Clear
            </button>
          </div>
          {SEARCH_RESULTS.length > 0 ? (
            <ul className="task-group">
              {SEARCH_RESULTS.map(({ id, name, relationship }) => (
                <li className="person" key={id}>
                  <PersonSummary
                    name={name}
                    sub={RELATIONSHIP_LABELS[relationship]}
                  />
                  <RelationshipButton name={name} relationship={relationship} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="card friends-empty">
              No one named “{search}”. Check the spelling, or try just a first
              name.
            </p>
          )}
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
                hasNew: INCOMING_REQUESTS.length > 0,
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
            {section === 'friends' &&
              (FRIENDS.length > 0 ? (
                <ul className="task-group">
                  {FRIENDS.map((friend) => (
                    <FriendRow
                      key={friend.id}
                      friend={friend}
                      open={friend.id === openFriendId}
                      onToggle={() =>
                        setOpenFriendId((openId) =>
                          openId === friend.id ? null : friend.id,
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

            {section === 'requests' && (
              <>
                {INCOMING_REQUESTS.length > 0 && (
                  <section
                    className="section"
                    aria-labelledby="incoming-requests-title"
                  >
                    <h2 className="section-title" id="incoming-requests-title">
                      Friend requests
                    </h2>
                    <ul className="task-group">
                      {INCOMING_REQUESTS.map(({ id, name }) => (
                        <li className="friend-request" key={id}>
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
                            >
                              Decline
                            </button>
                            <button
                              className="btn btn--primary"
                              type="button"
                              aria-label={`Accept friend request from ${name}`}
                            >
                              Accept
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {SENT_REQUESTS.length > 0 && (
                  <section
                    className="section"
                    aria-labelledby="sent-requests-title"
                  >
                    <h2 className="section-title" id="sent-requests-title">
                      Sent by you
                    </h2>
                    <ul className="task-group">
                      {SENT_REQUESTS.map(({ id, name }) => (
                        <li className="person" key={id}>
                          <PersonSummary
                            name={name}
                            sub="Waiting for them to accept"
                          />
                          <RelationshipButton
                            name={name}
                            relationship="requested"
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <p className="friends-note">
                  Friends can see your lead goal, pillars and heatmaps. They
                  can’t see your task names.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
