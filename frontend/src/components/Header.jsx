import React from 'react';

const Header = ({ onStart }) => {
  return (
    <header className="bg-white shadow-md">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">시간표 앱</h1>
        <nav>
          <a href="#" className="text-gray-600 hover:text-gray-800 px-3 py-2">홈</a>
          <a href="#" onClick={onStart} className="text-gray-600 hover:text-gray-800 px-3 py-2">기능</a>
          <a href="#" className="text-gray-600 hover:text-gray-800 px-3 py-2">로그인</a>
        </nav>
      </div>
    </header>
  );
};

export default Header;
