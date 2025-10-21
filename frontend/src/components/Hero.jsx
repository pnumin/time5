import React from 'react';

const Hero = ({ onStart }) => {
  return (
    <section className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white">
      <div className="container mx-auto px-4 py-24 text-center">
        <h2 className="text-4xl font-bold mb-4">손쉬운 시간표 관리</h2>
        <p className="text-lg mb-8">일정 관리 프로세스를 간소화하고 시간을 효율적으로 관리하세요.</p>
        <a href="#" onClick={onStart} className="bg-white text-indigo-600 font-bold py-3 px-6 rounded-full hover:bg-gray-200">시작하기</a>
      </div>
    </section>
  );
};

export default Hero;
