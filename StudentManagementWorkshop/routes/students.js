const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();
const columns = 'id, student_id, full_name, email, phone, gender, department, `year`, address, created_at';

function isValidStudent(body) {
  return body &&
    typeof body.student_id === 'string' && body.student_id.trim() &&
    typeof body.full_name === 'string' && body.full_name.trim() &&
    typeof body.email === 'string' && body.email.trim() &&
    typeof body.department === 'string' && body.department.trim() &&
    Number.isInteger(Number(body.year)) && Number(body.year) >= 1 && Number(body.year) <= 4;
}

function studentValues(body) {
  return [
    body.student_id.trim(), body.full_name.trim(), body.email.trim(),
    body.phone?.trim() || null, body.gender?.trim() || null,
    body.department.trim(), Number(body.year), body.address?.trim() || null
  ];
}

function handleDatabaseError(error, res) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Register number or email is already in use.' });
  }
  console.error('Student API database error:', error.message);
  return res.status(500).json({ error: 'Could not complete the student request.' });
}

// Return all student records for the directory and dashboard.
router.get('/', async (req, res) => {
  try {
    const [students] = await pool.query(`SELECT ${columns} FROM students ORDER BY id DESC`);
    res.json({ students });
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Return one student, selected by the auto-increment database id.
router.get('/:id', async (req, res) => {
  try {
    const [students] = await pool.execute(`SELECT ${columns} FROM students WHERE id = ?`, [req.params.id]);
    if (!students.length) return res.status(404).json({ error: 'Student not found.' });
    res.json({ student: students[0] });
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Create a student using the database column names sent by the frontend.
router.post('/', async (req, res) => {
  if (!isValidStudent(req.body)) {
    return res.status(400).json({ error: 'Provide register number, name, email, department, and a year from 1 to 4.' });
  }
  try {
    const [result] = await pool.execute(
      'INSERT INTO students (student_id, full_name, email, phone, gender, department, `year`, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      studentValues(req.body)
    );
    const [rows] = await pool.execute(`SELECT ${columns} FROM students WHERE id = ?`, [result.insertId]);
    res.status(201).json({ student: rows[0] });
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Replace the editable fields for a student.
router.put('/:id', async (req, res) => {
  if (!isValidStudent(req.body)) {
    return res.status(400).json({ error: 'Provide register number, name, email, department, and a year from 1 to 4.' });
  }
  try {
    const [result] = await pool.execute(
      'UPDATE students SET student_id = ?, full_name = ?, email = ?, phone = ?, gender = ?, department = ?, `year` = ?, address = ? WHERE id = ?',
      [...studentValues(req.body), req.params.id]
    );
    const [rows] = await pool.execute(`SELECT ${columns} FROM students WHERE id = ?`, [req.params.id]);
    if (!result.affectedRows && !rows.length) return res.status(404).json({ error: 'Student not found.' });
    res.json({ student: rows[0] });
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Delete one student by its database id.
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.execute('DELETE FROM students WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Student not found.' });
    res.json({ message: 'Student deleted.' });
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

module.exports = router;
