
import { Client, RegulationUpdate, BackupHistoryItem } from '../types';

export const backupDataToDrive = async (
  data: { clients: Client[]; regulations: RegulationUpdate[] },
  folderId: string
): Promise<{ success: boolean; timestamp: string; size: string; fileCount: number }> => {
  console.log(`[Backup Service] Tentative de sauvegarde vers le dossier Drive : ${folderId}...`);
  
  // Simulation de délai réseau
  await new Promise(resolve => setTimeout(resolve, 2500));

  const timestamp = new Date();
  const fileContent = JSON.stringify(data);
  const sizeInBytes = new Blob([fileContent]).size;
  const sizeInKb = (sizeInBytes / 1024).toFixed(2);
  
  const fileCount = data.clients.length + data.regulations.length;

  // Simulation d'une erreur si l'ID est trop court (fake validation)
  if (folderId.length < 5) {
      return {
          success: false,
          timestamp: timestamp.toLocaleString('fr-FR'),
          size: '0 KB',
          fileCount: 0
      };
  }

  console.log(`[Backup Service] Succès. Fichier généré : terrat_audit_sync_${timestamp.getTime()}.json`);

  return {
    success: true,
    timestamp: timestamp.toLocaleString('fr-FR'),
    size: `${sizeInKb} KB`,
    fileCount: fileCount
  };
};

export const exportToCSV = (data: any[], fileName: string) => {
    if (data.length === 0) return;
    
    const headers = Object.keys(data[0]).join(',');
    const rows = data.map(obj => 
        Object.values(obj)
            .map(val => {
                if (typeof val === 'string') return `"${val.replace(/"/g, '""')}"`;
                if (typeof val === 'object') return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
                return val;
            })
            .join(',')
    );
    
    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

export const exportToJSON = (data: any, fileName: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};
