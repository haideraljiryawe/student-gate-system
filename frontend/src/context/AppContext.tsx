import React, { createContext, useContext, useState } from 'react'

interface AppState {
  apiUrl: string
}

interface AppContextValue extends AppState {
  setApiUrl: (url: string) => void
}

const AppContext = createContext<AppContextValue | undefined>(undefined)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [apiUrl, setApiUrl] = useState<string>(
    import.meta.env.VITE_API_URL ?? 'http://localhost:8000',
  )

  return (
    <AppContext.Provider value={{ apiUrl, setApiUrl }}>
      {children}
    </AppContext.Provider>
  )
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useAppContext must be used inside <AppProvider>')
  return ctx
}
