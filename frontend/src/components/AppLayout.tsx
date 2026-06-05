import { Outlet } from 'react-router-dom'
import { NotificationProvider } from '../context/NotificationContext'
import TopBar from './TopBar'
import Sidebar from './Sidebar'

export default function AppLayout() {
  return (
    <NotificationProvider>
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <TopBar />
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-auto p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationProvider>
  )
}
