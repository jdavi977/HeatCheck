import { Routes, Route } from 'react-router';
import RootLayout from './layouts/RootLayout';
import Signup from './pages/Signup';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Home from './pages/Home';
import Tasks from './pages/Tasks';
import Heatmaps from './pages/Heatmaps';
import Friends from './pages/Friends';
import NewGoal from './pages/NewGoal';
import EditGoal from './pages/EditGoal';
import NotFound from './pages/NotFound';
import { PublicOnly, RequireAuth } from './auth/RouteGuards';
// import { useEffect } from "react";
// import { seasonCreation } from "./lib/inserts";

function App() {
  //  useEffect(() => {
  //       // Expose function to browser console
  //       (window as any).seasonCreation = seasonCreation;

  //       return () => {
  //           delete (window as any).seasonCreation;
  //       };
  //   }, []);

  return (
    <>
      <Routes>
        {/* Only visible when signed OUT. Signed-in visitors are sent onward. */}
        {/* Pages that don't share header/footer */}
        <Route element={<PublicOnly />}>
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>

        {/* Outside both guards: the reset link signs the user in with a recovery
            session, and an expired link must explain itself (see ResetPassword). */}
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Only visible when signed IN. Signed-out visitors are sent to /signup. */}
        <Route element={<RequireAuth />}>
          {/* Pages that share header/footer */}
          {/* Make layout in /layouts */}
          <Route element={<RootLayout />}>
            <Route index element={<Home />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="heatmaps" element={<Heatmaps />} />
            <Route path="friends" element={<Friends />} />
            <Route path="goal" element={<NewGoal />} />
            <Route path="goal/edit" element={<EditGoal />} />
            {/* Catch-all for URLs that match nothing above. Kept inside RequireAuth so
                signed-out visitors are redirected instead of seeing a public 404. */}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}

export default App;
