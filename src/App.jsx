import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Register from './pages/Register.jsx'
import Book from './pages/Book.jsx'
import Track from './pages/Track.jsx'
import Cancel from './pages/Cancel.jsx'
import DoctorLogin from './pages/doctor/Login.jsx'
import Dashboard from './pages/doctor/Dashboard.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="register" element={<Register />} />
        <Route path="book" element={<Book />} />
        <Route path="track" element={<Track />} />
        <Route path="cancel" element={<Cancel />} />
        <Route path="doctor/login" element={<DoctorLogin />} />
        <Route path="doctor" element={<Dashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
