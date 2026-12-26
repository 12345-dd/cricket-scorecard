import { Logo } from '../../components/Logo.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import tallSky from './images/sky-tall.webp';
import wideSky from './images/sky-wide.webp';
import tallImage from './images/stumps-tall.webp';
import wideImage from './images/stumps-wide.webp';

// Large screens: the ground fills the screen and the form floats over it.
// Phones: the ground takes whatever height the form leaves free.
// board: [{ id, word, tone }], hung on the scoreboard on large screens.
export function AuthLayout({ board, title, children }) {
  return (
    <div className="relative isolate flex h-dvh flex-col overflow-y-auto bg-ink-950 lg:flex-row lg:justify-end lg:p-6">
      <div className="on-primary relative min-h-24 flex-1 lg:static">
        <picture>
          <source media="(min-width: 64rem)" srcSet={wideImage} />
          <img src={tallImage} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[50%_33%] lg:object-[0%_25%]" />
        </picture>
        {/* The picture's sky and stands are grey. This tints them with the brand colour, leaving the ball and stumps alone. */}
        <div
          style={{ '--tall-sky': `url("${tallSky}")`, '--wide-sky': `url("${wideSky}")` }}
          className="absolute inset-0 -z-10 bg-primary-600 mix-blend-color [mask-image:var(--tall-sky)] [mask-position:50%_33%] [mask-size:cover] lg:[mask-image:var(--wide-sky)] lg:[mask-position:0%_25%]"
        />
        <div className="flex h-full flex-col justify-between p-4 sm:p-6 lg:p-4">
          {/* On phones the name would cover the ball. */}
          <span className="lg:hidden">
            <Logo onPrimary showName={false} />
          </span>
          <span className="hidden lg:block">
            <Logo onPrimary />
          </span>
          <div aria-hidden="true" className="hidden flex-wrap gap-x-5 gap-y-2 lg:flex">
            {board.map(({ id, word, tone }) => (
              <PlateText key={id} value={word.toUpperCase()} tone={tone} size="md" />
            ))}
          </div>
        </div>
      </div>

      <main className="z-10 -mt-5 flex w-full shrink-0 flex-col items-center rounded-t-3xl bg-white px-5 pt-5 pb-4 sm:py-8 lg:my-auto lg:max-h-full lg:w-116 lg:overflow-y-auto lg:rounded-3xl lg:px-9 lg:py-6">
        {/* 400px is the widest Google allows its button to be. */}
        <div className="my-auto w-full max-w-100">
          <h1 className="mb-3.5 font-display text-2xl leading-tight font-black text-ink-950 sm:mb-5 sm:text-4xl lg:text-3xl">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
