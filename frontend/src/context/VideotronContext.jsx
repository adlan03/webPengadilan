import React, { createContext, useContext } from 'react';
import { useSocketState } from '../hooks/useSocketState.js';

const VideotronContext = createContext(null);

export function VideotronProvider({ children }) {
  const socketState = useSocketState();

  return (
    <VideotronContext.Provider value={socketState}>
      {children}
    </VideotronContext.Provider>
  );
}

export function useVideotron() {
  const context = useContext(VideotronContext);
  if (!context) {
    throw new Error('useVideotron must be used within a VideotronProvider');
  }
  return context;
}
