const express = require('express');
const path = require('path');
require('dotenv').config();

const { pool } = require('./config/db');
const studentRoutes = require('./routes/students');

const app = express();
const port = Number(process.env.PORT || 3000);
const publicDirectory = path.join(__dirname, 'public');

app.use(express.json());
// Serve only frontend assets. The project-level .env file is outside this directory.
app.use(express.static(publicDirectory));
app.use('/api/students', studentRoutes);

// A successful response confirms that the configured MySQL database is reachable.
app.get('/api/health', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    try {
      await connection.query('SELECT 1');
    } finally {
      connection.release();
    }
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error) {
    // Keep connection details and credentials in server logs only.
    console.error('Database health check failed:', error.message);
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Return safe messages for malformed JSON and other request errors.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error('Request error:', error.message);
  res.status(error.status === 400 ? 400 : 500).json({ error: 'Request could not be processed' });
});

app.listen(port, () => {
  console.log(`Student Management Workshop server running at http://localhost:${port}`);
});
