import { useStore } from '../context/StoreContext';

export function AnnouncementStrip() {
  const { settings } = useStore();
  const messages = settings.announcements?.length
    ? settings.announcements
    : ['Pan India Delivery Available', 'Premium Quality Fabric', 'Latest Ethnic Wear Collection'];

  // Repeat inside each half so even ultrawide viewports never expose a gap during looping
  const repeatCount = messages.length >= 4 ? 2 : 3;
  const repeatedMessages = Array.from({ length: repeatCount }).flatMap(() => messages);

  const renderTrack = (prefix: string, ariaHidden?: boolean) => (
    <div
      className="flex flex-nowrap items-center shrink-0 min-w-max"
      aria-hidden={ariaHidden || undefined}
    >
      {repeatedMessages.map((msg, idx) => (
        <span
          key={`${prefix}-${idx}`}
          className="inline-flex items-center text-[13.5px] sm:text-[14.5px] tracking-[0.07em] font-semibold leading-none whitespace-nowrap px-6 sm:px-8 text-[#FAF1E4]"
        >
          <span>{msg}</span>
          <span aria-hidden="true" className="ml-6 sm:ml-8 text-[#E2CEB0]">
            ·
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className="marquee-viewport w-full bg-[#3A2221] text-[#FAF1E4] h-9 flex items-center overflow-hidden select-none relative z-40"
      aria-label="Store announcements"
    >
      <div className="animate-marquee-ltr">
        {renderTrack('a')}
        {renderTrack('b', true)}
      </div>
    </div>
  );
}
