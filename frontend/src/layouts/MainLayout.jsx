import { Outlet } from 'react-router-dom';
import { Footer } from '../components/Footer.jsx';
import { Navbar } from '../components/Navbar.jsx';
import { VideoPlayerModal } from '../components/VideoPlayerModal.jsx';

export function MainLayout() {
  return (
    <>
      <Navbar />
      <Outlet />
      <Footer />
      <VideoPlayerModal />
    </>
  );
}
