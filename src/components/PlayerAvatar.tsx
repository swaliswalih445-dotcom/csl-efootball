import { useEffect, useState } from 'react';
import { getPlayerInitials, isValidImageUrl } from '../shared/types';

interface PlayerAvatarProps {
  name: string;
  photoUrl: string | null;
  sizeClass?: string;
  ringClass?: string;
  textClass?: string;
  fallbackBg?: string;
}

export function PlayerAvatar({
  name,
  photoUrl,
  sizeClass = 'w-16 h-16',
  ringClass = 'ring-[3px] ring-white',
  textClass = 'text-xl',
  fallbackBg = 'bg-[#111111]',
}: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const showImage = isValidImageUrl(photoUrl) && !failed;

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 flex items-center justify-center ${sizeClass} ${ringClass} ${fallbackBg} select-none`}
    >
      {showImage ? (
        <img
          src={photoUrl!}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className={`font-display font-bold tracking-wider text-white ${textClass}`}>
          {getPlayerInitials(name)}
        </span>
      )}
    </div>
  );
}
