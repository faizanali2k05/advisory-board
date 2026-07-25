import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { InvoiceListPage } from '@/pages/InvoiceListPage'
import { NewInvoicePage } from '@/pages/NewInvoicePage'
import { InvoiceViewPage } from '@/pages/InvoiceViewPage'
import { SettingsPage } from '@/pages/SettingsPage'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<InvoiceListPage />} />
        <Route path="/new" element={<NewInvoicePage />} />
        <Route path="/invoice/:id" element={<InvoiceViewPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  )
}
