import { Outlet } from 'react-router'
import { BottomNav } from '../components/BottomNav'
import '../styles/layout.css'

export default function RootLayout() {

    return (
        <div className="app">
            <main className="app__main">
                <Outlet />
            </main>
            <BottomNav />
        </div>
    )
}
