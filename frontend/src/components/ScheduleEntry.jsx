import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

const ScheduleEntry = () => {
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [subject, setSubject] = useState('');
  const [professor, setProfessor] = useState('');
  const [timeOptions, setTimeOptions] = useState([]);
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [professorOptions, setProfessorOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [timeSlotResponse, professorResponse, subjectResponse] = await Promise.all([
          axios.get('http://localhost:3001/api/timeslots'),
          axios.get('http://localhost:3001/api/professors').catch(() => ({ data: { professors: [] } })),
          axios.get('http://localhost:3001/api/subjects').catch(() => ({ data: { subjects: [] } })),
        ]);

        const entries = Object.entries(timeSlotResponse.data || {})
          .map(([period, span]) => {
            const value = String(period);
            const baseLabel = `${value}교시`;
            if (span && span.start !== undefined && span.end !== undefined) {
              return {
                value,
                label: `${baseLabel} (${span.start}:00~${span.end}:00)`
              };
            }
            return { value, label: baseLabel };
          })
          .sort((a, b) => Number(a.value) - Number(b.value));
        setTimeOptions(entries);

        const professorList = (professorResponse.data?.professors || []).map(item => {
          const subjectNames = Array.isArray(item.subjects) ? item.subjects.map(subject => subject?.name).filter(Boolean) : [];
          const detailParts = [];
          if (item.department) detailParts.push(item.department);
          if (subjectNames.length > 0) detailParts.push(`담당: ${subjectNames.join(', ')}`);
          const label = detailParts.length > 0 ? `${item.name} (${detailParts.join(' / ')})` : item.name;
          return {
            value: item.name,
            label,
            subjects: subjectNames,
          };
        });
        setProfessorOptions(professorList);

        const subjectList = (subjectResponse.data?.subjects || []).map(item => {
          const hours = item.assigned_hours;
          let label = item.name;
          if (hours !== null && hours !== undefined && hours !== '') {
            const displayHours = typeof hours === 'number' ? hours : Number(hours);
            const formatted = Number.isNaN(displayHours) ? hours : displayHours;
            label = `${item.name} (배정시간: ${formatted}시간)`;
          }
          return {
            value: item.name,
            label,
            assignedHours: item.assigned_hours,
          };
        });
        setSubjectOptions(subjectList);
      } catch (err) {
        console.error('Failed to load time slots for schedule entry:', err.message);
        setTimeOptions([]);
        setProfessorOptions([]);
        setSubjectOptions([]);
      }
    };

    fetchData();
  }, []);

  const professorSelectOptions = useMemo(() => {
    if (!subject) {
      return professorOptions;
    }
    const matching = professorOptions.filter(option => Array.isArray(option.subjects) && option.subjects.includes(subject));
    if (matching.length === 0) {
      return professorOptions;
    }
    const others = professorOptions.filter(option => !Array.isArray(option.subjects) || !option.subjects.includes(subject));
    return [...matching, ...others];
  }, [professorOptions, subject]);

  const resetForm = () => {
    setDate('');
    setStartTime('');
    setEndTime('');
    setSubject('');
    setProfessor('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!date || startTime === '' || endTime === '' || !subject || !professor) {
      setError('모든 필드를 입력해주세요.');
      return;
    }

    const numericStart = Number(startTime);
    const numericEnd = Number(endTime);

    if (Number.isNaN(numericStart) || Number.isNaN(numericEnd)) {
      setError('교시는 숫자로 입력해주세요.');
      return;
    }

    if (numericStart > numericEnd) {
      setError('시작 교시는 종료 교시보다 작거나 같아야 합니다.');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post('http://localhost:3001/api/schedules', {
        date,
        startTime: numericStart,
        endTime: numericEnd,
        subject,
        professor,
      });

      setMessage(response.data?.message || '시간표가 등록되었습니다.');
      resetForm();
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) {
        setError(err.response?.data?.message || '이미 해당 시간에 강의가 있습니다.');
      } else if (status === 400) {
        setError(err.response?.data?.message || '입력값을 확인해주세요.');
      } else {
        setError('시간표 저장 중 오류가 발생했습니다.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">시간표 입력</h2>
      <p className="mb-6 text-gray-600">일자와 시작/종료 교시를 선택한 뒤 과목과 담당 교수를 입력하면 시간표에 추가됩니다.</p>

      {error && <div className="mb-4 p-3 bg-red-100 text-red-600 rounded border border-red-200">{error}</div>}
      {message && <div className="mb-4 p-3 bg-green-100 text-green-600 rounded border border-green-200">{message}</div>}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md max-w-xl space-y-4">
        <div>
          <label className="block text-gray-700 mb-2">일자</label>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-gray-700 mb-2">교시 (시작 ~ 종료)</label>
          {timeOptions.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <select
                value={startTime}
                onChange={(event) => {
                  const value = event.target.value;
                  setStartTime(value);
                  if (endTime !== '' && Number(endTime) < Number(value)) {
                    setEndTime(value);
                  }
                }}
                className="w-full border rounded px-3 py-2"
              >
                <option value="">시작 교시 선택</option>
                {timeOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <select
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="w-full border rounded px-3 py-2"
              >
                <option value="">종료 교시 선택</option>
                {timeOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <input
                type="text"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                placeholder="시작 교시 예: 1"
                className="w-full border rounded px-3 py-2"
              />
              <input
                type="text"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                placeholder="종료 교시 예: 3"
                className="w-full border rounded px-3 py-2"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-gray-700 mb-2">과목</label>
          {subjectOptions.length > 0 ? (
            <select
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="w-full border rounded px-3 py-2"
            >
              <option value="">과목 선택</option>
              {subjectOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="w-full border rounded px-3 py-2"
              placeholder="과목명을 입력하세요"
            />
          )}
        </div>

        <div>
          <label className="block text-gray-700 mb-2">담당 교수</label>
          {professorOptions.length > 0 ? (
            <select
              value={professor}
              onChange={(event) => setProfessor(event.target.value)}
              className="w-full border rounded px-3 py-2"
            >
              <option value="">교수 선택</option>
              {professorSelectOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={professor}
              onChange={(event) => setProfessor(event.target.value)}
              className="w-full border rounded px-3 py-2"
              placeholder="교수명을 입력하세요"
            />
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`px-4 py-2 rounded text-white ${loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600'}`}
        >
          {loading ? '저장 중...' : '시간표 저장'}
        </button>
      </form>
    </div>
  );
};

export default ScheduleEntry;
