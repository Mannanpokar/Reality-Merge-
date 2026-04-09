# Server Setup Instructions

## Prerequisites
1. Install Node.js from https://nodejs.org/ (LTS version)
2. Install MongoDB from https://www.mongodb.com/try/download/community

## MongoDB Setup
1. Open Command Prompt as Administrator
2. Run these commands:
```powershell
"C:\Program Files\MongoDB\Server\6.0\bin\mongod.exe" --install
net start MongoDB
```

## Project Setup
1. Open Command Prompt in the backend folder
2. Install dependencies:
```bash
npm install
```

## Start the Server
1. Open Command Prompt in the backend folder
2. Run:
```bash
node server.js
```

## Troubleshooting

### If MongoDB won't start:
1. Make sure MongoDB is installed correctly
2. Open Services (Win + R, type "services.msc")
3. Find "MongoDB" service
4. Right-click → Start

### If server won't start:
1. Check if port 3000 is in use:
```bash
netstat -ano | findstr :3000
```
2. Kill the process if needed:
```bash
taskkill /PID <PID> /F
```

### If you get CORS errors:
1. Check that the server is running
2. Verify URL in frontend matches backend
3. Default URL should be: http://localhost:3000

## Testing
1. After starting the server, visit:
   http://localhost:3000/api/status
2. You should see server status information
3. If you see the status, the server is running correctly
