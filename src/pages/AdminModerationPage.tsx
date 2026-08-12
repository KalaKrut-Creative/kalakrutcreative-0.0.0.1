import React from 'react';
import AdminModeration from '@/components/AdminModeration';
import { Layout } from '@/components/Layout';

const AdminModerationPage: React.FC = () => {
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-6">Zero Tolerance Appeal Moderation</h1>
        <AdminModeration />
      </div>
    </Layout>
  );
};

export default AdminModerationPage;
