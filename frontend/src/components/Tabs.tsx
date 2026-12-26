import type { KeyboardEvent } from 'react';
import { BackIcon, ForwardIcon } from './icons';

/** Up to this many tabs fit side by side; more get arrows and scrolling chips. */
const MAX_SEGMENTS = 3;

interface TabsProps<Id extends string> {
  /** Accessible name for the set of tabs. */
  label: string;
  /** `hasNew` shows a dot after the title. */
  tabs: { id: Id; title: string; hasNew?: boolean }[];
  selectedId: Id;
  onSelect: (id: Id) => void;
  /** Id of the role="tabpanel" element, which is labelled by `tab-${selectedId}`. */
  panelId: string;
}

export default function Tabs<Id extends string>({
  label,
  tabs,
  selectedId,
  onSelect,
  panelId,
}: TabsProps<Id>) {
  const selectedIndex = tabs.findIndex(({ id }) => id === selectedId);
  const lastIndex = tabs.length - 1;
  const segmented = tabs.length <= MAX_SEGMENTS;

  /** Select a tab, bring it into view and return its element. */
  const select = (index: number) => {
    const { id } = tabs[index];
    onSelect(id);
    const tab = document.getElementById(`tab-${id}`);
    tab?.scrollIntoView({ block: 'nearest', inline: 'center' });
    return tab;
  };

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    let nextIndex: number;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = lastIndex;
    } else {
      return;
    }

    event.preventDefault();
    select(nextIndex)?.focus({ preventScroll: true });
  };

  const tabList = (
    <div
      className={segmented ? 'segmented' : 'tab-switch__row'}
      role="tablist"
      aria-label={label}
    >
      {tabs.map(({ id, title, hasNew }, index) => (
        <button
          key={id}
          className={segmented ? 'segmented__tab' : 'tab-chip'}
          type="button"
          role="tab"
          id={`tab-${id}`}
          aria-controls={panelId}
          aria-selected={id === selectedId}
          tabIndex={id === selectedId ? 0 : -1}
          onClick={() => select(index)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {title}
          {hasNew && <span className="new-dot" role="img" aria-label="new" />}
        </button>
      ))}
    </div>
  );

  if (segmented) return tabList;

  // aria-disabled rather than disabled, so an arrow keeps focus when it reaches the end.
  return (
    <div className="tab-switch">
      <button
        className="tab-switch__arrow"
        type="button"
        aria-label="Previous"
        aria-disabled={selectedIndex === 0}
        onClick={() => selectedIndex > 0 && select(selectedIndex - 1)}
      >
        <BackIcon />
      </button>
      {tabList}
      <button
        className="tab-switch__arrow"
        type="button"
        aria-label="Next"
        aria-disabled={selectedIndex === lastIndex}
        onClick={() => selectedIndex < lastIndex && select(selectedIndex + 1)}
      >
        <ForwardIcon />
      </button>
    </div>
  );
}
