import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import NotYet from './pages/NotYet'
import Refused from './pages/Refused'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/refused" element={<Refused />} />
      <Route path="*" element={<NotYet />} />
    </Routes>
  )
}
