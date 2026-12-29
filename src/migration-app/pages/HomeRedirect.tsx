import { Navigate } from 'react-router-dom'

export default function HomeRedirect() {
  return <Navigate to="/app/my-day" replace />
}
