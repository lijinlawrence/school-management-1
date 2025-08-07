import React from 'react';
import { Table, Button, Space, Card } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import AppLayout from '../../components/layout/AppLayout';

const TeachersPage: React.FC = () => {
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Subject',
      dataIndex: 'subject',
      key: 'subject',
    },
    {
      title: 'Contact',
      dataIndex: 'contact',
      key: 'contact',
    },
    {
      title: 'Actions',
      key: 'actions',
      render: () => (
        <Space size="middle">
          <Button type="link">View</Button>
          <Button type="link">Edit</Button>
        </Space>
      ),
    },
  ];

  const data = [
    {
      key: '1',
      name: 'Jane Smith',
      subject: 'Mathematics',
      contact: '+1234567890',
    },
    // Add more sample data as needed
  ];

  return (
    <AppLayout>
      <div className="p-4">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Teachers</h1>
          <Button type="primary" icon={<PlusOutlined />}>
            Add Teacher
          </Button>
        </div>

        <Card>
          <Table columns={columns} dataSource={data} />
        </Card>
      </div>
    </AppLayout>
  );
};

export default TeachersPage; 