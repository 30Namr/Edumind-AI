import React, { createContext, useCallback, useContext, useState } from 'react';

interface CognitiveLoadContextValue {
  consecutiveWrong: number;
  rapidRetries: number;
  sessionStartTime: number;
  pacingBannerVisible: boolean;
  recordAnswerOutcome: (isCorrect: boolean, responseMs?: number) => void;
  dismissPacingBanner: () => void;
  resetLoadState: () => void;
}

const CognitiveLoadContext = createContext<CognitiveLoadContextValue | undefined>(undefined);

export function CognitiveLoadProvider({ children }: { children: React.ReactNode }) {
  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [rapidRetries, setRapidRetries] = useState(0);
  const [sessionStartTime, setSessionStartTime] = useState<number>(() => Date.now());
  const [pacingBannerVisible, setPacingBannerVisible] = useState(false);

  const recordAnswerOutcome = useCallback(
    (isCorrect: boolean, responseMs = 0) => {
      const elapsedMinutes = (Date.now() - sessionStartTime) / 60000;
      if (isCorrect) {
        setConsecutiveWrong(0);
        setRapidRetries(0);
      } else {
        setConsecutiveWrong((prev) => {
          const next = prev + 1;
          if (next >= 2 || (responseMs > 0 && responseMs > 90000) || elapsedMinutes > 75) {
            setPacingBannerVisible(true);
          }
          return next;
        });
        setRapidRetries((prev) => prev + 1);
      }
    },
    [sessionStartTime]
  );

  const dismissPacingBanner = useCallback(() => setPacingBannerVisible(false), []);

  const resetLoadState = useCallback(() => {
    setConsecutiveWrong(0);
    setRapidRetries(0);
    setPacingBannerVisible(false);
    setSessionStartTime(Date.now());
  }, []);

  return (
    <CognitiveLoadContext.Provider
      value={{
        consecutiveWrong,
        rapidRetries,
        sessionStartTime,
        pacingBannerVisible,
        recordAnswerOutcome,
        dismissPacingBanner,
        resetLoadState,
      }}
    >
      {children}
    </CognitiveLoadContext.Provider>
  );
}

export function useCognitiveLoadContext() {
  const ctx = useContext(CognitiveLoadContext);
  if (!ctx) throw new Error('useCognitiveLoadContext must be used within CognitiveLoadProvider');
  return ctx;
}
