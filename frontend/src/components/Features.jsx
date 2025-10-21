import React from 'react';
import { FaFileUpload, FaCalendarAlt, FaUserClock } from 'react-icons/fa';

const Features = () => {
  const features = [
    {
      icon: <FaFileUpload className="text-4xl text-indigo-600 mb-4" />,
      title: '간편한 Excel 업로드',
      description: 'Excel 파일을 사용하여 마스터 시간표를 빠르게 업로드하고 업데이트하세요.',
    },
    {
      icon: <FaCalendarAlt className="text-4xl text-indigo-600 mb-4" />,
      title: '직관적인 캘린더 뷰',
      description: '익숙한 Google 캘린더와 유사한 인터페이스에서 일정을 확인하세요.',
    },
    {
      icon: <FaUserClock className="text-4xl text-indigo-600 mb-4" />,
      title: '교수 일정 관리',
      description: '개인 일정을 관리하고, 휴가를 요청하고, 수업 일정을 쉽게 변경하세요.',
    },
  ];

  return (
    <section className="bg-gray-100 py-20">
      <div className="container mx-auto px-4">
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-12">주요 기능</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div key={index} className="bg-white p-8 rounded-lg shadow-md text-center">
              {feature.icon}
              <h3 className="text-xl font-bold text-gray-800 mb-2">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;
