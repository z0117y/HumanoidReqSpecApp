const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const PORT = process.env.PORT || 5000;

// Health check / Root route
app.get('/', (req, res) => {
    res.json({ status: 'online', message: 'Backend server is running successfully on port ' + PORT });
});

// Import Routes
const exportRoutes = require('./routes/exportRoutes');
const agentRoutes = require('./routes/agentRoutes');

// Apply Routes
app.use('/api/exports', exportRoutes);
app.use('/api/agent', agentRoutes);

const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Error: Port ${PORT} is already in use by another running process.`);
        console.error(`Please close any existing Node processes running on port ${PORT} or change the PORT in your .env file.`);
    } else {
        console.error('Server error:', err);
    }
});


