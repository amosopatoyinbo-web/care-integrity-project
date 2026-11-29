import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import FeedbackRoot from './components/feedback/FeedbackRoot.jsx'
import './index.css'
import './styles/responsive.css' /* last: tablet/mobile refinements */

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <FeedbackRoot />
  </React.StrictMode>
)
