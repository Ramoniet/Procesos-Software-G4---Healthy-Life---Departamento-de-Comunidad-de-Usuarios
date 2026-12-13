import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './app/AppContext.tsx';
import { Header } from './shared/components/Header.tsx';
import { Footer } from './shared/components/Footer.tsx';
import { CommunityList } from './components/CommunityList.tsx';
import { MedalNotificationCenter } from './components/MedalNotificationCenter.tsx';
import { CommunityPage } from './pages/CommunityPage.tsx';
import { ChallengesPage } from './pages/ChallengesPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { FeedPage } from './pages/FeedPage.tsx';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="flex flex-col min-h-screen">
          <Header />
          <MedalNotificationCenter />
          <Routes>
            <Route path="/" element={<CommunityList />} />
            <Route path="/comunidad/:id" element={<CommunityPage />} />
            <Route path="/retos" element={<ChallengesPage />} />
            <Route path="/feed" element={<FeedPage />} />
            {/* HU-10 — Perfil de usuario y sus medallas */}
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="/perfil/:userId" element={<ProfilePage />} />
          </Routes>
          <Footer />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
