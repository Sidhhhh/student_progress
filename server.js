const express = require('express');
const path = require('path');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'data.sqlite');

app.use(cors());
app.use(express.json());

// Serve static frontend from project root
app.use(express.static(path.join(__dirname)));

// Initialize SQLite
const db = new sqlite3.Database(DB_FILE, (err) => {
  if (err) {
    console.error('Failed to open DB', err);
    process.exit(1);
  }
});

function runAsync(sql, params = []) {
  return new Promise((res, rej) => db.run(sql, params, function(err) {
    if (err) return rej(err);
    res(this);
  }));
}

function allAsync(sql, params = []) {
  return new Promise((res, rej) => db.all(sql, params, (err, rows) => err ? rej(err) : res(rows)));
}

function getAsync(sql, params = []) {
  return new Promise((res, rej) => db.get(sql, params, (err, row) => err ? rej(err) : res(row)));
}

// Create tables
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      name TEXT,
      rollNo TEXT,
      class TEXT,
      section TEXT,
      dob TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS marks (
      id TEXT PRIMARY KEY,
      studentId TEXT,
      subject TEXT,
      score INTEGER,
      term TEXT,
      FOREIGN KEY(studentId) REFERENCES students(id)
    )
  `);
});

// Students CRUD
app.get('/api/students', async (req, res) => {
  try {
    const rows = await allAsync('SELECT * FROM students ORDER BY name');
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/students/:id', async (req, res) => {
  try {
    const row = await getAsync('SELECT * FROM students WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/students', async (req, res) => {
  try {
    const s = req.body;
    if (!s.id) s.id = Date.now().toString();
    await runAsync(
      'INSERT INTO students (id, name, rollNo, class, section, dob) VALUES (?, ?, ?, ?, ?, ?)',
      [s.id, s.name, s.rollNo, s.class, s.section, s.dob]
    );
    res.status(201).json(s);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/students/:id', async (req, res) => {
  try {
    const s = req.body;
    await runAsync(
      'UPDATE students SET name=?, rollNo=?, class=?, section=?, dob=? WHERE id=?',
      [s.name, s.rollNo, s.class, s.section, s.dob, req.params.id]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/students/:id', async (req, res) => {
  try {
    await runAsync('DELETE FROM marks WHERE studentId = ?', [req.params.id]);
    await runAsync('DELETE FROM students WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Marks CRUD
app.get('/api/marks', async (req, res) => {
  try {
    const { studentId, term } = req.query;
    let sql = 'SELECT * FROM marks';
    const params = [];
    if (studentId && term) { sql += ' WHERE studentId = ? AND term = ?'; params.push(studentId, term); }
    else if (studentId) { sql += ' WHERE studentId = ?'; params.push(studentId); }
    else if (term) { sql += ' WHERE term = ?'; params.push(term); }
    const rows = await allAsync(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/marks/:id', async (req, res) => {
  try {
    const row = await getAsync('SELECT * FROM marks WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/marks', async (req, res) => {
  try {
    const m = req.body;
    if (!m.id) m.id = Date.now().toString() + Math.random().toString(36).substr(2,5);
    await runAsync(
      'INSERT INTO marks (id, studentId, subject, score, term) VALUES (?, ?, ?, ?, ?)',
      [m.id, m.studentId, m.subject, m.score, m.term]
    );
    res.status(201).json(m);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/marks/:id', async (req, res) => {
  try {
    const m = req.body;
    await runAsync(
      'UPDATE marks SET studentId=?, subject=?, score=?, term=? WHERE id=?',
      [m.studentId, m.subject, m.score, m.term, req.params.id]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/marks/:id', async (req, res) => {
  try {
    await runAsync('DELETE FROM marks WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Migration endpoint: accept localStorage export and insert into SQLite
app.post('/api/migrate', async (req, res) => {
  try {
    const { students = [], marks = [] } = req.body;
    const studentPromises = students.map(s => runAsync(
      'INSERT OR REPLACE INTO students (id, name, rollNo, class, section, dob) VALUES (?, ?, ?, ?, ?, ?)',
      [s.id, s.name, s.rollNo, s.class, s.section, s.dob]
    ));
    const marksPromises = marks.map(m => runAsync(
      'INSERT OR REPLACE INTO marks (id, studentId, subject, score, term) VALUES (?, ?, ?, ?, ?)',
      [m.id, m.studentId, m.subject, m.score, m.term]
    ));
    await Promise.all([...studentPromises, ...marksPromises]);
    res.json({ success: true, count: { students: students.length, marks: marks.length } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
