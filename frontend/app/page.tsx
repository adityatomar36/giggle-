import Link from "next/link";
import GiggleLogo from "@/components/Hero/GiggleLogo";
import SearchBar from "@/components/Searchbar/SearchBar";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col justify-between text-gray-100 relative overflow-hidden">
      {/* Background Ambient Neon Glow Orbs (Reference Image Style) */}
      <div className="pointer-events-none fixed top-[-10%] left-[20%] w-[500px] h-[500px] rounded-full bg-purple-600/20 blur-[140px]" />
      <div className="pointer-events-none fixed bottom-[-10%] right-[20%] w-[500px] h-[500px] rounded-full bg-indigo-500/20 blur-[140px]" />

      {/* Top Navbar with Glassmorphism */}
      <header className="flex justify-end items-center gap-6 px-8 py-5 text-sm text-gray-300 backdrop-blur-md bg-[#090314]/50 border-b border-white/10 sticky top-0 z-20">
        <Link 
          href="/search?q=latest+news&category=news" 
          className="hover:text-purple-300 transition"
        >
          News
        </Link>
        <Link 
          href="/search?q=nature+wallpapers&category=images" 
          className="hover:text-purple-300 transition"
        >
          Images
        </Link>
        <Link 
          href="/settings" 
          className="hover:text-purple-300 transition"
        >
          Settings
        </Link>
        <div className="w-9 h-9 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white flex items-center justify-center font-semibold shadow-[0_0_15px_rgba(168,85,247,0.5)] border border-purple-400/30">
          G
        </div>
      </header>

      {/* Center Hero Section */}
      <main className="flex flex-col items-center justify-center px-4 -mt-12 relative z-10">
        <div className="mb-8 transform hover:scale-105 transition duration-500">
          <GiggleLogo size="large" />
        </div>
        
        {/* Search Bar Container with Neon Focus Glow */}
        <div className="w-full max-w-2xl px-4">
          <SearchBar />
        </div>
      </main>

      {/* Footer with Glassmorphism */}
      <footer className="bg-[#090314]/70 backdrop-blur-md text-xs text-gray-400 px-8 py-4 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-3 relative z-20">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
           India • Powered by Giggle Engine
        </div>
        <div className="flex gap-6">
          <Link href="/settings" className="hover:text-purple-300 transition">Privacy</Link>
          <Link href="/settings" className="hover:text-purple-300 transition">Terms</Link>
          <Link href="/settings" className="hover:text-purple-300 transition">About Giggle</Link>
        </div>
      </footer>
    </div>
  );
}