import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export default function Unauthorized() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-card border border-border rounded-xl shadow-soft p-8 text-center">
        <h1 className="text-2xl font-bold text-textPrimary">Unauthorized</h1>
        <p className="text-sm text-textSecondary mt-2 mb-6">Your account does not have permission to open this page.</p>
        <Link to="/">
          <Button>Return Home</Button>
        </Link>
      </div>
    </div>
  );
}
