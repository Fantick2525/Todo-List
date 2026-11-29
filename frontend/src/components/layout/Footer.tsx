import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-gradient-to-r from-[#1e2f78] to-[#28358a] text-white/80 text-xs py-5 px-6 shrink-0">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-6">
        <span>2026</span>
        <span>Политика конфиденциальности</span>
        <span>Контакты</span>
      </div>
    </footer>
  );
};
