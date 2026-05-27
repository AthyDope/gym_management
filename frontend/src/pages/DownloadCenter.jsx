import React, { useState, useEffect } from 'react';
import { Database, Download, FileText, HardDrive, Clock } from 'lucide-react';
import { getBackupsList, triggerBackup, downloadBackup } from '../services/api';
import toast from 'react-hot-toast';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Loader';
import { TableWrapper, Table, THead, TBody, Tr, Th, Td, EmptyTableState } from '../components/ui/Table';
import { motion } from 'framer-motion';

export default function DownloadCenter() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backupLoading, setBackupLoading] = useState(false);

  const fetchBackups = async () => {
    setLoading(true);
    try {
      const data = await getBackupsList();
      setBackups(data);
    } catch (error) {
      toast.error('Failed to fetch backups.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBackups(); }, []);

  const handleCreateBackup = async () => {
    setBackupLoading(true);
    try {
      await triggerBackup();
      toast.success('Database backup created successfully!');
      fetchBackups();
    } catch (error) {
      toast.error('Failed to create backup.');
    } finally {
      setBackupLoading(false);
    }
  };

  const formatBytes = (bytes, decimals = 2) => {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  };

  return (
    <div className="space-y-6 page-fade pb-8 max-w-5xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Download Center</h1>
          <p className="text-textSecondary mt-1">Manage database backups and system exports.</p>
        </div>
        <Button
          icon={Database}
          loading={backupLoading}
          onClick={handleCreateBackup}
          size="lg"
        >
          Create Backup Now
        </Button>
      </motion.div>

      {/* Info Banner */}
      <Card animate delay={0.05} className="bg-primary/5 border-primary/20">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-primary/10 rounded-xl flex-shrink-0">
            <HardDrive className="text-primary" size={22} />
          </div>
          <div>
            <h3 className="font-semibold text-textPrimary mb-1">Automated Backups Active</h3>
            <p className="text-sm text-textSecondary">
              Your database is automatically backed up every day at <strong>2:00 AM</strong> via the automated scheduler.
              You can also manually trigger a backup at any time using the button above.
            </p>
          </div>
        </div>
      </Card>

      {/* Backup Table */}
      <Card animate delay={0.1}>
        <CardHeader
          title="Backup History"
          subtitle={`${backups.length} backup${backups.length !== 1 ? 's' : ''} available`}
          action={<Badge variant={backups.length > 0 ? 'success' : 'neutral'}>{backups.length > 0 ? 'Backups Found' : 'No Backups'}</Badge>}
        />

        {loading ? (
          <PageLoader />
        ) : (
          <TableWrapper>
            <Table>
              <THead>
                <Th>Filename</Th>
                <Th>Date Created</Th>
                <Th>Size</Th>
                <Th className="text-right">Action</Th>
              </THead>
              <TBody>
                {backups.length === 0 ? (
                  <EmptyTableState colSpan="4" message="No backups available yet. Create your first backup above." icon={Database} />
                ) : (
                  backups.map((backup) => (
                    <Tr key={backup.filename}>
                      <Td>
                        <div className="flex items-center gap-2 font-mono text-textPrimary">
                          <FileText size={15} className="text-primary flex-shrink-0" />
                          {backup.filename}
                        </div>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1.5 text-textSecondary">
                          <Clock size={13} />
                          {new Date(backup.created_at).toLocaleString()}
                        </div>
                      </Td>
                      <Td className="text-textSecondary">{formatBytes(backup.size_bytes)}</Td>
                      <Td className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Download}
                          onClick={() => downloadBackup(backup.filename)}
                        >
                          Download
                        </Button>
                      </Td>
                    </Tr>
                  ))
                )}
              </TBody>
            </Table>
          </TableWrapper>
        )}
      </Card>
    </div>
  );
}
