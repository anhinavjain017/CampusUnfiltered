/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { ExploreCollegesPage } from './pages/ExploreCollegesPage';
import { CollegeDetailPage } from './pages/CollegeDetailPage';
import { CommunityPage } from './pages/CommunityPage';
import { SeniorDirectoryPage } from './pages/SeniorDirectoryPage';
import { SeniorProfilePage } from './pages/SeniorProfilePage';
import { MessagingPage } from './pages/MessagingPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { SeniorDashboardPage } from './pages/SeniorDashboardPage';
import { PricingPage } from './pages/PricingPage';
import { AuthPage } from './pages/AuthPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function PageRouter() {
  const { route } = useApp();

  switch (route.page) {
    case 'landing':
      return <LandingPage />;
    case 'colleges':
      return <ExploreCollegesPage />;
    case 'college-detail':
      return <CollegeDetailPage slug={route.param || 'iit-bombay'} />;
    case 'community':
      return <CommunityPage />;
    case 'seniors':
      return <SeniorDirectoryPage />;
    case 'senior-profile':
      return <SeniorProfilePage seniorId={route.param || 'sen-aarav'} />;
    case 'messages':
      return <MessagingPage />;
    case 'dashboard-student':
      return <StudentDashboardPage />;
    case 'dashboard-senior':
      return <SeniorDashboardPage />;
    case 'pricing':
      return <PricingPage />;
    case 'auth':
      return <AuthPage />;
    case 'admin':
      return <AdminDashboardPage />;
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <Layout>
          <PageRouter />
        </Layout>
      </AppProvider>
    </MotionConfig>
  );
}
