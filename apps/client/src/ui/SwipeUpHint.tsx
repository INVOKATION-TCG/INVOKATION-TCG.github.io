interface SwipeUpHintProps {
  variant: 'hand' | 'zoom';
  label: string;
}

export function SwipeUpHint({ variant, label }: SwipeUpHintProps) {
  const isIconTooltip = variant === 'hand';
  return (
    <div
      class={`swipe-up-hint is-${variant}`}
      role="note"
      aria-label={label}
      title={isIconTooltip ? label : undefined}
      tabIndex={isIconTooltip ? 0 : undefined}
    >
      <span class="swipe-up-icon" aria-hidden="true">
        <svg
          width="26"
          height="30"
          viewBox="0 0 28 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            class="swipe-up-chevron swipe-chevron-top"
            d="M9.5 7.5L14 3L18.5 7.5"
            stroke="#34d399"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            class="swipe-up-chevron swipe-chevron-mid"
            d="M9.5 12.5L14 8L18.5 12.5"
            stroke="#d4a442"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <g class="swipe-up-finger">
            <path
              d="M14 10.5C15.1 10.5 16 11.4 16 12.5V19H16.8C17.8 19 18.6 19.7 18.8 20.6C19.6 20.6 20.4 21.3 20.5 22.2C21.2 22.4 21.8 23.1 21.8 23.9V26.2C21.8 28.6 19.8 30.5 17.4 30.5H12.9C11.1 30.5 9.5 29.5 8.7 27.9L7.2 24.9C6.7 23.9 7.1 22.7 8.1 22.2C9 21.7 10.1 22.1 10.6 23L12 24.8V12.5C12 11.4 12.9 10.5 14 10.5Z"
              fill="#efe3c8"
              stroke="#14110c"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      </span>
      {isIconTooltip ? (
        <span class="swipe-up-tooltip" role="tooltip">
          {label}
        </span>
      ) : (
        <span class="swipe-up-label">{label}</span>
      )}
    </div>
  );
}
