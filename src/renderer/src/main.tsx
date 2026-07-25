import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from '@/components/ui/toast'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // There is no network and no server to be unreachable — a failed IPC call
      // means a real bug in main, so retrying just hides it.
      retry: false,
      // A desktop window losing and regaining focus is constant; refetching every
      // time would be pointless churn against a local database.
      refetchOnWindowFocus: false,
      staleTime: 30_000
    }
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/*
        HashRouter, not BrowserRouter. In production the renderer is loaded from
        file://, where history-based routing has no server to resolve paths and a
        refresh on /invoice/3 would 404. Hash routes work identically in dev and
        packaged builds.
      */}
      <HashRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </HashRouter>
    </QueryClientProvider>
  </StrictMode>
)
