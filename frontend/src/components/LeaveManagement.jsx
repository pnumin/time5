import React, { useState, useEffect } from 'react';
import axios from 'axios';

const LeaveManagement = () => {
  const [events, setEvents] = useState([]);
  const [professor, setProfessor] = useState('');
  const [title, setTitle] = useState('연차');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [timeOptions, setTimeOptions] = useState([]);

  const fetchEvents = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/events');
      setEvents(response.data.events);
    } catch (err) {
      setError('연차 목록을 불러오는 중 오류가 발생했습니다.');
    }
  };

  const fetchTimeSlots = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/timeslots');
      const entries = Object.entries(response.data || {})
        .map(([period, span]) => ({
          value: period,
          label: `${period}교시${span?.start !== undefined && span?.end !== undefined ? ` (${span.start}:00~${span.end}:00)` : ''}`,
        }))
        .sort((a, b) => Number(a.value) - Number(b.value));
      setTimeOptions(entries);
    } catch (err) {
      // 시간표 정보를 불러오지 못해도 연차 등록은 진행 가능하도록 합니다.
      setTimeOptions([]);
    }
  };

  useEffect(() => {
    fetchEvents();
    fetchTimeSlots();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!professor || !title || !startDate || !endDate) {
      setError('모든 필드를 입력해주세요.');
      return;
    }
    try {
      await axios.post('http://localhost:3001/api/events', {
        professor,
        title,
        start_date: startDate,
        end_date: endDate,
        reschedule_date: rescheduleDate || undefined,
        reschedule_time: rescheduleTime || undefined,
      });
      setMessage('연차가 성공적으로 등록되었습니다.');
      setError('');
      // Reset form
      setProfessor('');
      setTitle('연차');
      setStartDate('');
      setEndDate('');
      setRescheduleDate('');
      setRescheduleTime('');
      // Refetch events
      fetchEvents();
    } catch (err) {
      const message = err.response?.data?.message || '연차 등록 중 오류가 발생했습니다.';
      setError(message);
      setMessage('');
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`http://localhost:3001/api/events/${id}`);
      setMessage('연차가 삭제되었습니다.');
      fetchEvents();
    } catch (err) {
      setError('연차 삭제 중 오류가 발생했습니다.');
      setMessage('');
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">연차 관리</h2>
      
      {error && <p className="text-red-500 bg-red-100 p-3 rounded mb-4">{error}</p>}
      {message && <p className="text-green-500 bg-green-100 p-3 rounded mb-4">{message}</p>}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md mb-8">
        <h3 className="text-xl font-semibold mb-4">새 연차 등록</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-gray-700">교수 이름</label>
            <input type="text" value={professor} onChange={e => setProfessor(e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-gray-700">제목</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-gray-700">시작일</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-gray-700">종료일</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-gray-700">시간표 변경일자</label>
            <input 
              type="date"
              value={rescheduleDate}
              onChange={e => setRescheduleDate(e.target.value)}
              className="w-full p-2 border rounded"
            />
            <p className="text-sm text-gray-500 mt-1">연차 날짜에 강의가 있는 경우, 비어 있는 날짜를 선택하고 아래에서 교시도 함께 지정해야 합니다.</p>
          </div>
          <div className="md:col-span-2">
            <label className="block text-gray-700">시간표 변경 교시</label>
            {timeOptions.length > 0 ? (
              <select
                value={rescheduleTime}
                onChange={e => setRescheduleTime(e.target.value)}
                className="w-full p-2 border rounded"
              >
                <option value="">교시 선택</option>
                {timeOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={rescheduleTime}
                onChange={e => setRescheduleTime(e.target.value)}
                placeholder="예: 3"
                className="w-full p-2 border rounded"
              />
            )}
            <p className="text-sm text-gray-500 mt-1">비어 있는 교시를 선택해야 변경이 완료됩니다.</p>
          </div>
        </div>
        <button type="submit" className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">등록</button>
      </form>

      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-xl font-semibold mb-4">등록된 연차 목록</h3>
        <ul className="space-y-2">
          {events.map(event => (
            <li key={event.id} className="flex justify-between items-center p-2 border-b">
              <div>
                <span className="font-bold">{event.professor}</span>: {event.title} ({event.start_date} ~ {event.end_date})
                {event.reschedule_date && (
                  <span className="ml-2 text-sm text-gray-600">→ 시간표 변경일자: {event.reschedule_date}</span>
                )}
                {event.reschedule_time && (
                  <span className="ml-2 text-sm text-gray-600">· 교시: {event.reschedule_time}</span>
                )}
              </div>
              <button onClick={() => handleDelete(event.id)} className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600">삭제</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default LeaveManagement;
