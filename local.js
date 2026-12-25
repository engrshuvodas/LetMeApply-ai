import app from './api/index.js'
import express from 'express'
import { addresses } from './src/routes.js'
app.use(express.static('dist'))
app.get(addresses, (req, res) => res.sendFile('index.html', { root: 'dist' }))
app.listen(4198, '127.0.0.1', () =>
  console.log('Local demo with temporary accounts at http://127.0.0.1:4198'),
)
