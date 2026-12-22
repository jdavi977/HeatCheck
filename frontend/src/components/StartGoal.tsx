import { Link } from 'react-router';
import { PlusIcon, TargetIcon } from './icons';

const STEPS = [
  {
    title: 'Set your lead goal',
    desc: 'One broad aim, plus a concrete center statement.',
  },
  {
    title: 'Break it into pillars',
    desc: 'Up to 8 areas that hold the goal up.',
  },
  {
    title: 'Add actions',
    desc: 'Daily, weekly or monthly things you will do.',
  },
];

/** Home content shown when the user has no active lead goal (styles in styles/home.css). */
export default function StartGoal({ isNewUser }: { isNewUser: boolean }) {
  return (
    <>
      <section
        className="card card--lg start-goal"
        aria-labelledby="start-title"
      >
        <span className="goal__eyebrow">
          <TargetIcon />
          No lead goal yet
        </span>
        <h2 className="start-goal__title" id="start-title">
          {isNewUser
            ? 'What do you want to work toward this season?'
            : 'Ready for your next lead goal?'}
        </h2>
        <p className="start-goal__text">
          Pick one big aim for the next 3–6 months. Everything on this page
          builds from it.
        </p>
        <Link
          className="btn btn--primary btn--block start-goal__btn"
          to="/goal"
        >
          <PlusIcon size={20} />
          Start a new goal
        </Link>
      </section>

      <section className="steps-section" aria-labelledby="how-title">
        <h2 className="section-title" id="how-title">
          How it works
        </h2>
        <ol className="steps">
          {STEPS.map((step, i) => (
            <li className="step" key={step.title}>
              <span className="step__num" aria-hidden="true">
                {i + 1}
              </span>
              <span className="step__text">
                <span className="step__title">{step.title}</span>
                <span className="step__desc">{step.desc}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
