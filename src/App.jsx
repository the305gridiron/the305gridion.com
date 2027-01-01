import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import {
    Home,
    Episode,
    BigBoard,
    MockDrafts,
    DraftResults,
    Schedule,
} from "./pages";
import { Layout } from "./components/layout";
import { AuthProvider } from "./admin/AuthContext";
import ProtectedRoute from "./admin/ProtectedRoute";

import "./styles/main.css";

// Not linked from anywhere in the site nav — reachable only if you know to
// go to /admin or /login directly. /admin redirects to /login when signed out.
const Admin = lazy(() => import("./pages/Admin"));
const Login = lazy(() => import("./pages/Login"));

// The draft simulator fills the screen, without the site's menu or footer.
const Simulator = lazy(() => import("./pages/Simulator/Simulator"));
const AdminSimulator = lazy(() =>
    import("./pages/Simulator/Simulator").then((page) => ({ default: page.AdminSimulator })),
);

const TimeMachine = lazy(() => import("./pages/TimeMachine"));

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route
                        path='/simulator'
                        element={
                            <Suspense fallback={null}>
                                <Simulator />
                            </Suspense>
                        }
                    />
                    <Route
                        path='/admin/simulator'
                        element={
                            <Suspense fallback={null}>
                                <ProtectedRoute>
                                    <AdminSimulator />
                                </ProtectedRoute>
                            </Suspense>
                        }
                    />
                    <Route path='/' element={<Layout />}>
                        <Route index element={<Home />} />
                        <Route path='/episodes/:episode' element={<Episode />} />
                        <Route
                            path='/episodes'
                            element={<Navigate to='/' replace />}
                        />
                        <Route path='/prospects/*' element={<BigBoard />} />
                        <Route path='/mocks/*' element={<MockDrafts />} />
                        <Route path='/drafts/*' element={<DraftResults />} />
                        {/* Hidden for now: Transactions and Roster aren't being
                            kept up to date. The pages still exist in ./pages; to
                            bring one back, import it, point its route at it again
                            and add it to constants/navItems.js. */}
                        {["/offseason/*", "/transactions/*", "/roster/*"].map(
                            (path) => (
                                <Route
                                    key={path}
                                    path={path}
                                    element={<Navigate to='/' replace />}
                                />
                            ),
                        )}
                        <Route path='/schedule/*' element={<Schedule />} />
                        <Route
                            path='/time-machine'
                            element={
                                <Suspense fallback={null}>
                                    <TimeMachine />
                                </Suspense>
                            }
                        />
                        <Route
                            path='/login'
                            element={
                                <Suspense fallback={null}>
                                    <Login />
                                </Suspense>
                            }
                        />
                        <Route
                            path='/admin/*'
                            element={
                                <Suspense fallback={null}>
                                    <ProtectedRoute>
                                        <Admin />
                                    </ProtectedRoute>
                                </Suspense>
                            }
                        />
                    </Route>
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;
