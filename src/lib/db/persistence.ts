import { db } from './index';
import toast from 'react-hot-toast';

export const exportAllData = async () => {
    try {
        const data: any = {};
        const tables = db.tables;

        for (const table of tables) {
            data[table.name] = await table.toArray();
        }

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ai-nexus-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Data exported successfully!');
    } catch (error) {
        console.error('Export error:', error);
        toast.error('Failed to export data.');
    }
};

export const importAllData = async (file: File) => {
    try {
        const text = await file.text();
        const data = JSON.parse(text);

        // Basic validation
        if (typeof data !== 'object') throw new Error('Invalid backup file');

        await db.transaction('rw', db.tables, async () => {
            for (const tableName in data) {
                const table = db.table(tableName);
                if (table) {
                    await table.clear();
                    await table.bulkAdd(data[tableName]);
                }
            }
        });

        toast.success('Data restored! Refreshing page...');
        setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
        console.error('Import error:', error);
        toast.error('Failed to import data. Ensure the file is valid.');
    }
};
