const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const multer = require('multer');
const xlsx = require('xlsx');
const moment = require('moment');

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

const db = new sqlite3.Database('./schedule.db', (err) => {
  if (err) console.error(err.message);
  else console.log('Connected to the schedule database.');
});

const initializeSchema = () => {
  db.run('PRAGMA foreign_keys = ON');

  db.run(`CREATE TABLE IF NOT EXISTS schedules (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, time TEXT NOT NULL, subject TEXT NOT NULL, professor TEXT NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL, professor TEXT NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS professors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, department TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS subjects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, assigned_hours REAL, code TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS professor_subjects (professor_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, PRIMARY KEY (professor_id, subject_id), FOREIGN KEY (professor_id) REFERENCES professors(id) ON DELETE CASCADE, FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE)`);
};

const ensureEventSchema = () => {
  db.all('PRAGMA table_info(events)', [], (err, columns) => {
    if (err) {
      console.error('Failed to inspect events table schema:', err.message);
      return;
    }
    const columnNames = Array.isArray(columns) ? columns.map(column => column.name) : [];
    if (!columnNames.includes('reschedule_date')) {
      db.run('ALTER TABLE events ADD COLUMN reschedule_date TEXT', (alterErr) => {
        if (alterErr) {
          console.error('Failed to add reschedule_date column:', alterErr.message);
        }
      });
    }
    if (!columnNames.includes('reschedule_time')) {
      db.run('ALTER TABLE events ADD COLUMN reschedule_time TEXT', (alterErr) => {
        if (alterErr) {
          console.error('Failed to add reschedule_time column:', alterErr.message);
        }
      });
    }
  });
};

const ensureFacultySchema = () => {
  db.all('PRAGMA table_info(subjects)', [], (err, columns) => {
    if (err) {
      console.error('Failed to inspect subjects table schema:', err.message);
      return;
    }
    const columnNames = Array.isArray(columns) ? columns.map(column => column.name) : [];

    if (!columnNames || columnNames.length === 0) {
      db.run(`CREATE TABLE IF NOT EXISTS subjects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, assigned_hours REAL, code TEXT)`, (createErr) => {
        if (createErr) {
          console.error('Failed to create subjects table:', createErr.message);
          return;
        }
        ensureFacultySchema();
      });
      return;
    }

    if (!columnNames.includes('assigned_hours')) {
      db.run('ALTER TABLE subjects ADD COLUMN assigned_hours REAL', (alterErr) => {
        if (alterErr) {
          console.error('Failed to add assigned_hours column:', alterErr.message);
        }
      });
    }
    if (!columnNames.includes('code')) {
      db.run('ALTER TABLE subjects ADD COLUMN code TEXT', (alterErr) => {
        if (alterErr) {
          console.error('Failed to add code column to subjects:', alterErr.message);
        }
      });
    }
  });
};

db.serialize(() => {
  initializeSchema();
  ensureEventSchema();
  ensureFacultySchema();
});

const dbGet = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});

const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function(err) {
    if (err) reject(err);
    else resolve({ lastID: this.lastID, changes: this.changes });
  });
});

const normalizeAssignedHours = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  if (!text) return null;
  const sanitized = text.replace(/[^0-9.]/g, '');
  if (!sanitized) return null;
  const numeric = Number(sanitized);
  return Number.isNaN(numeric) ? null : numeric;
};

const splitSubjects = (value) => {
  if (!value && value !== 0) return [];
  if (Array.isArray(value)) {
    return value.map(item => String(item).trim()).filter(Boolean);
  }
  return String(value)
    .split(/[,;\/]/)
    .map(part => part.trim())
    .filter(Boolean);
};

app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).send('No file uploaded.');

  const uploadType = req.body?.type || 'schedule';

  try {
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(worksheet, { cellDates: true });

    if (uploadType === 'schedule') {
      if (data.length > 0) {
        const firstRow = data[0];
        const requiredColumns = ['일자', '교시', '과목', '교수'];
        const missingColumns = requiredColumns.filter(col => !Object.prototype.hasOwnProperty.call(firstRow, col));
        if (missingColumns.length > 0) {
          return res.status(400).send(`엑셀 파일에 다음 필수 컬럼이 없습니다: ${missingColumns.join(', ')}`);
        }
      }

      let insertedCount = 0;
      await dbRun('BEGIN TRANSACTION');
      try {
        await dbRun('DELETE FROM schedules');
        for (const row of data) {
          const rawDate = row['일자'];
          const period = String(row['교시'] ?? '').trim();
          const subjectName = String(row['과목'] ?? '').trim();
          const professorName = String(row['교수'] ?? '').trim();
          if (!rawDate || !period || !subjectName || !professorName) {
            continue;
          }

          let formattedDate;
          if (typeof rawDate === 'number') {
            const jsDate = new Date(Date.UTC(0, 0, rawDate - 1));
            formattedDate = moment(jsDate).format('YYYY-MM-DD');
          } else {
            const dateMoment = moment(rawDate);
            if (!dateMoment.isValid()) {
              continue;
            }
            formattedDate = dateMoment.format('YYYY-MM-DD');
          }

          await dbRun('INSERT INTO schedules (date, time, subject, professor) VALUES (?, ?, ?, ?)', [formattedDate, period, subjectName, professorName]);
          insertedCount += 1;
        }
        await dbRun('COMMIT');
      } catch (error) {
        await dbRun('ROLLBACK').catch(() => {});
        console.error('Failed to save schedules:', error.message);
        return res.status(500).send('시간표 데이터를 저장하는 중 오류가 발생했습니다.');
      }

      return res.send(`${insertedCount}건의 시간표 정보를 등록했습니다.`);
    }

    if (uploadType === 'subject') {
      if (data.length > 0) {
        const firstRow = data[0];
        const requiredColumns = ['과목명', '배정시간'];
        const missingColumns = requiredColumns.filter(col => !Object.prototype.hasOwnProperty.call(firstRow, col));
        if (missingColumns.length > 0) {
          return res.status(400).send(`엑셀 파일에 다음 필수 컬럼이 없습니다: ${missingColumns.join(', ')}`);
        }
      }

      let insertedCount = 0;
      let invalidRows = 0;
      await dbRun('BEGIN TRANSACTION');
      try {
        await dbRun('DELETE FROM professor_subjects');
        await dbRun('DELETE FROM subjects');
        for (const [index, row] of data.entries()) {
          const name = String(row['과목명'] ?? '').trim();
          const assignedHours = normalizeAssignedHours(row['배정시간']);
          const code = row['과목코드'] ? String(row['과목코드']).trim() : null;
          if (!name || assignedHours === null) {
            invalidRows += 1;
            continue;
          }
          await dbRun('INSERT INTO subjects (name, assigned_hours, code) VALUES (?, ?, ?)', [name, assignedHours, code || null]);
          insertedCount += 1;
        }
        await dbRun('COMMIT');
      } catch (error) {
        await dbRun('ROLLBACK').catch(() => {});
        console.error('Failed to save subjects:', error.message);
        return res.status(500).send('교과목 데이터를 저장하는 중 오류가 발생했습니다.');
      }

      let message = `${insertedCount}건의 교과목 정보를 등록했습니다.`;
      if (invalidRows > 0) {
        message += ` (배정시간이 없거나 잘못된 행 ${invalidRows}건 제외)`;
      }
      return res.send(message);
    }

    if (uploadType === 'professor') {
      if (data.length > 0) {
        const firstRow = data[0];
        const requiredColumns = ['교수명', '담당과목'];
        const missingColumns = requiredColumns.filter(col => !Object.prototype.hasOwnProperty.call(firstRow, col));
        if (missingColumns.length > 0) {
          return res.status(400).send(`엑셀 파일에 다음 필수 컬럼이 없습니다: ${missingColumns.join(', ')}`);
        }
      }

      let insertedCount = 0;
      const missingSubjects = new Set();
      const unassignedProfessors = new Set();
      await dbRun('BEGIN TRANSACTION');
      try {
        await dbRun('DELETE FROM professor_subjects');
        await dbRun('DELETE FROM professors');
        for (const row of data) {
          const name = String(row['교수명'] ?? '').trim();
          if (!name) {
            continue;
          }
          const department = row['학과'] ? String(row['학과']).trim() : null;
          const subjectNames = splitSubjects(row['담당과목']);

          const insertResult = await dbRun('INSERT INTO professors (name, department) VALUES (?, ?)', [name, department]);
          insertedCount += 1;

          if (subjectNames.length === 0) {
            unassignedProfessors.add(name);
          }

          for (const subjectName of subjectNames) {
            const subjectRow = await dbGet('SELECT id FROM subjects WHERE name = ?', [subjectName]);
            if (!subjectRow) {
              missingSubjects.add(subjectName);
              continue;
            }
            await dbRun('INSERT OR IGNORE INTO professor_subjects (professor_id, subject_id) VALUES (?, ?)', [insertResult.lastID, subjectRow.id]);
          }
        }
        await dbRun('COMMIT');
      } catch (error) {
        await dbRun('ROLLBACK').catch(() => {});
        console.error('Failed to save professors:', error.message);
        return res.status(500).send('교수 데이터를 저장하는 중 오류가 발생했습니다.');
      }

      let message = `${insertedCount}건의 교수 정보를 등록했습니다.`;
      if (missingSubjects.size > 0) {
        message += ` (미등록 과목: ${Array.from(missingSubjects).join(', ')})`;
      }
      if (unassignedProfessors.size > 0) {
        message += ` (담당과목 미지정 교수: ${Array.from(unassignedProfessors).join(', ')})`;
      }
      return res.send(message);
    }

    return res.status(400).send('지원하지 않는 업로드 유형입니다.');
  } catch (error) {
    console.error('Error processing upload:', error.message);
    res.status(500).send('파일 처리 중 오류가 발생했습니다.');
  }
});

app.get('/api/schedules', (req, res) => {
  const { professor, startDate, endDate } = req.query;
  let sql = 'SELECT * FROM schedules';
  const params = [];
  const conditions = [];
  if (professor) {
    conditions.push('professor = ?');
    params.push(professor);
  }
  if (startDate && endDate) {
    conditions.push('date BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }
  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ schedules: rows });
  });
});

// 단일 시간표 항목 추가 API
app.post('/api/schedules', async (req, res) => {
  const { date, time, startTime, endTime, subject, professor } = req.body;

  if (!date || !subject || !professor) {
    return res.status(400).json({ message: '모든 필드를 입력해주세요.' });
  }

  const hasRangeInput = startTime !== undefined || endTime !== undefined;

  if (hasRangeInput) {
    if (startTime === undefined || endTime === undefined) {
      return res.status(400).json({ message: '시작 교시와 종료 교시를 모두 입력해주세요.' });
    }

    const startPeriod = Number(startTime);
    const endPeriod = Number(endTime);

    if (Number.isNaN(startPeriod) || Number.isNaN(endPeriod)) {
      return res.status(400).json({ message: '교시는 숫자로 입력해주세요.' });
    }

    if (startPeriod > endPeriod) {
      return res.status(400).json({ message: '시작 교시는 종료 교시보다 작거나 같아야 합니다.' });
    }

    let transactionStarted = false;

    try {
      await dbRun('BEGIN TRANSACTION');
      transactionStarted = true;

      const insertedIds = [];
      for (let period = startPeriod; period <= endPeriod; period++) {
        const periodString = String(period);

        const existing = await dbGet('SELECT * FROM schedules WHERE date = ? AND time = ? AND professor = ?', [date, periodString, professor]);
        if (existing) {
          const conflictError = new Error(`해당 교수는 이미 같은 시간(${date} ${period}교시)에 다른 강의가 있습니다.`);
          conflictError.status = 409;
          throw conflictError;
        }

        const result = await dbRun('INSERT INTO schedules (date, time, subject, professor) VALUES (?, ?, ?, ?)', [date, periodString, subject, professor]);
        insertedIds.push(result.lastID);
      }

      await dbRun('COMMIT');
      transactionStarted = false;

      const message = startPeriod === endPeriod
        ? '시간표가 성공적으로 추가되었습니다.'
        : `${startPeriod}교시부터 ${endPeriod}교시까지 시간표가 성공적으로 추가되었습니다.`;

      return res.status(201).json({ ids: insertedIds, message });

    } catch (error) {
      if (transactionStarted) {
        await dbRun('ROLLBACK').catch(() => {});
      }

      if (error.status === 409) {
        return res.status(409).json({ message: error.message });
      }

      console.error('Error adding schedule range:', error.message);
      return res.status(500).json({ message: '시간표 추가 중 오류가 발생했습니다.' });
    }
  }

  if (!time) {
    return res.status(400).json({ message: '교시를 입력해주세요.' });
  }

  try {
    const existing = await dbGet('SELECT * FROM schedules WHERE date = ? AND time = ? AND professor = ?', [date, time, professor]);
    if (existing) {
      return res.status(409).json({ message: `해당 교수는 이미 같은 시간(${date} ${time}교시)에 다른 강의가 있습니다.` });
    }

    const result = await dbRun('INSERT INTO schedules (date, time, subject, professor) VALUES (?, ?, ?, ?)', [date, time, subject, professor]);
    return res.status(201).json({ id: result.lastID, message: '시간표가 성공적으로 추가되었습니다.' });

  } catch (error) {
    console.error('Error adding schedule:', error.message);
    return res.status(500).json({ message: '시간표 추가 중 오류가 발생했습니다.' });
  }
});

app.get('/api/timeslots', (req, res) => {
  try {
    const workbook = xlsx.readFile('../일정.xlsx');
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(worksheet, { raw: false }); // Use raw: false to get formatted time strings

    console.log('Data from 일정.xlsx:', JSON.stringify(data, null, 2));

    const timeSlotMap = {};
    data.forEach(row => {
      const period = String(row['교시'] || '').replace('교시', '').trim();
      if (!period) return;

      let startHour, endHour;
      const startTime = row['시작시간'];
      const endTime = row['종료시간'];

      if (startTime && endTime) {
          startHour = parseInt(String(startTime).split(':')[0], 10);
          endHour = parseInt(String(endTime).split(':')[0], 10);
      }

      if (!isNaN(startHour) && !isNaN(endHour)) {
        timeSlotMap[period] = { start: startHour, end: endHour };
      }
    });

    res.json(timeSlotMap);
  } catch (error) {
    console.error('Error reading or processing 일정.xlsx:', error.message);
    res.status(500).send('Failed to load time slot information.');
  }
});

app.get('/api/events', (req, res) => {
  const { professor } = req.query;
  let sql = 'SELECT * FROM events';
  const params = [];
  if (professor) {
    sql += ' WHERE professor = ?';
    params.push(professor);
  }
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ events: rows });
  });
});

app.post('/api/events', async (req, res) => {
  const { title, start_date, end_date, professor, reschedule_date, reschedule_time } = req.body;

  if (!title || !start_date || !end_date || !professor) {
    return res.status(400).json({ message: '교수, 제목, 시작일, 종료일을 모두 입력해주세요.' });
  }

  const startMoment = moment(start_date, 'YYYY-MM-DD', true);
  const endMoment = moment(end_date, 'YYYY-MM-DD', true);
  if (!startMoment.isValid() || !endMoment.isValid()) {
    return res.status(400).json({ message: '유효한 날짜 형식(YYYY-MM-DD)이 필요합니다.' });
  }
  if (endMoment.isBefore(startMoment)) {
    return res.status(400).json({ message: '종료일은 시작일 이전일 수 없습니다.' });
  }

  const leaveDates = [];
  for (let date = startMoment.clone(); !date.isAfter(endMoment); date.add(1, 'day')) {
    leaveDates.push(date.format('YYYY-MM-DD'));
  }

  try {
    const datesWithSchedules = [];
    for (const date of leaveDates) {
      const rows = await dbAll('SELECT * FROM schedules WHERE date = ? AND professor = ?', [date, professor]);
      if (rows && rows.length > 0) {
        datesWithSchedules.push({ date, schedules: rows });
      }
    }

    if (datesWithSchedules.length > 0) {
      if (!reschedule_date || !reschedule_time) {
        return res.status(400).json({ message: '해당 날짜에 강의가 있으므로 시간표 변경 일자와 교시를 모두 입력해주세요.' });
      }

      if (datesWithSchedules.length > 1) {
        return res.status(400).json({ message: '여러 날짜의 강의를 한 번에 변경할 수 없습니다. 날짜별로 연차를 등록해주세요.' });
      }

      const { date: sourceDate, schedules: schedulesToMove } = datesWithSchedules[0];

      if (schedulesToMove.length > 1) {
        return res.status(400).json({ message: `${sourceDate}에는 여러 강의가 있어 한 번에 변경할 수 없습니다. 각 강의를 개별적으로 조정해주세요.` });
      }

      const rescheduleMoment = moment(reschedule_date, 'YYYY-MM-DD', true);
      if (!rescheduleMoment.isValid()) {
        return res.status(400).json({ message: '유효한 시간표 변경일자를 입력해주세요.' });
      }

      const rescheduleDateStr = rescheduleMoment.format('YYYY-MM-DD');
      const sanitizedTime = String(reschedule_time).trim();
      if (!sanitizedTime) {
        return res.status(400).json({ message: '유효한 교시를 선택해주세요.' });
      }

      const existingSlot = await dbGet('SELECT COUNT(*) as count FROM schedules WHERE date = ? AND time = ?', [rescheduleDateStr, sanitizedTime]);
      if (existingSlot && existingSlot.count > 0) {
        return res.status(409).json({ message: `${rescheduleDateStr} ${sanitizedTime}교시에 이미 시간표가 있습니다.` });
      }

      const scheduleRow = schedulesToMove[0];
      await dbRun('UPDATE schedules SET date = ?, time = ? WHERE id = ?', [rescheduleDateStr, sanitizedTime, scheduleRow.id]);
    }

    const insertResult = await dbRun(
      'INSERT INTO events (title, start_date, end_date, professor, reschedule_date, reschedule_time) VALUES (?, ?, ?, ?, ?, ?)',
      [
        title,
        startMoment.format('YYYY-MM-DD'),
        endMoment.format('YYYY-MM-DD'),
        professor,
        reschedule_date || null,
        reschedule_time || null,
      ],
    );
    res.json({ id: insertResult.lastID });
  } catch (error) {
    console.error('Error while registering leave:', error.message);
    res.status(500).json({ message: '연차 등록 중 오류가 발생했습니다.' });
  }
});

app.get('/api/professors', async (req, res) => {
  try {
    const rows = await dbAll(`
      SELECT 
        p.id AS professorId,
        p.name AS professorName,
        p.department,
        s.id AS subjectId,
        s.name AS subjectName
      FROM professors p
      LEFT JOIN professor_subjects ps ON ps.professor_id = p.id
      LEFT JOIN subjects s ON s.id = ps.subject_id
      ORDER BY p.name ASC, s.name ASC
    `);

    const professorMap = new Map();
    rows.forEach(row => {
      const existing = professorMap.get(row.professorId);
      if (!existing) {
        professorMap.set(row.professorId, {
          id: row.professorId,
          name: row.professorName,
          department: row.department,
          subjects: row.subjectId ? [{ id: row.subjectId, name: row.subjectName }] : [],
        });
      } else if (row.subjectId) {
        existing.subjects.push({ id: row.subjectId, name: row.subjectName });
      }
    });

    res.json({ professors: Array.from(professorMap.values()) });
  } catch (error) {
    console.error('Failed to load professors:', error.message);
    res.status(500).json({ message: '교수 목록을 불러오는 중 오류가 발생했습니다.' });
  }
});

app.get('/api/subjects', async (req, res) => {
  try {
    const rows = await dbAll('SELECT id, name, assigned_hours, code FROM subjects ORDER BY name ASC');
    res.json({ subjects: rows });
  } catch (error) {
    console.error('Failed to load subjects:', error.message);
    res.status(500).json({ message: '교과목 목록을 불러오는 중 오류가 발생했습니다.' });
  }
});

app.post('/api/schedules/bulk-update', async (req, res) => {
  const { sourceDate, targetDate, updates } = req.body;

  if (!sourceDate || !targetDate) {
    return res.status(400).json({ message: '변경할 일자와 변경일자를 모두 입력해주세요.' });
  }

  if (sourceDate === targetDate) {
    return res.status(400).json({ message: '변경일자는 원래 일자와 같을 수 없습니다.' });
  }

  if (!Array.isArray(updates) || updates.length === 0) {
    return res.status(400).json({ message: '수정할 일정을 선택해주세요.' });
  }

  const sourceMoment = moment(sourceDate, 'YYYY-MM-DD', true);
  const targetMoment = moment(targetDate, 'YYYY-MM-DD', true);

  if (!sourceMoment.isValid() || !targetMoment.isValid()) {
    return res.status(400).json({ message: '유효한 날짜 형식(YYYY-MM-DD)을 입력해주세요.' });
  }

  const sourceDateStr = sourceMoment.format('YYYY-MM-DD');
  const targetDateStr = targetMoment.format('YYYY-MM-DD');

  const normalizedUpdates = updates.map(item => ({
    id: Number(item.id),
    time: String(item.time || '').trim(),
  }));

  const invalidUpdate = normalizedUpdates.find(item => !Number.isInteger(item.id));
  if (invalidUpdate) {
    return res.status(400).json({ message: '유효하지 않은 일정 ID가 포함되어 있습니다.' });
  }

  const uniqueIds = [...new Set(normalizedUpdates.map(item => item.id))];

  const placeholders = uniqueIds.map(() => '?').join(',');
  let scheduleRows = [];
  try {
    scheduleRows = await dbAll(`SELECT * FROM schedules WHERE id IN (${placeholders})`, uniqueIds);
  } catch (error) {
    console.error('Failed to load schedules for bulk update:', error.message);
    return res.status(500).json({ message: '일정을 불러오는 중 오류가 발생했습니다.' });
  }

  const scheduleMap = new Map(scheduleRows.map(row => [row.id, row]));

  const results = {
    success: [],
    failures: [],
  };

  const usedSlots = new Set();

  for (const update of normalizedUpdates) {
    const scheduleRow = scheduleMap.get(update.id);

    if (!scheduleRow) {
      results.failures.push({ id: update.id, reason: '선택한 일정이 존재하지 않습니다.' });
      continue;
    }

    if (scheduleRow.date !== sourceDateStr) {
      results.failures.push({ id: update.id, reason: '선택된 일정이 원본 일자와 일치하지 않습니다.' });
      continue;
    }

    if (!update.time) {
      results.failures.push({ id: update.id, reason: '변경할 교시를 선택해주세요.' });
      continue;
    }

    const slotKey = `${targetDateStr}|${update.time}`;
    if (usedSlots.has(slotKey)) {
      results.failures.push({ id: update.id, reason: `${targetDateStr} ${update.time}교시는 이미 다른 일정에 선택되었습니다.` });
      continue;
    }

    try {
      const conflict = await dbGet('SELECT id FROM schedules WHERE date = ? AND time = ? AND id != ?', [targetDateStr, update.time, scheduleRow.id]);
      if (conflict) {
        results.failures.push({ id: update.id, reason: `${targetDateStr} ${update.time}교시에 이미 일정이 있습니다.` });
        continue;
      }

      const eventConflict = await dbGet('SELECT id, title FROM events WHERE professor = ? AND ? BETWEEN start_date AND end_date', [scheduleRow.professor, targetDateStr]);
      if (eventConflict) {
        results.failures.push({ id: update.id, reason: `${scheduleRow.professor} 교수는 ${eventConflict.title} 기간으로 이동할 수 없습니다.` });
        continue;
      }

      await dbRun('UPDATE schedules SET date = ?, time = ? WHERE id = ?', [targetDateStr, update.time, scheduleRow.id]);

      usedSlots.add(slotKey);
      results.success.push({
        id: scheduleRow.id,
        professor: scheduleRow.professor,
        subject: scheduleRow.subject,
        time: update.time,
      });
    } catch (error) {
      console.error('Failed to update schedule during bulk update:', error.message);
      results.failures.push({ id: update.id, reason: '일정 이동 중 오류가 발생했습니다.' });
    }
  }

  if (results.success.length === 0) {
    const failureMessage = results.failures.length > 0
      ? results.failures[0].reason
      : '선택한 일정을 이동하지 못했습니다.';
    return res.status(409).json({ message: failureMessage, ...results });
  }

  const message = results.failures.length > 0
    ? '일부 일정만 이동되었습니다. 실패한 일정은 메시지를 확인하세요.'
    : `${results.success.length}개의 일정이 ${targetDateStr}로 이동되었습니다.`;

  res.json({ message, ...results });
});

app.delete('/api/events/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM events WHERE id = ?';
  db.run(sql, id, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: this.changes });
  });
});

app.put('/api/schedules/:id', (req, res) => {
  const { id } = req.params;
  const { date, time, professor } = req.body;
  let sql = 'SELECT * FROM schedules WHERE date = ? AND time = ? AND professor = ? AND id != ?';
  db.get(sql, [date, time, professor, id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (row) return res.status(409).json({ message: '해당 시간에는 이미 다른 강의가 있습니다.' });

    sql = 'SELECT * FROM events WHERE professor = ? AND ? BETWEEN start_date AND end_date';
    db.get(sql, [professor, date], (err, event) => {
      if (err) return res.status(500).json({ error: err.message });
      if (event) return res.status(409).json({ message: `해당 날짜(${date})는 ${event.title} 기간이라 강의를 옮길 수 없습니다.` });

      sql = 'UPDATE schedules SET date = ?, time = ? WHERE id = ?';
      db.run(sql, [date, time, id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ updated: this.changes });
      });
    });
  });
});

app.get('/api/export', (req, res) => {
  const { startDate, endDate } = req.query;
  if (!startDate || !endDate) return res.status(400).send('startDate and endDate are required.');

  const sql = 'SELECT date, time, subject, professor FROM schedules WHERE date BETWEEN ? AND ? ORDER BY date, time';
  db.all(sql, [startDate, endDate], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const data = rows.map(row => ({ '일자': row.date, '교시': row.time, '과목': row.subject, '교수': row.professor }));
    const worksheet = xlsx.utils.json_to_sheet(data);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Schedules');
    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=schedules.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  });
});

app.get('/', (req, res) => {
  res.send('Hello from the backend!');
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
