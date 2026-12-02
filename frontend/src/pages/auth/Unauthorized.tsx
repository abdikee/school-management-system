import { Link } from "react-router-dom";
import { Home, Lock, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Unauthorized() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="h-20 w-20 mx-auto rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <Lock className="h-10 w-10 text-red-600 dark:text-red-400" />
        </div>
        <div>
          <h1 className="text-6xl font-bold text-gray-900 dark:text-white">403</h1>
          <p className="mt-2 text-xl text-gray-600 dark:text-gray-400">Access Denied</p>
        </div>
        <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto">
          You don't have permission to access this page. Please contact your administrator if you believe this is an error.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button variant="default" asChild>
            <Link to="/dashboard" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              Go to Dashboard
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Go Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}