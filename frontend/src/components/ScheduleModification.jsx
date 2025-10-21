import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';
import 'moment/locale/ko';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';

moment.locale('ko');

const localizer = momentLocalizer(moment);
const DnDCalendar = withDragAndDrop(Calendar);

const subjectColorMap = {};
const colors = ['#f56a00', '#7265e6', '#ffbf00', '#00a2ae', '#1890ff', '#f5222d', '#52c41a', '#eb2f96'];
let colorIndex = 0;

const WORKDAY_START = new Date(1970, 0, 1, 9, 0, 0);
const WORKDAY_END = new Date(1970, 0, 1, 18, 0, 0);

const getColorForSubject = (subject) => {
  if (!subjectColorMap[subject]) {
    subjectColorMap[subject] = colors[colorIndex % colors.length];
    colorIndex++;
  }
  return subjectColorMap[subject];
};

const ScheduleModification = () => {
  const [schedules, setSchedules] = useState([]);
  const [timeSlotMap, setTimeSlotMap] = useState(null);
  const [professorToEdit, setProfessorToEdit] = useState(''); // 수정할 교수 이름
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [date, setDate] = useState(new Date());
  const [view, setView] = useState('week');

  useEffect(() => {
    const fetchTimeSlots = async () => {
      try {
        const response = await axios.get('http://localhost:3001/api/timeslots');
        setTimeSlotMap(response.data);
      } catch (err) {
        setError('교시별 시간 정보를 불러오는 데 실패했습니다.');
      }
    };
    fetchTimeSlots();
  }, []);

  const fetchAllSchedules = async () => {
    if (!timeSlotMap) return;
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:3001/api/schedules');
      setSchedules(response.data.schedules);
      if (!error.includes('시간 정보')) setError('');
    } catch (err) {
      setError('전체 시간표를 불러오는 중 오류가 발생했습니다.');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAllSchedules();
  }, [timeSlotMap]);

  const handleEventDrop = async ({ event, start, end }) => {
    const newDate = moment(start).format('YYYY-MM-DD');
    const startHour = moment(start).hour();
    const newTime = Object.keys(timeSlotMap).find(key => timeSlotMap[key].start === startHour);

    if (!newTime) {
      alert('유효하지 않은 시간으로 이동했습니다.');
      return;
    }

    try {
      await axios.put(`http://localhost:3001/api/schedules/${event.id}`, {
        date: newDate,
        time: newTime,
        professor: event.resource.professor,
      });
      setMessage('일정이 성공적으로 수정되었습니다.');
      setTimeout(() => setMessage(''), 3000);
      fetchAllSchedules(); // 전체 데이터 다시 로드
    } catch (err) {
      alert(`일정 수정 실패: ${err.response?.data?.message || err.message}`);
      fetchAllSchedules(); // Revert
    }
  };

  const handleDraggable = (event) => {
    if (!professorToEdit) return false; // 입력된 교수 이름이 없으면 드래그 불가
    return event.resource.professor === professorToEdit;
  };
  
  const handleNavigate = (newDate) => setDate(newDate);
  const handleViewChange = (newView) => setView(newView);

  const formats = {
    dayRangeHeaderFormat: ({ start, end }) =>
      `${moment(start).format('YYYY-MM-DD')} ~ ${moment(end).format('YYYY-MM-DD')}`,
  };

  const events = useMemo(() => {
    if (!timeSlotMap) return [];
    return schedules.map(schedule => {
      const timeKey = String(schedule.time || '').trim();
      const timeInfo = timeSlotMap[timeKey];
      if (!timeInfo) return null;

      const startDate = moment(schedule.date).hour(timeInfo.start).minute(0).second(0).toDate();
      const endDate = moment(schedule.date).hour(timeInfo.end).minute(0).second(0).toDate();

      return {
        id: schedule.id,
        title: `${timeKey}교시 | ${schedule.professor} | ${schedule.subject}`,
        start: startDate,
        end: endDate,
        resource: { subject: schedule.subject, professor: schedule.professor, time: timeKey },
      };
    }).filter(Boolean);
  }, [schedules, timeSlotMap]);

  const eventPropGetter = (event) => ({
    style: {
      backgroundColor: getColorForSubject(event.resource.subject),
      opacity: professorToEdit && event.resource.professor !== professorToEdit ? 0.5 : 1,
    }
  });

  if (!timeSlotMap) {
    return <div className="p-4">교시별 시간 정보를 로딩 중입니다...</div>;
  }

  return (
    <div className="schedule-modification-container p-4 h-[calc(100vh-5rem)] flex flex-col">
      <h2 className="text-2xl font-bold mb-4">일정 수정 (드래그 앤 드롭)</h2>
      <p className="mb-4">전체 시간표가 표시됩니다. 수정할 교수의 이름을 입력하면 해당 교수의 강의만 드래그할 수 있습니다.</p>
      
      {message && <p className="text-green-500 bg-green-100 p-3 rounded mb-4">{message}</p>}

      <div className="mb-4">
        <input 
          type="text"
          value={professorToEdit}
          onChange={(e) => setProfessorToEdit(e.target.value)}
          placeholder="수정할 교수의 이름을 입력하세요..."
          className="p-2 border rounded w-full md:w-1/3"
        />
      </div>

      {loading && <p>로딩 중...</p>}
      {error && <p className="text-red-500">{error}</p>}
      
      {!loading && !error && (
        <div className="flex-1">
          <DnDCalendar
            localizer={localizer}
            events={events}
            startAccessor="start"
            endAccessor="end"
            style={{ height: '100%' }}
            views={['week', 'day']}
            view={view}
            date={date}
            onView={handleViewChange}
            onNavigate={handleNavigate}
            onEventDrop={handleEventDrop}
            eventPropGetter={eventPropGetter}
            draggableAccessor={handleDraggable}
            min={WORKDAY_START}
            max={WORKDAY_END}
            formats={formats}
            messages={{ next: ">", previous: "<", today: "오늘", week: "주", day: "일" }}
          />
        </div>
      )}
    </div>
  );
};

export default ScheduleModification;
