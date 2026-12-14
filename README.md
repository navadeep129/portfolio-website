# Portfolio Website — Docker Hub + AWS EC2 + Amazon RDS

A personal portfolio website built with Node.js and Express. The code lives on **GitHub**,
GitHub Actions builds a **Docker image** and pushes it to **Docker Hub**, an **AWS EC2** server
runs that image, and every contact-form submission is stored in an **Amazon RDS (MySQL)** database.

## Features
- Dark, responsive portfolio page: About, Skills, Education, Projects, Contact
- Login-protected: the portfolio opens only after signing in
- Contact form → saved in the `contacts` table on RDS
- Admin dashboard with the contact-form inbox, plus personal notes for each user
- Sign-up / login with passwords stored as **bcrypt hashes** and server-side sessions
- Tables are created automatically on first start; the admin account is created from env vars
- `/health` endpoint that also checks the database connection

## Tech stack
Node.js 20 · Express · EJS · MySQL (mysql2) · bcryptjs · express-session · Docker ·
GitHub Actions · Docker Hub · AWS EC2 · Amazon RDS for MySQL

## Architecture
```
 Developer ──git push──▶ GitHub ──Actions──▶ Docker Hub
                                               │  docker pull
                                               ▼
 Visitor ──http :80──▶ EC2 (Docker: portfolio-website) ──MySQL :3306 (TLS)──▶ Amazon RDS
                                                                              (contacts, users, messages)
```
RDS is not publicly accessible: its security group only allows port 3306 from the EC2 security group.

## Project files
| Path | Purpose |
|------|---------|
| `server.js` | Express app: pages, contact form, login/sign-up, dashboard, `/health`, DB setup |
| `data/profile.js` | All portfolio text (name, skills, education, projects) |
| `views/`, `public/` | EJS templates, CSS and JavaScript |
| `Dockerfile` | Builds the production image |
| `.github/workflows/docker-publish.yml` | Builds and pushes the image to Docker Hub on every push to `main` |
| `docker-compose.prod.yml` | Production: runs the Docker Hub image on EC2, connected to RDS |
| `docker-compose.yml` | Local testing: app + a local MySQL container |
| `deploy/setup-ec2.sh` | Installs Docker + Compose and adds swap on Amazon Linux 2023 |
| `.env.example`, `.env.production.example` | Settings templates (copy to `.env`; never commit `.env`) |

## Run locally
With Docker:
```bash
# create .env with: DB_PASSWORD, MYSQL_ROOT_PASSWORD, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up --build            # app + local MySQL on http://localhost
```
Without Docker (Node 20+ and a MySQL server):
```bash
cp .env.example .env                 # point DB_* at your MySQL
npm install
node --env-file=.env server.js
```
Open http://localhost:3000 and log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Deploy to AWS
1. **Docker Hub**: create a repository `portfolio-website` and an access token.
2. **GitHub**: push this repo, then add the secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`
   (Settings → Secrets and variables → Actions). Each push to `main` publishes
   `DOCKERHUB_USERNAME/portfolio-website:latest`.
3. **Security groups**: `web-sg` (inbound 80 from anywhere, 22 from your IP) and
   `db-sg` (inbound 3306 from `web-sg` only).
4. **RDS**: create a MySQL database (free tier, `db.t3.micro` / `db.t4g.micro`), initial database
   name `portfolio`, **Public access: No**, security group `db-sg`. Copy the endpoint.
5. **EC2**: launch Amazon Linux 2023 (`t2.micro` / `t3.micro`, free tier) with `web-sg` and a key pair.
6. On the EC2 server:
   ```bash
   sudo bash setup-ec2.sh                       # copy deploy/setup-ec2.sh over first; then log out/in
   mkdir portfolio && cd portfolio               # copy docker-compose.prod.yml and .env.production.example here
   cp .env.production.example .env && nano .env  # RDS endpoint, passwords, image name
   docker compose -f docker-compose.prod.yml up -d
   curl http://localhost/health                  # {"status":"ok","db":"connected"}
   ```
7. Open `http://<EC2 public IP>` in a browser.

To update: push to `main`, then on EC2 run
`docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`.

## Environment variables
| Variable | Example | Purpose |
|----------|---------|---------|
| `DB_HOST` | `xxxx.rds.amazonaws.com` | RDS endpoint |
| `DB_PORT` | `3306` | MySQL port |
| `DB_USER` / `DB_PASSWORD` | `admin` / — | Database login |
| `DB_NAME` | `portfolio` | Database name |
| `DB_SSL` | `true` | Use TLS to the database (`false` only for a DB without TLS) |
| `DB_SSL_CA` | `/certs/global-bundle.pem` | Optional CA file to verify the RDS certificate |
| `SESSION_SECRET` | random string | Signs login cookies (required in production) |
| `ADMIN_EMAIL` | `navadeep` | Admin login id; this user sees the contact inbox |
| `ADMIN_PASSWORD` | — | Creates the admin account on first start if it doesn't exist |
| `PORT` | `80` | Public port on the server |
| `NODE_ENV` | `production` | Production mode |
| `DOCKERHUB_IMAGE` | `user/portfolio-website:latest` | Image used by `docker-compose.prod.yml` |

## Showing the data in RDS
From the EC2 server (RDS isn't reachable from the internet):
```bash
docker run -it --rm mysql:8.4 mysql -h <rds-endpoint> -u admin -p portfolio \
  -e "SELECT id, name, email, message, created_at FROM contacts ORDER BY id DESC;"
```
