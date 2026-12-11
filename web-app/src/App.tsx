import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from './components/ui';
import { AppRoutes } from './routes/AppRoutes';
import { AuthProvider } from './store/AuthContext';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
