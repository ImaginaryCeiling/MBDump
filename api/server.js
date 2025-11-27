const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Configuration
const DATA_FILE = process.env.DATA_FILE || path.join(process.env.HOME || process.env.USERPROFILE, 'Documents', 'mbdump_data.json');
const API_KEY = process.env.API_KEY || null; // Set API_KEY in .env for authentication

// Simple API key authentication middleware
const authenticate = (req, res, next) => {
  if (!API_KEY) {
    // No API key set, allow all requests (for development)
    return next();
  }

  const providedKey = req.headers['x-api-key'] || req.query.api_key;
  
  if (!providedKey || providedKey !== API_KEY) {
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'Invalid or missing API key. Provide API key via X-API-Key header or api_key query parameter.'
    });
  }
  
  next();
};

// Helper function to read data file
async function readDataFile() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      // File doesn't exist, return empty array
      return [];
    }
    throw error;
  }
}

// Helper function to write data file
async function writeDataFile(data) {
  // Ensure directory exists
  const dir = path.dirname(DATA_FILE);
  await fs.mkdir(dir, { recursive: true });
  
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Helper function to find or create a todo canvas
function findOrCreateTodoCanvas(canvases) {
  // First, try to find an existing todo canvas
  function findTodoCanvas(canvasList) {
    for (const canvas of canvasList) {
      if (canvas.type === 'todo' && !canvas.isFolder) {
        return canvas;
      }
      // Check children recursively
      if (canvas.children && canvas.children.length > 0) {
        const found = findTodoCanvas(canvas.children);
        if (found) return found;
      }
    }
    return null;
  }

  let todoCanvas = findTodoCanvas(canvases);

  // If no todo canvas exists, create one
  if (!todoCanvas) {
    todoCanvas = {
      id: uuidv4(),
      name: 'Todo',
      items: [],
      children: [],
      isFolder: false,
      type: 'todo',
      tags: []
    };
    canvases.push(todoCanvas);
  }

  return todoCanvas;
}

// Helper function to update canvas in the tree
function updateCanvasInTree(canvases, canvasId, updateFn) {
  for (let i = 0; i < canvases.length; i++) {
    if (canvases[i].id === canvasId) {
      updateFn(canvases[i]);
      return true;
    }
    if (canvases[i].children && canvases[i].children.length > 0) {
      if (updateCanvasInTree(canvases[i].children, canvasId, updateFn)) {
        return true;
      }
    }
  }
  return false;
}

// Routes

// Health check
app.get('/api/todo/health', (req, res) => {
  res.json({ status: 'ok', message: 'MBDump Todo API is running' });
});

// GET /api/todo - List all todos
app.get('/api/todo', authenticate, async (req, res) => {
  try {
    const canvases = await readDataFile();
    const todoCanvas = findOrCreateTodoCanvas(canvases);
    
    res.json({
      canvas: {
        id: todoCanvas.id,
        name: todoCanvas.name,
        itemCount: todoCanvas.items.length
      },
      todos: todoCanvas.items.map(item => ({
        id: item.id,
        content: item.content,
        type: item.type,
        isCompleted: item.isCompleted || false,
        createdAt: item.createdAt,
        title: item.title,
        notes: item.notes
      }))
    });
  } catch (error) {
    console.error('Error reading todos:', error);
    res.status(500).json({ error: 'Failed to read todos', message: error.message });
  }
});

// POST /api/todo - Add a new todo
app.post('/api/todo', authenticate, async (req, res) => {
  try {
    const { content, title, notes } = req.body;

    // Validate input
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({ 
        error: 'Invalid input',
        message: 'content is required and must be a non-empty string'
      });
    }

    // Determine item type based on content
    let itemType;
    if (content.startsWith('http://') || content.startsWith('https://')) {
      itemType = { link: {} };
    } else if (content.startsWith('/') || content.startsWith('~')) {
      itemType = { file: {} };
    } else {
      itemType = { text: {} };
    }

    // Read current data
    const canvases = await readDataFile();
    
    // Find or create todo canvas
    const todoCanvas = findOrCreateTodoCanvas(canvases);

    // Create new item
    const newItem = {
      id: uuidv4(),
      content: content.trim(),
      type: itemType,
      createdAt: new Date().toISOString(),
      title: title || null,
      isCompleted: false,
      notes: notes || null
    };

    // Add item to canvas (insert at beginning)
    todoCanvas.items.unshift(newItem);

    // Save to file
    await writeDataFile(canvases);

    res.status(201).json({
      success: true,
      message: 'Todo added successfully',
      item: {
        id: newItem.id,
        content: newItem.content,
        type: newItem.type,
        isCompleted: newItem.isCompleted,
        createdAt: newItem.createdAt,
        title: newItem.title,
        notes: newItem.notes
      }
    });
  } catch (error) {
    console.error('Error adding todo:', error);
    res.status(500).json({ error: 'Failed to add todo', message: error.message });
  }
});

// PATCH /api/todo/:id - Update a todo (toggle completion, update content, etc.)
app.patch('/api/todo/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { content, isCompleted, title, notes } = req.body;

    const canvases = await readDataFile();
    let itemFound = false;

    // Find and update the item
    function updateItem(canvasList) {
      for (const canvas of canvasList) {
        if (canvas.type === 'todo' && canvas.items) {
          const itemIndex = canvas.items.findIndex(item => item.id === id);
          if (itemIndex !== -1) {
            itemFound = true;
            const item = canvas.items[itemIndex];
            
            if (content !== undefined) {
              item.content = content.trim();
              // Update type based on new content
              if (content.startsWith('http://') || content.startsWith('https://')) {
                item.type = { link: {} };
              } else if (content.startsWith('/') || content.startsWith('~')) {
                item.type = { file: {} };
              } else {
                item.type = { text: {} };
              }
            }
            if (isCompleted !== undefined) {
              item.isCompleted = isCompleted;
            }
            if (title !== undefined) {
              item.title = title || null;
            }
            if (notes !== undefined) {
              item.notes = notes || null;
            }
            
            return true;
          }
        }
        if (canvas.children && canvas.children.length > 0) {
          if (updateItem(canvas.children)) {
            return true;
          }
        }
      }
      return false;
    }

    updateItem(canvases);

    if (!itemFound) {
      return res.status(404).json({ error: 'Todo not found', message: `Todo with id ${id} not found` });
    }

    await writeDataFile(canvases);

    res.json({
      success: true,
      message: 'Todo updated successfully'
    });
  } catch (error) {
    console.error('Error updating todo:', error);
    res.status(500).json({ error: 'Failed to update todo', message: error.message });
  }
});

// DELETE /api/todo/:id - Delete a todo
app.delete('/api/todo/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const canvases = await readDataFile();
    let itemFound = false;

    // Find and delete the item
    function deleteItem(canvasList) {
      for (const canvas of canvasList) {
        if (canvas.type === 'todo' && canvas.items) {
          const itemIndex = canvas.items.findIndex(item => item.id === id);
          if (itemIndex !== -1) {
            itemFound = true;
            canvas.items.splice(itemIndex, 1);
            return true;
          }
        }
        if (canvas.children && canvas.children.length > 0) {
          if (deleteItem(canvas.children)) {
            return true;
          }
        }
      }
      return false;
    }

    deleteItem(canvases);

    if (!itemFound) {
      return res.status(404).json({ error: 'Todo not found', message: `Todo with id ${id} not found` });
    }

    await writeDataFile(canvases);

    res.json({
      success: true,
      message: 'Todo deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting todo:', error);
    res.status(500).json({ error: 'Failed to delete todo', message: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`MBDump Todo API server running on port ${PORT}`);
  console.log(`Data file: ${DATA_FILE}`);
  console.log(`API key authentication: ${API_KEY ? 'Enabled' : 'Disabled (development mode)'}`);
});
