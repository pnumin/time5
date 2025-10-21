import React, { useState } from 'react';
import axios from 'axios';

const ExportData = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleExport = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!startDate || !endDate) {
      setError('시작일과 종료일을 모두 선택해주세요.');
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setError('종료일은 시작일보다 빠를 수 없습니다.');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get('http://localhost:3001/api/export', {
        params: { startDate, endDate },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });

      let filename = `schedules_${startDate}_${endDate}.xlsx`;
      const disposition = response.headers && response.headers['content-disposition'];
      if (disposition) {
        const match = disposition.match(/filename\*=UTF-8''(.+)/);
        if (match && match[1]) {
          filename = decodeURIComponent(match[1]);
        } else {
          const simpleMatch = disposition.match(/filename="?([^";]+)"?/);
          if (simpleMatch && simpleMatch[1]) {
            filename = simpleMatch[1];
          }
        }
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setMessage('엑셀 파일 다운로드가 시작되었습니다.');
    } catch (err) {
      const status = err.response?.status;
      if (status === 400) {
        setError('유효한 날짜 범위를 선택해주세요.');
      } else {
        setError('데이터 내보내기 중 오류가 발생했습니다.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">데이터 내보내기</h2>
      <p className="mb-6 text-gray-600">기간을 선택하면 해당 범위의 시간표를 엑셀 파일로 내려받을 수 있습니다.</p>

      {error && <div className="mb-4 p-3 bg-red-100 text-red-600 rounded border border-red-200">{error}</div>}
      {message && <div className="mb-4 p-3 bg-green-100 text-green-600 rounded border border-green-200">{message}</div>}

      <form onSubmit={handleExport} className="bg-white p-6 rounded-lg shadow-md max-w-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-gray-700 mb-2">시작일</label>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2">종료일</label>
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className={`px-4 py-2 rounded text-white ${loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600'}`}
        >
          {loading ? '내보내는 중...' : '엑셀로 내보내기'}
        </button>
      </form>
    </div>
  );
};

export default ExportData;
