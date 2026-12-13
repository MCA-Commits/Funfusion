import { createContext, useCallback, useContext, useState } from 'react';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const [playerState, setPlayerState] = useState({
    item: null,
    requestedYoutubeId: null
  });

  const openPlayer = useCallback((item, requestedYoutubeId = null) => {
    if (!item) return;
    setPlayerState({ item, requestedYoutubeId });
  }, []);

  const closePlayer = useCallback(() => {
    setPlayerState({ item: null, requestedYoutubeId: null });
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        activeItem: playerState.item,
        requestedYoutubeId: playerState.requestedYoutubeId,
        openPlayer,
        closePlayer
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
