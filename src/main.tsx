import { MotionConfig } from 'framer-motion';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AudioProvider } from './context/AudioContext';
import { AuthProvider } from './context/AuthContext';
import { GameProvider } from './context/GameContext';
import { HouseholdProvider } from './context/HouseholdContext';
import { LanguageProvider } from './context/LanguageContext';
import './index.css';
import './hooks/useQuality';
import './utils/installPrompt';
import './utils/pwaMode';
import { startAppUpdates } from './utils/appUpdate';
import { captureInvite } from './utils/invite';

captureInvite();
startAppUpdates();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <AudioProvider>
        <AuthProvider>
          <HouseholdProvider>
            <GameProvider>
              {/* The system's reduced-motion setting: pop-ups fade instead of moving. */}
              <MotionConfig reducedMotion="user">
                <App />
              </MotionConfig>
            </GameProvider>
          </HouseholdProvider>
        </AuthProvider>
      </AudioProvider>
    </LanguageProvider>
  </StrictMode>,
);
