# DevTrack – Developer Project and Issue Management Platform

A full-stack MERN application for developer project management, task tracking, bug/issue reporting, and progress analytics.

## Repository Structure

```text
DevTrack/
├── client/          # React + Vite + Tailwind CSS frontend
├── server/          # Node.js + Express + Mongoose backend (MVC)
└── package.json     # Root developer convenience scripts
```

## Setup

1. Configure environment variables:
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`
2. Install dependencies:
   ```bash
   npm install
   npm run install:all
   ```
3. Run development servers:
   ```bash
   npm run dev
   ```
4. Run tests and build:
   ```bash
   npm test
   npm run build
   ```
