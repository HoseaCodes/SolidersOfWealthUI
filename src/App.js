import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { EconomicProvider } from './contexts/EconomicContext';
import PrivateRoute from './components/auth/PrivateRoute';
import AdminRoute from './components/auth/AdminRoute';
import GameRoute from './components/auth/GameRoute';
import CoinRun from './screens/CoinRun';

// Loaded on demand so landing page visitors don't download the whole app.
const Login = lazy(() => import('./components/auth/Login'));
const Signup = lazy(() => import('./components/auth/Signup'));
const Game = lazy(() => import('./components/game/Game'));
const CommandCenter = lazy(() => import('./components/game/CommandCenter'));
const Dashboard = lazy(() => import('./components/dashboard/Dashboard'));
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));
const Profile = lazy(() => import('./components/profile/Profile'));
const TrainingLibrary = lazy(() => import('./components/training/TrainingLibrary'));
const TrainingAdmin = lazy(() => import('./components/training/TrainingAdmin'));

function App() {
  return (
    <Router>
      <EconomicProvider>
        <AuthProvider>
          <div className="App min-h-screen bg-gray-900 text-white">
            <Suspense fallback={<p className="p-8 text-center" role="status">Loading…</p>}>
            <Routes>
              {/* <Route path="/" element={<LandingPage />} /> */}
              <Route path="/" element={<CoinRun />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/dashboard" element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              } />  
              <Route path="/game" element={
                <PrivateRoute>
                  <Game />
                </PrivateRoute>
              } />
              <Route path="/game/:gameId" element={
                <PrivateRoute>
                  <GameRoute>
                    <CommandCenter />
                  </GameRoute>
                </PrivateRoute>
              } />
              <Route path="/profile" element={
                <PrivateRoute>
                  <Profile />
                </PrivateRoute>
              } />
              <Route path="/training" element={
                <PrivateRoute>
                  <TrainingLibrary />
                </PrivateRoute>
              } />
              <Route path="/admin/training" element={
                <AdminRoute>
                  <TrainingAdmin />
                </AdminRoute>
              } />
              <Route path="/admin" element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              } />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
            </Suspense>
          </div>
        </AuthProvider>
      </EconomicProvider>
    </Router>
  );
}

export default App;