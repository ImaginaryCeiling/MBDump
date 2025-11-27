# MBDump Todo API

A simple REST API for adding and managing todos in MBDump from external devices (phone, web, etc.).

## Features

- ✅ Add todos via HTTP POST request
- ✅ List all todos
- ✅ Update todos (content, completion status, etc.)
- ✅ Delete todos
- ✅ Optional API key authentication
- ✅ Automatically finds or creates a "Todo" canvas
- ✅ Works with existing MBDump data structure

## Quick Start

### 1. Install Dependencies

```bash
cd api
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and update the settings:

```bash
cp .env.example .env
```

Edit `.env`:
- Set `DATA_FILE` to the path of your MBDump data file (usually `~/Documents/mbdump_data.json`)
- Set `API_KEY` to a secure random string (optional but recommended)

Generate a secure API key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Run the Server

**Development mode:**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The server will run on port 3000 by default (or the port specified in `.env`).

## API Endpoints

### Base URL
- Local: `http://localhost:3000/api/todo`
- Production: `https://arnavchauhan.com/api/todo`

### Authentication

If `API_KEY` is set in `.env`, include it in requests:

**Header method (recommended):**
```
X-API-Key: your-api-key-here
```

**Query parameter method:**
```
?api_key=your-api-key-here
```

### Endpoints

#### `GET /api/todo/health`
Health check endpoint (no auth required).

**Response:**
```json
{
  "status": "ok",
  "message": "MBDump Todo API is running"
}
```

#### `GET /api/todo`
Get all todos.

**Response:**
```json
{
  "canvas": {
    "id": "uuid",
    "name": "Todo",
    "itemCount": 5
  },
  "todos": [
    {
      "id": "uuid",
      "content": "Buy groceries",
      "type": { "text": {} },
      "isCompleted": false,
      "createdAt": "2024-01-15T10:30:00.000Z",
      "title": null,
      "notes": null
    }
  ]
}
```

#### `POST /api/todo`
Add a new todo.

**Request Body:**
```json
{
  "content": "Buy groceries",
  "title": "Optional title",
  "notes": "Optional notes"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Todo added successfully",
  "item": {
    "id": "uuid",
    "content": "Buy groceries",
    "type": { "text": {} },
    "isCompleted": false,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "title": null,
    "notes": null
  }
}
```

#### `PATCH /api/todo/:id`
Update a todo.

**Request Body (all fields optional):**
```json
{
  "content": "Updated content",
  "isCompleted": true,
  "title": "Updated title",
  "notes": "Updated notes"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Todo updated successfully"
}
```

#### `DELETE /api/todo/:id`
Delete a todo.

**Response:**
```json
{
  "success": true,
  "message": "Todo deleted successfully"
}
```

## Usage Examples

### Using cURL

**Add a todo:**
```bash
curl -X POST https://arnavchauhan.com/api/todo \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{"content": "Buy groceries"}'
```

**List todos:**
```bash
curl https://arnavchauhan.com/api/todo \
  -H "X-API-Key: your-api-key"
```

**Update todo:**
```bash
curl -X PATCH https://arnavchauhan.com/api/todo/ITEM_ID \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{"isCompleted": true}'
```

**Delete todo:**
```bash
curl -X DELETE https://arnavchauhan.com/api/todo/ITEM_ID \
  -H "X-API-Key: your-api-key"
```

### Using JavaScript (Fetch API)

```javascript
// Add a todo
async function addTodo(content) {
  const response = await fetch('https://arnavchauhan.com/api/todo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': 'your-api-key'
    },
    body: JSON.stringify({ content })
  });
  
  const data = await response.json();
  console.log(data);
}

// List todos
async function getTodos() {
  const response = await fetch('https://arnavchauhan.com/api/todo', {
    headers: {
      'X-API-Key': 'your-api-key'
    }
  });
  
  const data = await response.json();
  console.log(data.todos);
}
```

### Using Python

```python
import requests

API_URL = "https://arnavchauhan.com/api/todo"
API_KEY = "your-api-key"

headers = {
    "Content-Type": "application/json",
    "X-API-Key": API_KEY
}

# Add a todo
response = requests.post(
    API_URL,
    headers=headers,
    json={"content": "Buy groceries"}
)
print(response.json())

# List todos
response = requests.get(API_URL, headers={"X-API-Key": API_KEY})
print(response.json())
```

### Using Shortcuts (iOS)

1. Create a new shortcut
2. Add "Get Contents of URL" action
3. Set URL to: `https://arnavchauhan.com/api/todo`
4. Set Method to: POST
5. Add headers:
   - `Content-Type`: `application/json`
   - `X-API-Key`: `your-api-key`
6. Add request body (JSON):
   ```json
   {
     "content": "Text from Shortcuts input"
   }
   ```

## Deployment

### Option 1: Deploy to Your Personal Website

If your website is hosted on a VPS or similar:

1. **Clone/upload the API folder to your server**
2. **Install Node.js** (if not already installed)
3. **Install dependencies:**
   ```bash
   cd /path/to/api
   npm install --production
   ```
4. **Set up environment variables** (create `.env` file)
5. **Use a process manager** like PM2:
   ```bash
   npm install -g pm2
   pm2 start server.js --name mbdump-api
   pm2 save
   pm2 startup
   ```
6. **Set up reverse proxy** (nginx example):
   ```nginx
   location /api/todo {
       proxy_pass http://localhost:3000/api/todo;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection 'upgrade';
       proxy_set_header Host $host;
       proxy_cache_bypass $http_upgrade;
   }
   ```

### Option 2: Deploy to Vercel/Netlify

For serverless deployment:

1. Create a `vercel.json` or `netlify.toml` configuration
2. Set environment variables in the platform dashboard
3. Deploy

### Option 3: Use a Cloud Service

- **Heroku**: Add a `Procfile` with `web: node server.js`
- **Railway**: Connect your repo and set environment variables
- **DigitalOcean App Platform**: Similar setup

## Security Considerations

1. **Always use HTTPS** in production
2. **Set a strong API_KEY** in production
3. **Consider rate limiting** for production use
4. **Validate all inputs** (already implemented)
5. **Backup your data file** regularly

## Troubleshooting

### "Failed to read todos" error
- Check that `DATA_FILE` path in `.env` is correct
- Ensure the file exists or the directory is writable
- Check file permissions

### "Unauthorized" error
- Verify your API key matches the one in `.env`
- Check that you're sending the header correctly

### Todos not appearing in MBDump app
- Ensure the API is writing to the same file the app reads
- Restart the MBDump app to reload data
- Check file permissions

## Future Enhancements

- [ ] Webhook support for real-time updates
- [ ] Batch operations (add multiple todos at once)
- [ ] Filtering and search
- [ ] Database backend option
- [ ] WebSocket support for live updates
- [ ] OAuth authentication

## License

MIT
