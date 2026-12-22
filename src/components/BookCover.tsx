import { useState } from 'react';

interface BookCoverProps {
  title: string;
  author: string;
  genre: string;
  callNumber: string;
  coverImage?: string;
  size?: 'sm' | 'md' | 'lg';
}

const CLOTH_PALETTES: Record<string, { bg: string; ink: string; accent: string; rule: string }> = {
  Architecture: { bg: '#2F3A40', ink: '#F3F4F6', accent: '#9FB3B8', rule: 'rgba(255,255,255,0.22)' },
  Literature: { bg: '#E6E2D8', ink: '#1E2421', accent: '#4A6355', rule: 'rgba(30,36,33,0.18)' },
  Science: { bg: '#1E2A38', ink: '#EEF2F6', accent: '#93AEC8', rule: 'rgba(255,255,255,0.2)' },
  History: { bg: '#2B312E', ink: '#F1EFE9', accent: '#C1A77A', rule: 'rgba(193,167,122,0.35)' },
  Design: { bg: '#1B5E4B', ink: '#F5F7F6', accent: '#B8D4C9', rule: 'rgba(255,255,255,0.22)' },
  'Computer Science': { bg: '#222831', ink: '#ECEFF4', accent: '#7CA395', rule: 'rgba(255,255,255,0.18)' },
  Philosophy: { bg: '#3B3632', ink: '#F5F3EF', accent: '#C8BFB2', rule: 'rgba(255,255,255,0.2)' },
  Economics: { bg: '#263834', ink: '#F2F5F4', accent: '#9AB8AE', rule: 'rgba(255,255,255,0.22)' },
};

const DEFAULT_PALETTE = { bg: '#26313A', ink: '#F3F4F6', accent: '#9FB3B8', rule: 'rgba(255,255,255,0.2)' };

export function BookCover({ title, author, genre, callNumber, coverImage, size = 'md' }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = CLOTH_PALETTES[genre] || DEFAULT_PALETTE;

  const sizeClass =
    size === 'sm'
      ? 'w-11 h-14 rounded-sm shrink-0'
      : size === 'lg'
        ? 'w-32 h-44 rounded-md shrink-0'
        : 'w-full aspect-[3/4] rounded-md';

  if (coverImage && !imgFailed) {
    return (
      <div className={`${sizeClass} relative overflow-hidden bg-[#EEF1F5] border border-black/5`}>
        <img
          src={coverImage}
          alt={`Cover of ${title} by ${author}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (size === 'sm') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex flex-col justify-between p-1.5 select-none border border-black/10`}
        style={{ backgroundColor: palette.bg, color: palette.ink }}
        aria-hidden="true"
      >
        <div className="w-full h-px" style={{ backgroundColor: palette.rule }} />
        <span className="font-mono text-[8px] leading-none truncate opacity-85">
          {callNumber.split(' ')[0]}
        </span>
        <div className="w-full h-px" style={{ backgroundColor: palette.rule }} />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} relative overflow-hidden flex flex-col justify-between p-4 select-none border border-black/10`}
      style={{ backgroundColor: palette.bg, color: palette.ink }}
      aria-label={`${title} clothbound cover`}
    >
      <div className="absolute left-2.5 top-0 bottom-0 w-px" style={{ backgroundColor: palette.rule }} />
      <div className="pl-2 flex flex-col justify-between h-full">
        <div className="text-[11px] font-mono tracking-wide opacity-75 truncate">{genre}</div>
        <div className="my-auto py-2">
          <div className="w-7 h-px mb-3" style={{ backgroundColor: palette.accent }} />
          <div
            className={`font-display leading-tight font-semibold ${
              size === 'lg' ? 'text-sm line-clamp-4' : 'text-[17px] line-clamp-3'
            }`}
          >
            {title}
          </div>
          <div className="mt-2 text-xs opacity-75 line-clamp-1">{author}</div>
        </div>
        <div
          className="pt-2 border-t flex items-center justify-between text-[10px] font-mono opacity-75"
          style={{ borderColor: palette.rule }}
        >
          <span className="truncate">{callNumber}</span>
        </div>
      </div>
    </div>
  );
}
