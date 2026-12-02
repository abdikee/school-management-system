import { Link } from "react-router-dom";
import { Home, Search, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="h-20 w-20 mx-auto rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
          <Search className="h-10 w-10 text-gray-400 dark:text-gray-500" />
        </div>
        <div>
          <h1 className="text-6xl font-bold text-gray-900 dark:text-white">404</h1>
          <p className="mt-2 text-xl text-gray-600 dark:text-gray-400">Page Not Found</p>
        </div>
        <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto">
          The page you're looking for doesn't exist or has been moved. Please check the URL or navigate using the links below.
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