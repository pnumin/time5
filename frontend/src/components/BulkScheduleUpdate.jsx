import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

const BulkScheduleUpdate = () => {
  const [sourceDate, setSourceDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [timeSlotMap, setTimeSlotMap] = useState({});
  const [timeOptions, setTimeOptions] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [selectionState, setSelectionState] = useState({});
  const [targetSchedules, setTargetSchedules] = useState([]);
  const [targetTakenTimes, setTargetTakenTimes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchingSchedules, setFetchingSchedules] = useState(false);
  const [fetchingTargetSchedules, setFetchingTargetSchedules] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchTimeSlots = useCallback(async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/timeslots');
      const data = response.data || {};
      setTimeSlotMap(data);

      const entries = Object.entries(data)
        .map(([period, span]) => {
          const value = String(period);
          const baseLabel = value + '교시';
          let label = baseLabel;
          if (span && span.start !== undefined && span.end !== undefined) {
            label = baseLabel + ' (' + span.start + ':00~' + span.end + ':00)';
          }
          return { value, label };
        })
        .sort((a, b) => Number(a.value) - Number(b.value));

      setTimeOptions(entries);
    } catch (err) {
      console.error('Failed to load time slots for bulk update:', err.message);
      setTimeSlotMap({});
      setTimeOptions([]);
    }
  }, []);

  const loadSchedules = useCallback(async (date) => {
    if (!date) {
      setSchedules([]);
      setSelectionState({});
      return;
    }

    setFetchingSchedules(true);
    try {
      const response = await axios.get('http://localhost:3001/api/schedules', {
        params: { startDate: date, endDate: date },
      });
      const list = Array.isArray(response.data && response.data.schedules) ? response.data.schedules : [];
      setSchedules(list);

      const initialSelection = {};
      list.forEach(schedule => {
        initialSelection[schedule.id] = { selected: false, time: '' };
      });
      setSelectionState(initialSelection);
    } catch (err) {
      console.error('Failed to load schedules for bulk update:', err.message);
      setSchedules([]);
      setSelectionState({});
      setError('선택한 일자의 시간을 불러오는 중 오류가 발생했습니다.');
      setMessage('');
    } finally {
      setFetchingSchedules(false);
    }
  }, []);

  const loadTargetSchedules = useCallback(async (date) => {
    if (!date) {
      setTargetSchedules([]);
      setTargetTakenTimes([]);
      return;
    }

    setFetchingTargetSchedules(true);
    try {
      const response = await axios.get('http://localhost:3001/api/schedules', {
        params: { startDate: date, endDate: date },
      });
      const list = Array.isArray(response.data && response.data.schedules) ? response.data.schedules : [];
      setTargetSchedules(list);
      const taken = list
        .map(item => String(item.time || '').trim())
        .filter(time => time !== '');
      setTargetTakenTimes(taken);
    } catch (err) {
      console.error('Failed to load target date schedules for bulk update:', err.message);
      setTargetSchedules([]);
      setTargetTakenTimes([]);
      setError('변경 일자의 시간을 불러오는 중 오류가 발생했습니다.');
      setMessage('');
    } finally {
      setFetchingTargetSchedules(false);
    }
  }, []);

  useEffect(() => {
    fetchTimeSlots();
  }, [fetchTimeSlots]);

  useEffect(() => {
    if (sourceDate) {
      loadSchedules(sourceDate);
    } else {
      setSchedules([]);
      setSelectionState({});
    }
  }, [sourceDate, loadSchedules]);

  useEffect(() => {
    if (targetDate) {
      loadTargetSchedules(targetDate);
      setSelectionState(prev => {
        const updated = {};
        Object.entries(prev).forEach(([id, state]) => {
          updated[id] = {
            selected: state.selected,
            time: state.selected ? '' : '',
          };
        });
        return updated;
      });
    } else {
      setTargetSchedules([]);
      setTargetTakenTimes([]);
      setSelectionState(prev => {
        const updated = {};
        Object.entries(prev).forEach(([id, state]) => {
          updated[id] = { selected: state.selected, time: '' };
        });
        return updated;
      });
    }
  }, [targetDate, loadTargetSchedules]);

  const scheduleLookup = useMemo(() => {
    const map = {};
    schedules.forEach(schedule => {
      map[schedule.id] = schedule;
    });
    return map;
  }, [schedules]);

  const targetTakenTimeSet = useMemo(() => {
    const set = new Set();
    targetTakenTimes.forEach(time => {
      set.add(String(time));
    });
    return set;
  }, [targetTakenTimes]);

  const selectedTimeCounts = useMemo(() => {
    const counts = {};
    Object.values(selectionState).forEach(state => {
      if (state.selected && state.time) {
        const key = String(state.time);
        counts[key] = (counts[key] || 0) + 1;
      }
    });
    return counts;
  }, [selectionState]);

  const handleCheckboxChange = (scheduleId, originalTime) => (event) => {
    const checked = event.target.checked;
    setSelectionState(prev => ({
      ...prev,
      [scheduleId]: {
        selected: checked,
        time: checked ? (prev[scheduleId] && prev[scheduleId].time ? prev[scheduleId].time : String(originalTime || '')) : '',
      },
    }));
    setMessage('');
    setError('');
  };

  const handleTimeChange = (scheduleId) => (event) => {
    const value = event.target.value;
    setSelectionState(prev => ({
      ...prev,
      [scheduleId]: {
        selected: prev[scheduleId] ? !!prev[scheduleId].selected : false,
        time: value,
      },
    }));
    setMessage('');
    setError('');
  };

  const getTimeLabel = (time) => {
    const key = String(time || '');
    const slot = timeSlotMap[key];
    if (!slot || slot.start === undefined || slot.end === undefined) {
      return key + '교시';
    }
    return key + '교시 (' + slot.start + ':00~' + slot.end + ':00)';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!sourceDate || !targetDate) {
      setError('변경할 일자와 변경 일자를 모두 선택해주세요.');
      return;
    }

    const selectedEntries = Object.entries(selectionState).filter(([, state]) => state.selected);
    if (selectedEntries.length === 0) {
      setError('이동할 일정을 선택해주세요.');
      return;
    }

    const missingTime = selectedEntries.filter(([, state]) => !state.time);
    if (missingTime.length > 0) {
      setError('선택한 일정의 이동 교시를 모두 지정해주세요.');
      return;
    }

    const updates = selectedEntries.map(([id, state]) => ({ id: Number(id), time: String(state.time) }));

    const duplicateCounter = {};
    updates.forEach(update => {
      duplicateCounter[update.time] = (duplicateCounter[update.time] || 0) + 1;
    });
    const duplicatedTimes = Object.keys(duplicateCounter).filter(key => duplicateCounter[key] > 1);
    if (duplicatedTimes.length > 0) {
      setError('선택한 일정 중 ' + duplicatedTimes.join(', ') + '교시가 중복되었습니다. 각 강의를 서로 다른 교시로 이동해주세요.');
      return;
    }

    const unavailable = updates.filter(update => targetTakenTimeSet.has(update.time));
    if (unavailable.length > 0) {
      const times = unavailable.map(update => update.time + '교시').join(', ');
      setError(targetDate + '의 ' + times + '에는 이미 수업이 있습니다. 다른 교시를 선택해주세요.');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post('http://localhost:3001/api/schedules/bulk-update', {
        sourceDate,
        targetDate,
        updates,
      });
      const data = response.data || {};
      const failures = Array.isArray(data.failures) ? data.failures : [];

      if (failures.length > 0) {
        const failureMessages = failures.map(failure => {
          const schedule = scheduleLookup[failure.id];
          const base = schedule ? schedule.professor + ' / ' + schedule.subject : 'ID ' + failure.id;
          return base + ': ' + failure.reason;
        });
        setError(failureMessages.join('\n'));
      } else {
        setError('');
      }

      setMessage(data.message || '일정이 이동되었습니다.');
      await loadSchedules(sourceDate);
      await loadTargetSchedules(targetDate);
    } catch (err) {
      const response = err.response && err.response.data;
      const failures = response && Array.isArray(response.failures) ? response.failures : [];

      if (failures.length > 0) {
        const failureMessages = failures.map(failure => {
          const schedule = scheduleLookup[failure.id];
          const base = schedule ? schedule.professor + ' / ' + schedule.subject : 'ID ' + failure.id;
          return base + ': ' + failure.reason;
        });
        setError(failureMessages.join('\n'));
      } else {
        setError(response && response.message ? response.message : '일괄 수정 중 오류가 발생했습니다.');
      }

      if (response && Array.isArray(response.success) && response.success.length > 0 && response.message) {
        setMessage(response.message);
        await loadSchedules(sourceDate);
        await loadTargetSchedules(targetDate);
      } else {
        setMessage('');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bulk-schedule-update p-4">
      <h2 className="text-2xl font-bold mb-4">시간표 일괄 수정</h2>
      <p className="mb-6 text-gray-600">변경할 일자를 선택하면 해당 날짜의 모든 강의가 조회됩니다. 이동할 강의를 복수 선택한 뒤 변경 일자와 교시를 지정하세요.</p>

      {error && (
        <div className="mb-4 whitespace-pre-line p-3 bg-red-100 text-red-600 rounded border border-red-200">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 p-3 bg-green-100 text-green-600 rounded border border-green-200">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="block text-gray-700 mb-2">변경할 일자</label>
            <input
              type="date"
              value={sourceDate}
              onChange={(event) => {
                setSourceDate(event.target.value);
                setMessage('');
                setError('');
              }}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-gray-700 mb-2">변경 일자</label>
            <input
              type="date"
              value={targetDate}
              onChange={(event) => {
                setTargetDate(event.target.value);
                setMessage('');
                setError('');
              }}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-3">선택한 일자의 강의 목록</h3>
          {fetchingSchedules ? (
            <p className="text-gray-500">일정을 불러오는 중입니다...</p>
          ) : schedules.length === 0 ? (
            <p className="text-gray-500">표시할 강의가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-200 text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-2 border-b text-left">선택</th>
                    <th className="p-2 border-b text-left">교시</th>
                    <th className="p-2 border-b text-left">과목</th>
                    <th className="p-2 border-b text-left">담당 교수</th>
                    <th className="p-2 border-b text-left">변경 교시</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map(schedule => {
                    const selection = selectionState[schedule.id] || { selected: false, time: '' };
                    return (
                      <tr key={schedule.id} className="border-b last:border-b-0">
                        <td className="p-2 border-r">
                          <input
                            type="checkbox"
                            checked={selection.selected}
                            onChange={handleCheckboxChange(schedule.id, schedule.time)}
                          />
                        </td>
                        <td className="p-2 border-r">{getTimeLabel(schedule.time)}</td>
                        <td className="p-2 border-r">{schedule.subject}</td>
                        <td className="p-2 border-r">{schedule.professor}</td>
                        <td className="p-2">
                          <select
                            value={selection.time}
                            onChange={handleTimeChange(schedule.id)}
                            disabled={!selection.selected}
                            className="w-full border rounded px-2 py-1"
                          >
                            <option value="">교시 선택</option>
                            {timeOptions.map(option => {
                              const optionValue = String(option.value);
                              const isTaken = targetTakenTimeSet.has(optionValue);
                              const selectedCount = selectedTimeCounts[optionValue] || 0;
                              const isUsedByOthers = selection.selected && selection.time === optionValue
                                ? selectedCount > 1
                                : selectedCount > 0;
                              const targetLabel = targetDate || '선택한 날짜';
                              let reason = '';
                              if (isTaken) {
                                reason = targetLabel + '에 이미 수업이 있습니다.';
                              } else if (isUsedByOthers) {
                                reason = '다른 선택한 일정이 이미 이 교시를 사용 중입니다.';
                              }
                              return (
                                <option
                                  key={option.value}
                                  value={option.value}
                                  disabled={isTaken || isUsedByOthers}
                                  title={reason}
                                >
                                  {option.label}
                                </option>
                              );
                            })}
                          </select>
                          {selection.selected && selection.time && targetTakenTimeSet.has(String(selection.time)) && (
                            <p className="text-xs text-red-500 mt-1">이미 수업이 있는 교시입니다. 다른 교시를 선택해주세요.</p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-3">변경 일자의 현재 강의</h3>
          {!targetDate ? (
            <p className="text-gray-500">변경 일자를 먼저 선택하세요.</p>
          ) : fetchingTargetSchedules ? (
            <p className="text-gray-500">변경 일자의 일정을 불러오는 중입니다...</p>
          ) : targetSchedules.length === 0 ? (
            <p className="text-gray-500">선택한 변경 일자에는 등록된 강의가 없습니다.</p>
          ) : (
            <ul className="list-disc ml-5 text-sm text-gray-700 space-y-1">
              {targetSchedules.map(schedule => (
                <li key={'target-' + schedule.id}>
                  {getTimeLabel(schedule.time)} - {schedule.subject} ({schedule.professor})
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className={'px-4 py-2 rounded text-white ' + (loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600')}
        >
          {loading ? '처리 중...' : '선택한 일정 이동'}
        </button>
      </form>
    </div>
  );
};

export default BulkScheduleUpdate;
