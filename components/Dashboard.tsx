
import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { RegulationUpdate, Client } from '../types';

interface DashboardProps {
    regulations: RegulationUpdate[];
    clients: Client[];
    notifications: any[]; // kept for compatibility
    onNavigate: (tab: string, id?: string) => void;
}

const Dashboard: React.FC<DashboardProps> = () => {
    return (
        <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">
            <div className="bg-yellow-100 p-4 rounded-full mb-4">
                <AlertTriangle size={48} className="text-yellow-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Page en construction</h2>
            <p className="text-gray-500 max-w-md">
                Cette fonctionnalité est en cours de développement. Elle sera disponible prochainement.
            </p>
        </div>
    );
};

export default Dashboard;
