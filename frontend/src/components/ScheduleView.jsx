import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/locale/ko';
import 'react-big-calendar/lib/css/react-big-calendar.css';

moment.locale('ko');

const localizer = momentLocalizer(moment);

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

const getDisplayOrder = (time) => {
  const trimmed = String(time || '').trim();
  if (trimmed === '1') return 0;
  if (trimmed === '5') return 1;
  const numeric = parseInt(trimmed, 10);
  if (!Number.isNaN(numeric)) return 10 + numeric;
  return 99;
};

const CalendarEvent = ({ event, title, currentView }) => {
  const actualStart = event.resource?.actualStart;
  const actualEnd = event.resource?.actualEnd;

  if (currentView === 'month' || currentView === 'week' || currentView === 'day') {
    return <span>{title}</span>;
  }

  const startLabel = actualStart ? moment(actualStart).format('HH:mm') : '';
  const endLabel = actualEnd ? moment(actualEnd).format('HH:mm') : '';
  const timeLabel = startLabel && endLabel ? `${startLabel}~${endLabel} ` : '';

  return <span>{`${timeLabel}${title}`}</span>;
};

const ScheduleView = () => {
  const [schedules, setSchedules] = useState([]);
  const [timeSlotMap, setTimeSlotMap] = useState(null);
  const [professor, setProfessor] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [date, setDate] = useState(new Date());
  const [view, setView] = useState('month');
  const [dateRange, setDateRange] = useState(() => {
    const start = moment().startOf('month').toDate();
    const end = moment().endOf('month').toDate();
    return { start, end };
  });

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

  useEffect(() => {
    if (!timeSlotMap) return; // 시간 정보가 로드될 때까지 기다립니다.

    const fetchSchedules = async () => {
      setLoading(true);
      try {
        const params = {
            professor: professor || undefined,
            startDate: moment(dateRange.start).subtract(7, 'days').format('YYYY-MM-DD'),
            endDate: moment(dateRange.end).add(7, 'days').format('YYYY-MM-DD'),
        };
        const response = await axios.get('http://localhost:3001/api/schedules', { params });
        setSchedules(response.data.schedules);
        if (!error) setError(''); // Clear schedule error if successful
      } catch (err) {
        setError('시간표를 불러오는 중 오류가 발생했습니다.');
        console.error(err);
      }
      setLoading(false);
    };

    fetchSchedules();
  }, [professor, dateRange, timeSlotMap, error]);

  const handleRangeChange = (range) => {
    let start, end;
    if (Array.isArray(range)) {
      start = range[0];
      end = range[range.length - 1];
    } else {
      start = range.start;
      end = range.end;
    }
    setDateRange({ start, end });
  };

  const handleNavigate = (newDate) => {
    setDate(newDate);
  };

  const handleViewChange = (newView) => {
    setView(newView);
  };

  const switchToWeekView = useCallback((targetDate) => {
    setView('week');
    setDate(targetDate);
  }, []);

  const handleShowMore = useCallback((_, targetDate) => {
    switchToWeekView(targetDate);
  }, [switchToWeekView]);

  const handleDrillDown = useCallback((targetDate) => {
    switchToWeekView(targetDate);
  }, [switchToWeekView]);

  const handleSelectEvent = useCallback((event) => {
    if (view !== 'month') return;
    const targetDate = event?.resource?.actualStart ? moment(event.resource.actualStart).toDate() : event.start;
    switchToWeekView(targetDate);
  }, [view, switchToWeekView]);

  const formats = {
    monthHeaderFormat: 'YYYY년 M월',
    dayHeaderFormat: 'YYYY년 MMMM D일 dddd',
    dayRangeHeaderFormat: ({ start, end }, culture, local) =>
      `${local.format(start, 'YYYY년 MMMM D일')} ~ ${local.format(end, 'M월 D일')}`,
  };

  const events = useMemo(() => {
    if (!timeSlotMap) return [];

    const sortedSchedules = [...schedules].sort((a, b) => {
      const timeA = String(a.time || '').trim();
      const timeB = String(b.time || '').trim();
      const getPriority = (time) => {
        if (time === '1') return 1;
        if (time === '5') return 2;
        return 3;
      };
      const priorityA = getPriority(timeA);
      const priorityB = getPriority(timeB);
      if (priorityA !== priorityB) return priorityA - priorityB;
      return parseInt(timeA, 10) - parseInt(timeB, 10);
    });

    const mappedEvents = sortedSchedules.map(schedule => {
      const timeKey = String(schedule.time || '').trim();
      const timeInfo = timeSlotMap[timeKey];
      if (!timeInfo) return null;

      const actualStartMoment = moment(schedule.date).hour(timeInfo.start).minute(0).second(0);
      const actualEndMoment = moment(schedule.date).hour(timeInfo.end).minute(0).second(0);

      let startMoment = actualStartMoment.clone();
      let endMoment = actualEndMoment.clone();

      if (view === 'month') {
        const priority = getDisplayOrder(timeKey);
        startMoment = moment(schedule.date).startOf('day').add(priority, 'minutes');
        endMoment = startMoment.clone().add(1, 'minutes');
      }

      return {
        id: schedule.id,
        title: `${timeKey}교시 | ${schedule.professor} | ${schedule.subject}`,
        start: startMoment.toDate(),
        end: endMoment.toDate(),
        resource: {
          subject: schedule.subject,
          professor: schedule.professor,
          time: timeKey,
          actualStart: actualStartMoment.toDate(),
          actualEnd: actualEndMoment.toDate(),
          duplicateInMonth: false,
        },
      };
    }).filter(Boolean);

    if (view !== 'month') {
      return mappedEvents;
    }

    const seenByDate = new Map();
    const decorated = mappedEvents.map(event => {
      const dateKey = moment(event.start).format('YYYY-MM-DD');
      const subjectKey = event.resource.subject || '';
      const seenSubjects = seenByDate.get(dateKey) || new Set();
      const isDuplicate = seenSubjects.has(subjectKey);
      if (!isDuplicate) {
        seenSubjects.add(subjectKey);
        seenByDate.set(dateKey, seenSubjects);
      }
      return {
        ...event,
        resource: {
          ...event.resource,
          duplicateInMonth: isDuplicate,
        },
      };
    });

    decorated.sort((a, b) => {
      const dupA = a.resource.duplicateInMonth ? 1 : 0;
      const dupB = b.resource.duplicateInMonth ? 1 : 0;
      if (dupA !== dupB) return dupA - dupB;
      return moment(a.start).valueOf() - moment(b.start).valueOf();
    });

    return decorated;
  }, [schedules, timeSlotMap, view]);

  const eventPropGetter = (event) => {
    const backgroundColor = getColorForSubject(event.resource.subject);
    const order = getDisplayOrder(event.resource.time);
    const style = { backgroundColor, order };
    if (view === 'month' && event.resource.duplicateInMonth) {
      style.display = 'none';
    }
    return { style };
  };

  const components = useMemo(() => ({
    event: (props) => <CalendarEvent {...props} currentView={view} />,
  }), [view]);

  if (!timeSlotMap) {
    return <div className="p-4">교시별 시간 정보를 로딩 중입니다...</div>;
  }

  return (
    <div className="schedule-view-container p-4 h-[calc(100vh-5rem)] flex flex-col">
      <h2 className="text-2xl font-bold mb-4">시간표 조회</h2>
      <div className="mb-4">
        <input 
          type="text"
          value={professor}
          onChange={(e) => setProfessor(e.target.value)}
          placeholder="교수 이름으로 필터링..."
          className="p-2 border border-gray-300 rounded w-full md:w-1/3"
        />
      </div>

      {loading && <p>로딩 중...</p>}
      {error && <p className="text-red-500">{error}</p>}
      
      {!loading && !error && (
        <div className="flex-1">
          <Calendar
            localizer={localizer}
            events={events}
            startAccessor="start"
            endAccessor="end"
            style={{ height: '100%' }}
            views={['month', 'week', 'day']}
            view={view}
            date={date}
            onView={handleViewChange}
          onNavigate={handleNavigate}
          onRangeChange={handleRangeChange}
          onDrillDown={handleDrillDown}
          onSelectEvent={handleSelectEvent}
          eventPropGetter={eventPropGetter}
          formats={formats}
          components={components}
          popup
          drilldownView="week"
          onShowMore={handleShowMore}
            min={WORKDAY_START}
            max={WORKDAY_END}
            messages={{
              next: "다음",
              previous: "이전",
              today: "오늘",
              month: "월",
              week: "주",
              day: "일",
              agenda: "목록",
              date: "날짜",
              time: "시간",
              event: "이벤트",
              noEventsInRange: "이 범위에 이벤트가 없습니다.",
              showMore: total => `+${total} 더 보기`
            }}
          />
        </div>
      )}
    </div>
  );
};

export default ScheduleView;
