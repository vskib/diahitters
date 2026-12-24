import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { MotionRoot } from './components/Motion.jsx'
import './index.css'
import './transitions.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <MotionRoot>
        <App />
      </MotionRoot>
    </BrowserRouter>
  </React.StrictMode>
)
