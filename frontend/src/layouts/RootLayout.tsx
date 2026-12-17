import { Outlet } from 'react-router'
import Header, { BottomNav } from '../components/Header'
import { useAuth } from '../auth/authcontext'
import '../styles/layout.css'

export default function RootLayout() {

    // Signing out clears the session, and <RequireAuth /> then redirects to /signup.
    // No navigate() is needed here. signOut() resolves to an error message or null.
    const { signOut } = useAuth()
    const handleSignOut = async () => {
        const error = await signOut()
        if (error) window.alert(error) // placeholder: swap for your own message/toast UI
    }

    return (
        <div className="app">
            <Header onSignOut={handleSignOut} />
            <main className="app__main">
                <Outlet />
            </main>
            <BottomNav />
        </div>
    )
}
