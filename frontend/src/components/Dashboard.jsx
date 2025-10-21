import React, { useState } from 'react';
import DataManagement from './DataManagement';
import ScheduleView from './ScheduleView';
import ScheduleEntry from './ScheduleEntry';
import LeaveManagement from './LeaveManagement';
import ScheduleModification from './ScheduleModification';
import ExportData from './ExportData';
import BulkScheduleUpdate from './BulkScheduleUpdate';

const MENU_ITEMS = {
  HOME: '홈으로',
  DATA_MANAGEMENT: '데이터 관리',
  SCHEDULE_VIEW: '시간표 조회',
  SCHEDULE_ENTRY: '시간표 입력',
  SCHEDULE_MODIFICATION: '일정 수정',
  BULK_UPDATE: '일괄 수정',
  LEAVE_MANAGEMENT: '연차 관리',
  EXPORT_DATA: '데이터 내보내기',
};

const Dashboard = ({ onGoHome }) => {
  const [activeComponent, setActiveComponent] = useState(MENU_ITEMS.DATA_MANAGEMENT);

  const renderComponent = () => {
    switch (activeComponent) {
      case MENU_ITEMS.HOME:
        if (onGoHome) onGoHome();
        return <DataManagement />;
      case MENU_ITEMS.DATA_MANAGEMENT:
        return <DataManagement />;
      case MENU_ITEMS.SCHEDULE_VIEW:
        return <ScheduleView />;
      case MENU_ITEMS.SCHEDULE_ENTRY:
        return <ScheduleEntry />;
      case MENU_ITEMS.SCHEDULE_MODIFICATION:
        return <ScheduleModification />;
      case MENU_ITEMS.LEAVE_MANAGEMENT:
        return <LeaveManagement />;
      case MENU_ITEMS.EXPORT_DATA:
        return <ExportData />;
      case MENU_ITEMS.BULK_UPDATE:
        return <BulkScheduleUpdate />;
      default:
        return <DataManagement />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <aside className="w-64 bg-gray-800 text-white flex flex-col flex-shrink-0">
        <div className="p-4 font-bold text-xl border-b border-gray-700">시간표 관리</div>
        <nav className="flex-1 p-2">
          <ul>
            {Object.values(MENU_ITEMS).map(item => (
              <li key={item} className="mb-2">
                <a 
                  href="#" 
                  onClick={(event) => {
                    event.preventDefault();
                    if (item === MENU_ITEMS.HOME) {
                      if (onGoHome) onGoHome();
                      return;
                    }
                    setActiveComponent(item);
                  }}
                  className={`block p-2 rounded hover:bg-gray-700 ${activeComponent === item ? 'bg-gray-900' : ''}`}>
                  {item}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main className="flex-1 p-10">
        {renderComponent()}
      </main>
    </div>
  );
};

export default Dashboard;
