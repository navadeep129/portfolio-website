const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');
const profile = require('./data/profile');

const app = express();
const PORT = process.env.PORT || 3000;
// The user who signs up with this email sees contact-form messages on their dashboard
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').toLowerCase();

// In production a real session secret is required: never fall back to a known default
if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is not set. Refusing to start in production without it.');
  process.exit(1);
}

// ---------- Database: Amazon RDS (MySQL), configured with environment variables ----------
function dbSsl() {
  if (process.env.DB_SSL === 'false') return undefined;
  if (process.env.DB_SSL_CA) return { ca: fs.readFileSync(process.env.DB_SSL_CA, 'utf8'), rejectUnauthorized: true };
  return { rejectUnauthorized: false };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'portfolio',
  waitForConnections: true,
  connectionLimit: 10,
  // RDS / MySQL 8 need an encrypted connection; set DB_SSL=false only for a DB without TLS.
  // With DB_SSL_CA pointing at the RDS CA bundle (global-bundle.pem) the server certificate is verified too.
  ssl: dbSsl(),
});

// Create the admin account on first start, from ADMIN_EMAIL (the admin's login) and ADMIN_PASSWORD.
// Does nothing if either is unset or the account already exists.
async function seedAdmin() {
  const login = ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!login || !password) return;
  const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [login]);
  if (rows.length) return;
  const name = process.env.ADMIN_NAME || login.charAt(0).toUpperCase() + login.slice(1);
  const hash = await bcrypt.hash(password, 10);
  await pool.query('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name, login, hash]);
  console.log(`Created admin account "${login}"`);
}

async function initDb() {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS contacts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
      console.log('Connected to database and tables are ready');
      await seedAdmin();
      return;
    } catch (err) {
      console.log(`DB not ready (attempt ${attempt}/10): ${err.message}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  console.error('Could not connect to the database. Check DB_* settings and security groups.');
  process.exit(1);
}

// ---------- App setup ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 },
}));
app.use((req, res, next) => {
  res.locals.user = req.session.user;
  res.locals.profile = profile;
  res.locals.page = req.path;
  next();
});

const requireLogin = (req, res, next) => (req.session.user ? next() : res.redirect('/login'));
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// ---------- Routes ----------
// Portfolio page is only shown after logging in
const redirectIfLoggedIn = (req, res, next) => (req.session.user ? res.redirect('/') : next());
app.get(['/', '/index.html'], requireLogin, (req, res) => res.render('index', { sent: req.query.sent, contactError: req.query.err }));

app.post('/contact', wrap(async (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message) return res.redirect('/?err=1#contact');
  await pool.query('INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)',
    [name.slice(0, 100), email.slice(0, 255), message.slice(0, 5000)]);
  res.redirect('/?sent=1#contact');
}));

app.get('/register', redirectIfLoggedIn, (req, res) => res.render('register', { error: null }));
app.post('/register', wrap(async (req, res, next) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) {
    return res.render('register', { error: 'All fields are required and the password must be at least 6 characters.' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email.toLowerCase(), hash]);
    // sign the new user straight in and show the portfolio
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: result.insertId, name, email: email.toLowerCase(), joined: new Date() };
      res.redirect('/');
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.render('register', { error: 'That email is already registered.' });
    throw err;
  }
}));

app.get('/login', redirectIfLoggedIn, (req, res) => res.render('login', { error: null, registered: req.query.registered }));
app.post('/login', wrap(async (req, res) => {
  const { email = '', password = '' } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.render('login', { error: 'Invalid email or password.', registered: null });
  }
  req.session.regenerate(() => {
    req.session.user = { id: user.id, name: user.name, email: user.email, joined: user.created_at };
    res.redirect('/');
  });
}));

app.get('/dashboard', requireLogin, wrap(async (req, res) => {
  const [notes] = await pool.query(
    'SELECT message, created_at FROM messages WHERE user_id = ? ORDER BY created_at DESC', [req.session.user.id]);
  const isAdmin = req.session.user.email.toLowerCase() === ADMIN_EMAIL;
  let contacts = [];
  if (isAdmin) [contacts] = await pool.query('SELECT * FROM contacts ORDER BY created_at DESC LIMIT 50');
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM users');
  res.render('dashboard', { notes, contacts, isAdmin, totalUsers: total });
}));

app.post('/notes', requireLogin, wrap(async (req, res) => {
  if (req.body.message) {
    await pool.query('INSERT INTO messages (user_id, message) VALUES (?, ?)',
      [req.session.user.id, req.body.message.slice(0, 2000)]);
  }
  res.redirect('/dashboard');
}));

app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

// Health check (useful for load balancers and for your demo)
app.get('/health', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', db: 'connected' }); }
  catch { res.status(500).json({ status: 'error', db: 'disconnected' }); }
});

app.use((req, res) => res.status(404).render('message', { title: '404', text: "This page doesn't exist." }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('message', { title: 'Oops', text: 'Something went wrong. Please try again.' });
});

initDb().then(() => app.listen(PORT, () => console.log(`Portfolio running on port ${PORT}`)));
