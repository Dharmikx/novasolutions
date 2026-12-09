// Local development server: serves the website from /public and the API from /api.
const path = require('path');
const express = require('express');
const app = require('./src/app');

app.use(express.static(path.join(__dirname, 'public')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Nova Solutions running at http://localhost:${port}`));
