import { Route, Routes } from 'react-router-dom'
import AddMoney from './pages/AddMoney'
import AddPerson from './pages/AddPerson'
import Ask from './pages/Ask'
import Friend from './pages/Friend'
import Home from './pages/Home'
import Intro from './pages/Intro'
import Landing from './pages/Landing'
import Limit from './pages/Limit'
import Lock from './pages/Lock'
import NotYet from './pages/NotYet'
import Pay from './pages/Pay'
import Refused from './pages/Refused'
import Setup from './pages/Setup'
import History from './pages/History'
import Receipt from './pages/Receipt'
import Support from './pages/Support'
import Schedule from './pages/Schedule'
import Coach from './pages/Coach'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Intro />} />
      <Route path="/app" element={<Home />} />
      <Route path="/welcome" element={<Landing />} />
      <Route path="/setup" element={<Setup />} />
      <Route path="/lock" element={<Lock />} />
      <Route path="/pay" element={<Pay />} />
      <Route path="/refused" element={<Refused />} />
      <Route path="/ask" element={<Ask />} />
      <Route path="/friend" element={<Friend />} />
      <Route path="/add" element={<AddMoney />} />
      <Route path="/people/add" element={<AddPerson />} />
      <Route path="/limit" element={<Limit />} />
      <Route path="/history" element={<History />} />
      <Route path="/receipt" element={<Receipt />} />
      <Route path="/schedule" element={<Schedule />} />
      <Route path="/coach" element={<Coach />} />
      <Route path="/support" element={<Support />} />
      <Route path="*" element={<NotYet />} />
    </Routes>
  )
}
