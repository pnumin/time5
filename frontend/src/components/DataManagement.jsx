import React, { useMemo, useState } from 'react';
import axios from 'axios';

const DataManagement = () => {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState('');
  const [uploadType, setUploadType] = useState('schedule');

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const typeMeta = useMemo(() => ({
    schedule: {
      label: '시간표 업로드',
      description: '필수 컬럼: 일자, 교시, 과목, 교수',
      helper: '일자는 YYYY-MM-DD 형식 또는 Excel 날짜 형식이어야 합니다.'
    },
    professor: {
      label: '교수 등록',
      description: '필수 컬럼: 교수명, 담당과목 (선택 컬럼: 학과)',
      helper: '여러 과목은 쉼표(,)로 구분해주세요. 담당 과목은 교과목 업로드에서 등록된 과목명과 일치해야 합니다.'
    },
    subject: {
      label: '교과목 등록',
      description: '필수 컬럼: 과목명, 배정시간 (선택 컬럼: 과목코드)',
      helper: '배정시간은 숫자로 입력해주세요. 과목코드가 있다면 함께 등록할 수 있습니다.'
    }
  }), []);

  const handleUpload = async () => {
    if (!file) {
      setMessage('엑셀 파일을 선택해주세요.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', uploadType);

    try {
      const response = await axios.post('http://localhost:3001/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setMessage(response.data);
    } catch (error) {
      setMessage('파일 업로드 중 오류가 발생했습니다: ' + error.message);
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">데이터 관리 (Excel 업로드)</h2>
      <div className="mb-4 space-y-2">
        <label className="block text-gray-700 font-medium">업로드 유형</label>
        <div className="grid gap-2 md:grid-cols-3">
          {Object.entries(typeMeta).map(([value, meta]) => (
            <label key={value} className={`flex items-center space-x-2 border rounded px-3 py-2 cursor-pointer ${uploadType === value ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
              <input
                type="radio"
                name="uploadType"
                value={value}
                checked={uploadType === value}
                onChange={() => setUploadType(value)}
              />
              <span>{meta.label}</span>
            </label>
          ))}
        </div>
        <div className="rounded border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
          <p>{typeMeta[uploadType].description}</p>
          <p className="mt-1 text-xs text-gray-500">{typeMeta[uploadType].helper}</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <input 
          type="file" 
          accept=".xlsx, .xls" 
          onChange={handleFileChange} 
          className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-violet-50 file:text-violet-700 hover:file:bg-violet-100 md:flex-1"/>
        <button onClick={handleUpload} className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 whitespace-nowrap">
          업로드
        </button>
      </div>
      {message && <p className="mt-4 text-sm text-gray-600">{message}</p>}
    </div>
  );
};

export default DataManagement;
