require('dotenv').config();

const mysql = require('mysql2/promise');

// An empty DB_PASSWORD is valid for a default local XAMPP MySQL installation.
const requiredSettings = ['DB_HOST', 'DB_USER', 'DB_NAME'];
const missingSettings = requiredSettings.filter((setting) => {
  const value = process.env[setting];
  return typeof value !== 'string' || value.trim() === '';
});

if (missingSettings.length > 0) {
  throw new Error(`Missing required database configuration: ${missingSettings.join(', ')}. Set these values in your .env file.`);
}

// Do not log this object: it contains the database password.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = { pool };
