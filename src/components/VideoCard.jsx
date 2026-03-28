import { useState, useEffect, useRef } from 'react';
import { dataService } from '@/services/dataService';

export function VideoCard({ video }) {
  const url = dataService.getLocalVideoUrl(video.relativePath);
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef();
  const playTimeoutRef = useRef(null);

  useEffect(() => {
    // Usamos Intersection Observer para hacer "Lazy Load" de la carga del DOM.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsVisible(true);
          observer.disconnect(); // Una vez visto, lo dejamos en el DOM
        }
      },
      { rootMargin: '300px' }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={cardRef} className="group relative bg-white/5 backdrop-blur-md rounded-2xl overflow-hidden shadow-lg border border-white/10 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:border-indigo-500/50 flex flex-col cursor-pointer sm:min-h-[250px]">
      <div className="relative aspect-video bg-black/60 overflow-hidden flex items-center justify-center">
        
        {isVisible ? (
          <video 
            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300"
            src={url} 
            preload="metadata"
            muted
            loop
            onMouseEnter={(e) => {
              const videoElement = e.currentTarget;
              playTimeoutRef.current = setTimeout(() => {
                videoElement.play().catch(() => {});
              }, 200);
            }}
            onMouseLeave={(e) => {
              if (playTimeoutRef.current) clearTimeout(playTimeoutRef.current);
              const videoElement = e.currentTarget;
              videoElement.pause();
              videoElement.currentTime = 0;
            }}
          />
        ) : (
          <div className="w-full h-full bg-[#111] animate-pulse"></div>
        )}
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-40 transition-opacity"></div>
        
        <div className="absolute transition-transform duration-300 scale-90 group-hover:scale-110 opacity-70 group-hover:opacity-100 bg-indigo-600/80 p-3 rounded-full backdrop-blur-sm shadow-[0_0_15px_rgba(79,70,229,0.5)]">
           <svg className="w-8 h-8 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
             <path d="M8 5v14l11-7z" />
           </svg>
        </div>
      </div>
      
      <div className="p-4 flex-1 flex flex-col justify-end">
        <h3 className="text-white font-medium text-[15px] sm:text-base leading-tight line-clamp-2" title={video.name}>
          {video.name}
        </h3>
        <p className="text-gray-400 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
          Archivo Local
        </p>
      </div>
    </div>
  );
}
